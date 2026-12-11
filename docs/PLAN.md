# 구현 계획 — 공정한 온라인 퀴즈 대회 웹앱

> **작업자용:** 이 계획은 과제 1건을 끝낼 때마다 시험하고 커밋하는 단위로
> 쪼개져 있다. 각 단계는 체크박스(`- [ ]`)로 추적한다.

**목표:** 출제자가 퀴즈 대회를 열고, 응시자가 300초 안에 풀고, 순위표가 공개되는
웹앱을 만든다. 금지한 요청은 화면이 아니라 서버와 DB가 거부한다.

**구조:** 차단을 두 겹으로 둔다. DB가 1차(RLS 정책 + 테이블 권한 회수 +
`security definer` 함수), 서버가 2차(시각 판정·계산·규칙 재검사). 화면은 공고
2.4절의 표시 요건만 채운다. 민감한 열(정답, 이메일)은 가리지 않고, 그 열이 없는
읽기 경로만 제공한다.

**기술:** Next.js 16.5.1 App Router, React 19.3.1, TypeScript, Tailwind 4,
Supabase(`@supabase/supabase-js`, `@supabase/ssr`), 오픈라우터(`fetch`), Vercel.
시험은 Vitest(순수 함수)와 Playwright(배포 앱), SQL 조회(RLS·권한).

**설계:** `docs/DESIGN.md` · **요구사항:** `docs/PRD.md` · **기준:** `docs/기말과제공고_261204.pdf`

---

## 전역 제약

모든 과제의 요구사항에 아래가 암묵적으로 포함된다. 값은 공고에서 그대로 옮긴 것이다.

- **표지**: 공고 2.6절의 `data-testid` 45개를 **철자 그대로** 쓴다. `CLAUDE.md` 1절이 목록이다. 틀리면 그 뒤 평가가 모두 실패로 간주된다(공고 3.2절 5번).
- **테이블·열**: 공고 2.7.3항 이름을 그대로 쓴다. 모든 테이블은 `qz_` 로 시작한다. `qz_profiles.role` 은 옮기지 않는다.
- **제한 시간**: 300초, 모든 응시자 공통. **대회 길이**: 6분 이상 24시간 이하. **승인 문항**: 5개 이상 20개 이하. **정답 공개 시각**: 종료 시각 + 300초.
- **시각**: 모든 판정은 DB `now()` 기준. 시각 칸 입력은 한국 시각으로 읽는다(`2026-12-15T09:00` 또는 `2026-12-15T09:00:00+09:00`).
- **비밀값**: `OPENROUTER_API_KEY`, `SUPABASE_SECRET_KEY`, DB 비밀번호는 서버 환경변수만. `NEXT_PUBLIC_` 금지. 저장소·번들에 넣지 않는다.
- **Next 16**: `middleware.ts` 는 deprecated — **`proxy.ts`** 와 `export function proxy` 를 쓴다. `cookies()` 는 `await`. `params` 는 Promise.
- **`result` 문구**: 첫 낱말이 「제출」·「지각」·「막힘」·「실패」. **`rank`/`score`/`elapsed`**: 숫자만.
- **`submitter`**: 「1957 양해인」. **`build-sha`**: `NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA` 앞 7자리. 둘 다 로그인하지 않은 첫 화면에도 보인다.
- 실제 사람의 이름·학번을 문항·계정·캡처에 쓰지 않는다(제출자 자신 제외).

## 중점 확인 항목

공고가 함의하지만 과제별 시험이 놓치기 쉬운 것들이다. 각 줄의 시험을 해당
과제에 넣었다. 틀리면 피해가 큰 순서다.

1. **시각 칸에 현재 분이 들어와 `starts_at` 이 수십 초 과거가 되는 경우** — 대회 개최가 **성공해야 한다.** 거부하면 그 뒤가 전부 실패한다 → 과제 8
2. **제한 시간이 지나고 15초 뒤 재진입해 제출** — 문항과 선택지가 남아 있고 제출되어 `result` 가 「지각」으로 시작하며 순위표에서 빠진다 → 과제 11
3. **점수와 풀이 시간이 모두 같은 2명** — 순위가 1, 1, 3으로 나온다 → 과제 12
4. **승인 문항이 4개 또는 21개일 때 응시 시작** — 거부된다 → 과제 11
5. **오픈라우터 키가 없을 때 AI 초안 단추** — 앱이 멈추지 않고 `result` 가 「실패」로 시작하며 손으로 넣는 칸을 안내한다 → 과제 10

## 파일 구조

| 파일 | 책임 |
|---|---|
| `lib/time.ts` | 한국 시각 파싱·표시. 판정은 하지 않는다 |
| `lib/validate.ts` | 입력 모양 검증(길이·범위·UUID·중복) |
| `lib/rules.ts` | 승인 규칙 4가지의 서버 측 2차 검사 |
| `lib/supabase/{server,browser,admin}.ts` | 클라이언트 3개. `admin` 은 스크립트 전용 |
| `lib/dal.ts` | 세션·프로필 조회(React `cache`) |
| `lib/errors.ts` | DB 오류 코드 → 「막힘: …」 문구 |
| `proxy.ts` | 세션 쿠키 갱신 + 낙관적 리다이렉트만 |
| `app/actions/*.ts` | 서버 액션. 2차 방어선 |
| `app/**/page.tsx` | 화면. 표지를 붙인다 |
| `app/api/{ai-draft,leave}/route.ts` | 오픈라우터 호출, 이탈 기록 |
| `app/auth/callback/route.ts` | 깃허브 OAuth 코드 교환 |
| `scripts/seed-grading-accounts.ts` | 채점용 계정 5개 |
| `tests/unit/*.test.ts` | Vitest |
| `tests/e2e/*.spec.ts` | Playwright (배포 앱) |
| `tests/sql/*.sql` | RLS·권한·함수 확인 조회 |

---

## 과제 1: 시험 환경과 한국 시각 처리

**파일**
- 생성: `lib/time.ts`, `tests/unit/time.test.ts`, `vitest.config.ts`
- 수정: `package.json`(의존성과 `test` 스크립트)

**인터페이스**
- 제공: `parseKstToDate(input: string): Date | null`,
  `formatKst(d: Date): string`

- [ ] **1단계: Vitest 설치와 설정**

```bash
npm install -D vitest
```

`vitest.config.ts` 에 `test.environment = 'node'`, `test.include = ['tests/unit/**/*.test.ts']`.
`package.json` 의 `scripts.test` 를 `vitest run` 으로 둔다.

- [ ] **2단계: 실패하는 시험 작성** — `tests/unit/time.test.ts`

```ts
// 공고 2.6.10항: 채점 프로그램이 넣는 두 형식을 모두 한국 시각으로 읽어야 한다
test('오프셋 없는 datetime-local 값을 한국 시각으로 읽는다', () => {
  expect(parseKstToDate('2026-12-15T09:00')!.toISOString()).toBe('2026-12-15T00:00:00.000Z')
})
test('오프셋이 붙은 값은 그 오프셋을 그대로 쓴다', () => {
  expect(parseKstToDate('2026-12-15T09:00:00+09:00')!.toISOString()).toBe('2026-12-15T00:00:00.000Z')
})
test('초가 붙은 datetime-local 값도 읽는다', () => {
  expect(parseKstToDate('2026-12-15T09:00:30')!.toISOString()).toBe('2026-12-15T00:00:30.000Z')
})
test('모양이 아닌 값은 null', () => {
  expect(parseKstToDate('내일 아침')).toBeNull()
  expect(parseKstToDate('')).toBeNull()
})
```

- [ ] **3단계: 시험이 실패하는지 확인** — `npx vitest run tests/unit/time.test.ts` → FAIL
- [ ] **4단계: `lib/time.ts` 구현**

`parseKstToDate` 는 오프셋(`+09:00`/`Z`)이 이미 있으면 그대로 `new Date()` 에
넘기고, 없으면 `+09:00` 을 덧붙인다. 서버 시간대에 의존하지 않는 것이 요점이다.
`formatKst` 는 `Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul' })` 를 쓴다.

- [ ] **5단계: 시험 통과 확인** — `npx vitest run tests/unit/time.test.ts` → PASS
- [ ] **6단계: 커밋** — `git add -A && git commit -m "한국 시각 파싱 추가 (R-62, N-04)"`

---

## 과제 2: 입력 검증

**파일**: 생성 `lib/validate.ts`, `tests/unit/validate.test.ts`

**인터페이스**
- 제공: `isUuid(s: unknown): boolean`,
  `checkText(s: unknown, min: number, max: number): boolean`,
  `checkChoices(v: unknown): boolean`,
  `checkDisplayName(s: unknown): boolean`,
  `checkSubmission(questionIds: unknown, displayChoices: unknown): boolean`

- [ ] **1단계: 실패하는 시험 작성** — 설계 17.2·17.3절의 값을 그대로 쓴다

```ts
test('선택지는 정확히 4개, 각 1~200자', () => {
  expect(checkChoices(['ㄱ','ㄴ','ㄷ','ㄹ'])).toBe(true)
  expect(checkChoices(['ㄱ','ㄴ','ㄷ'])).toBe(false)
  expect(checkChoices(['ㄱ','ㄴ','ㄷ',''])).toBe(false)
})
test('display_name 은 1~20자, 줄바꿈·제어문자 금지, 앞뒤 공백 금지', () => {
  expect(checkDisplayName('응시자1')).toBe(true)
  expect(checkDisplayName(' 응시자1')).toBe(false)
  expect(checkDisplayName('가'.repeat(21))).toBe(false)
  expect(checkDisplayName('가\n나')).toBe(false)
})
test('제출은 길이가 같고 중복이 없어야 하며, 개수가 적어도 통과한다', () => {
  const a = '11111111-1111-4111-8111-111111111111'
  const b = '22222222-2222-4222-8222-222222222222'
  expect(checkSubmission([a, b], [1, 4])).toBe(true)
  expect(checkSubmission([a], [1, 2])).toBe(false)   // 길이 다름
  expect(checkSubmission([a, a], [1, 2])).toBe(false) // 중복
  expect(checkSubmission([a], [5])).toBe(false)       // 범위 밖
  expect(checkSubmission([], [])).toBe(true)          // 아무것도 안 고름
})
```

- [ ] **2단계: 실패 확인** — `npx vitest run tests/unit/validate.test.ts` → FAIL
- [ ] **3단계: `lib/validate.ts` 구현** — 외부 의존성을 쓰지 않는다
- [ ] **4단계: 통과 확인** → PASS
- [ ] **5단계: 커밋** — `"입력 검증 추가 (설계 17.2·17.3절)"`

---

## 과제 3: 승인 규칙의 서버 측 검사

DB 함수 `qz_approve_question` 과 **같은 규칙**을 서버에도 둔다. 두 겹의 2차다.

**파일**: 생성 `lib/rules.ts`, `tests/unit/rules.test.ts`

**인터페이스**
- 제공: `approvalError(q: {body: string; choices: string[]; criterion?: string | null;
  evidence?: string | null; evidenceSource?: string | null}, sourceText: string):
  'ERR_CRITERION' | 'ERR_EVIDENCE' | 'ERR_SOURCE' | 'ERR_CHOICES' | null`

- [ ] **1단계: 실패하는 시험 작성** — 공고 2.5절 3번의 낱말 6개를 그대로 쓴다

```ts
const base = { body:'목성은 큰가?', choices:['ㄱ','ㄴ','ㄷ','ㄹ'],
               criterion:null, evidence:'목성이 가장 크다', evidenceSource:'NASA' }
const src = '태양계에서 목성이 가장 크다'

test('최상급 표현이 있으면 판단 기준이 필요하다', () => {
  for (const w of ['가장','최초','최고','제일','최대','최소'])
    expect(approvalError({...base, body:`${w} 큰 행성은?`}, src)).toBe('ERR_CRITERION')
  expect(approvalError({...base, body:'가장 큰 행성은?', criterion:'지름 기준, 2026년'}, src)).toBeNull()
})
test('근거 문장이 자료에 그대로 없으면 거부한다', () => {
  expect(approvalError({...base, evidence:'목성이 작다'}, src)).toBe('ERR_EVIDENCE')
  expect(approvalError({...base, evidence:''}, src)).toBe('ERR_EVIDENCE')
  expect(approvalError(base, '')).toBe('ERR_EVIDENCE')          // 자료가 비면 통과 불가
  expect(approvalError({...base, evidence:'목성이   가장 크다'}, src)).toBeNull() // 공백 정리
})
test('근거의 출처가 비면 거부한다', () => {
  expect(approvalError({...base, evidenceSource:'  '}, src)).toBe('ERR_SOURCE')
})
test('선택지 4개가 서로 달라야 한다', () => {
  expect(approvalError({...base, choices:['ㄱ','ㄱ','ㄷ','ㄹ']}, src)).toBe('ERR_CHOICES')
})
```

- [ ] **2단계: 실패 확인** → FAIL
- [ ] **3단계: `lib/rules.ts` 구현** — 비교 전에 `trim` 후 공백을 하나로 줄인다. 검사 순서는 기준 → 근거 → 출처 → 선택지
- [ ] **4단계: 통과 확인** → PASS
- [ ] **5단계: 커밋** — `"승인 규칙 서버 검사 추가 (R-12~R-15)"`

---

## 과제 4: DB 적용과 차단 확인

**파일**: 생성 `tests/sql/rls-check.sql`. 수정: 필요하면 `db/schema.sql`

- [ ] **1단계: `db/schema.sql` 전체를 Supabase SQL 편집기에서 실행**

오류 없이 끝나야 한다. 맨 끝 확인 조회가 채점용 계정 **5행**을 보여야 한다.
행이 모자라면 그 이메일의 계정을 Supabase Auth에 먼저 만든다.

- [ ] **2단계: RLS·권한·정책을 조회해 설계 5절 표와 맞는지 확인** — `tests/sql/rls-check.sql`

```sql
-- qz_ 테이블 8개 전부 RLS가 켜져 있어야 한다
select relname, relrowsecurity from pg_class
 where relkind='r' and relname like 'qz_%' order by relname;
-- 역할·점수·답안에 update/delete 정책이 없어야 한다 (0행)
select tablename, policyname, cmd from pg_policies
 where tablename in ('qz_profiles','qz_attempts','qz_responses')
   and cmd in ('UPDATE','DELETE');
-- anon/authenticated 의 update/delete 권한이 회수되어 있어야 한다 (0행)
select table_name, grantee, privilege_type from information_schema.role_table_grants
 where table_schema='public' and table_name in
   ('qz_profiles','qz_attempts','qz_responses','qz_attempt_questions')
   and grantee in ('anon','authenticated') and privilege_type in ('UPDATE','DELETE');
-- 순위표 뷰에 이메일 열이 없어야 한다 (email 이 없어야 한다)
select column_name from information_schema.columns
 where table_name='qz_leaderboard' order by ordinal_position;
```

- [ ] **3단계: 응시자 토큰으로 금지 요청을 보내 거부되는지 확인**

`qz_questions` 직접 조회(0행), 남의 `qz_attempts` 조회(0행),
`qz_profiles.role` 수정(**42501**), `qz_attempts.score` 수정(**42501**)을
확인한다. 결과 원문을 보고서 증거로 남긴다.

- [ ] **4단계: 커밋** — `"RLS·권한 확인 조회 추가"`

---

## 과제 5: Supabase 클라이언트와 세션

**파일**: 생성 `lib/supabase/server.ts`, `lib/supabase/browser.ts`,
`lib/supabase/admin.ts`, `lib/dal.ts`, `lib/errors.ts`, `proxy.ts`

**인터페이스**
- 제공: `createServerClient()`, `createBrowserClient()`,
  `getSession()`, `getProfile(): Promise<{role:'setter'|'player'; display_name:string} | null>`,
  `blockedMessage(err: unknown): string`

- [ ] **1단계: 의존성 설치** — `npm install @supabase/supabase-js @supabase/ssr`
- [ ] **2단계: 클라이언트 3개 작성**

`server.ts` 와 `browser.ts` 는 `NEXT_PUBLIC_SUPABASE_URL` 과
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` 를 쓴다. `server.ts` 는 `await cookies()`
로 쿠키를 읽고 쓴다. `admin.ts` 는 `SUPABASE_SECRET_KEY` 를 쓰고 **첫 줄에
`import 'server-only'`** 를 넣는다.

- [ ] **3단계: `proxy.ts` 작성** — **`middleware.ts` 가 아니다**

`export async function proxy(request: NextRequest)` 로 세션 쿠키만 갱신한다.
**DB를 조회하지 않는다**(Next 16 문서: proxy는 낙관적 검사용이고 유일한
방어선이 되어서는 안 된다).

- [ ] **4단계: `lib/dal.ts` 와 `lib/errors.ts` 작성**

`getProfile` 은 React `cache` 로 한 렌더에 한 번만 조회한다.
`blockedMessage` 는 `ERR_*` 코드와 `42501`, 영향 행 0을 「막힘: …」 문구로 바꾼다.

- [ ] **5단계: 키가 번들에 없는지 확인**

```bash
npm run build
grep -rn "SUPABASE_SECRET_KEY\|OPENROUTER_API_KEY" .next/static/ || echo "클라이언트 번들에 없음"
```

- [ ] **6단계: 커밋** — `"Supabase 클라이언트와 proxy 추가 (N-01)"`

---

## 과제 6: 로그인과 역할 선택

**파일**: 생성 `app/actions/auth.ts`, `app/auth/callback/route.ts`,
`app/onboarding/page.tsx`. 수정: `app/page.tsx`

**인터페이스**
- 소비: 과제 5의 `createServerClient`, `getProfile`, 과제 2의 `checkDisplayName`
- 제공: 서버 액션 `signInWithPassword`, `signInWithGithub`, `signOut`, `chooseRole`

- [ ] **1단계: 로그인 칸을 첫 화면에 붙인다** (R-49)

표지: `login-email`, `login-password`, `login-submit`, `login-github`, `logout`.

- [ ] **2단계: 깃허브 OAuth와 복귀 경로 검증** (R-45, 설계 17.1절)

`redirectTo` 는 코드의 배포 주소로 고정한다. `auth/callback` 이 `next` 값을
쓸 때는 **`/` 로 시작하고 `//` 로 시작하지 않는 상대 경로만** 허용하고 나머지는
`/` 로 보낸다.

- [ ] **3단계: 복귀 경로 검증 시험** — `tests/unit/redirect.test.ts`

```ts
test('같은 출처의 상대 경로만 허용한다', () => {
  expect(safeNext('/contests/1')).toBe('/contests/1')
  for (const bad of ['//evil.com', 'https://evil.com', '\\\\evil.com', 'javascript:alert(1)'])
    expect(safeNext(bad)).toBe('/')
})
```

- [ ] **4단계: 실패 → 구현 → 통과 확인** — `npx vitest run tests/unit/redirect.test.ts`
- [ ] **5단계: 역할 선택 화면** (PRD 4.2)

프로필이 없으면 `/onboarding` 으로 보낸다. `chooseRole` 은 값이
`setter`/`player` 인지 확인하고 insert 한다. **update 경로를 만들지 않는다.**

- [ ] **6단계: 커밋** — `"로그인·깃허브 OAuth·역할 선택 추가 (R-45~R-48)"`

---

## 과제 7: 바닥글과 첫 화면 대회 목록

**파일**: 수정 `app/layout.tsx`, `app/page.tsx`

- [ ] **1단계: 바닥글** (R-58)

`build-sha` 는 `NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA` 앞 7자리, `submitter` 는
`1957 양해인`. `app/layout.tsx` 에 둬서 **로그인하지 않은 첫 화면에도** 보이게 한다.

- [ ] **2단계: 대회 목록** (R-50 ~ R-52)

`qz_contest_public` 뷰를 읽어 시작 전·진행 중·끝난 대회를 **모두** 한 화면에
렌더한다. 쪽 나누기·「더 보기」·`limit` 를 쓰지 않는다. 대회마다 `contest-link`,
개최 화면으로 가는 `contest-new`.

- [ ] **3단계: 표지 점검** — 공고 2.6.11항 콘솔 코드를 첫 화면에서 돌려 ①줄과 대조
- [ ] **4단계: 커밋** — `"바닥글과 대회 목록 추가 (R-50~R-52, R-58)"`

---

## 과제 8: 대회 개최

**파일**: 생성 `app/contests/new/page.tsx`, `app/actions/contest.ts`

**인터페이스**
- 소비: 과제 1의 `parseKstToDate`, 과제 2의 `checkText`
- 제공: 서버 액션 `createContest(form): Promise<{ok:true; id:string} | {ok:false; message:string}>`

- [ ] **1단계: 화면과 표지** — `contest-title`, `contest-starts`, `contest-ends`, `contest-save`, `result`. 시각 칸은 `datetime-local`
- [ ] **2단계: 서버 액션** — 제목 길이와 길이 범위를 검사하고, 시각은 `parseKstToDate` 로 읽는다. **과거 시작 시각을 거부하지 않는다**(설계 5.1절)
- [ ] **3단계: 중점 확인 1번 시험** — `tests/e2e/contest-create.spec.ts`

```ts
test('시작 시각이 현재 분이어도 대회가 개최된다', async ({ page }) => {
  // 지금을 분 단위로 내린 값 = 최대 59초 과거. 거부하면 그 뒤가 전부 실패한다.
  const now = new Date(); now.setSeconds(0, 0)
  await fill(page, now, new Date(now.getTime() + 60 * 60 * 1000))
  await page.getByTestId('contest-save').click()
  await expect(page.getByTestId('result')).not.toContainText('막힘')
})
test('대회 길이가 5분이면 막힌다', async ({ page }) => {
  await expect(page.getByTestId('result')).toContainText('막힘')
})
```

- [ ] **4단계: 시험 실행** — `npx playwright test tests/e2e/contest-create.spec.ts` → PASS
- [ ] **5단계: 커밋** — `"대회 개최 추가 (R-01, R-03~R-05)"`

---

## 과제 9: 문항 등록과 승인

**파일**: 생성 `app/contests/[id]/page.tsx`, `app/actions/question.ts`

**인터페이스**
- 소비: 과제 3의 `approvalError`, 과제 2의 `checkChoices`
- 제공: 서버 액션 `saveSource`, `saveQuestion`, `approveQuestion`

- [ ] **1단계: 자료 칸과 문항 칸** — `source-text`, `source-save`, `question-body`, `question-choice-1`~`-4`, `question-correct`, `question-criterion`, `question-evidence`, `question-evidence-source`, `question-save`
- [ ] **2단계: 초안 목록** (R-59)

초안 1개 = 카드 1개. 카드 안에 **본문을 글자로** 보여주고(입력칸 값이 아니다)
`question-approve` 를 1개 둔다. 승인된 문항 카드에는 두지 않는다. 승인 취소
단추를 둘 경우 `question-unapprove` 를 쓴다.

- [ ] **3단계: 승인 액션** — `approvalError` 로 먼저 검사하고 `qz_approve_question` 을 부른다. 양쪽 모두 막아야 한다
- [ ] **4단계: 승인 거부 시험** — `tests/e2e/approve.spec.ts`

```ts
test('근거 문장이 자료에 없으면 result 가 「막힘」으로 시작한다', async ({ page }) => {
  await expect(page.getByTestId('result')).toContainText('막힘')
})
test('네 조건을 채우면 승인된다', async ({ page }) => {
  await expect(page.getByTestId('result')).not.toContainText('막힘')
})
```

- [ ] **5단계: `approved: true` 직접 insert가 막히는지 확인** — 출제자 토큰으로 PostgREST에 직접 보낸다. 거부되어야 한다(설계 5.4절)
- [ ] **6단계: 커밋** — `"문항 등록과 승인 추가 (R-02, R-06, R-12~R-15)"`

---

## 과제 10: AI 문항 초안

**파일**: 생성 `app/api/ai-draft/route.ts`, `tests/unit/ai-draft.test.ts`

**인터페이스**
- 제공: `POST /api/ai-draft` → `{ok:true; drafts:Draft[]} | {ok:false; reason:'NO_KEY'|'NO_SOURCE'|'CALL_FAILED'|'BAD_SHAPE'}`

- [ ] **1단계: 실패하는 시험 작성** — 중점 확인 5번

```ts
test('키가 없으면 예외를 던지지 않고 ok:false NO_KEY 를 준다', async () => {
  delete process.env.OPENROUTER_API_KEY
  const res = await POST(new Request('http://x/api/ai-draft', {
    method:'POST', body: JSON.stringify({ contestId:'...' }) }))
  expect(res.status).toBe(200)
  expect(await res.json()).toEqual({ ok:false, reason:'NO_KEY' })
})
test('호출이 실패해도 던지지 않고 CALL_FAILED 를 준다', async () => { /* fetch 를 거부로 바꿔 둔다 */ })
test('응답 모양이 다르면 BAD_SHAPE 를 준다', async () => { /* 빈 객체를 돌려주게 한다 */ })
```

- [ ] **2단계: 실패 확인** → FAIL
- [ ] **3단계: 라우트 구현** — `AbortController` 로 20초 제한. 어떤 경우에도 던지지 않는다. 호출은 서버에서만 한다. 초안은 `approved = false` 로 저장한다. 한 번에 5개를 만든다
- [ ] **4단계: 통과 확인** → PASS
- [ ] **5단계: 화면 연결** — `ai-draft` 단추. `ok:false` 면 `result` 에 「실패: AI 초안을 만들지 못했습니다. 아래 칸에 손으로 넣어 주세요.」 를 넣고 `question-body` 에 포커스
- [ ] **6단계: 커밋** — `"AI 초안 추가. 키가 없어도 멈추지 않음 (R-09~R-11)"`

---

## 과제 11: 응시와 제출

**파일**: 생성 `app/contests/[id]/attempt/page.tsx`, `app/actions/attempt.ts`,
`app/api/leave/route.ts`

**인터페이스**
- 소비: 과제 2의 `checkSubmission`
- 제공: 서버 액션 `startAttempt`, `submitAnswers`; `POST /api/leave`

- [ ] **1단계: 응시 시작과 이어 풀기 단추** (공고 2.6.6항)

응시가 없으면 「응시 시작」에 `start-attempt`, 있으면 「이어 풀기」에
**`resume-attempt`**. `start-attempt` 를 이어 풀기 단추에 붙이지 않는다.

- [ ] **2단계: 응시 화면** (R-55, R-56)

`qz_get_attempt` 로 읽어 문항 **전체를 한 화면에** 렌더한다. 「다음」 단추를 두지
않는다. `attempt-question` 마다 그 안에 `answer-choice` 4개. 남은 시간과 자기
이탈 횟수를 보여준다(R-29).

- [ ] **3단계: `localStorage` 임시 저장** (설계 16.1절)

키 `qz:attempt:<attempt_id>`. 담는 값은 화면상 선택 위치뿐. 제출 성공 시 지운다.
서버는 이 값을 보지 않는다.

- [ ] **4단계: 이탈 기록** (R-27, 설계 17.4절)

`visibilitychange`(hidden)와 `blur` 를 1초 묶음으로 세어 `navigator.sendBeacon`
으로 `/api/leave` 에 보낸다. 라우트는 `Sec-Fetch-Site`/`Origin` 을 확인하고
`qz_record_leave` 를 부른다. **화면 이탈을 막지 않는다.**

- [ ] **5단계: 중점 확인 2번과 4번 시험** — `tests/e2e/attempt.spec.ts`

```ts
test('제한 시간 뒤 재진입해도 문항이 남아 있고 제출되면 「지각」이 뜬다', async ({ page }) => {
  // 채점 프로그램과 같은 조건: 300 + 15초
  await page.waitForTimeout(315_000)
  await page.reload()
  await expect(page.getByTestId('attempt-question').first()).toBeVisible()
  await page.getByTestId('answer-choice').first().click()
  await page.getByTestId('submit-answers').click()
  await expect(page.getByTestId('result')).toContainText('지각')
})
test('재진입해도 문항 순서와 선택지 순서가 그대로다', async ({ page }) => {
  const before = await page.getByTestId('attempt-question').allInnerTexts()
  await page.reload()
  expect(await page.getByTestId('attempt-question').allInnerTexts()).toEqual(before)
})
test('승인 문항이 4개면 응시 시작이 막힌다', async ({ page }) => {
  await expect(page.getByTestId('result')).toContainText('막힘')
})
test('한 번 제출한 뒤 다시 응시할 수 없다', async ({ page }) => {
  await expect(page.getByTestId('result')).toContainText('막힘')
})
```

- [ ] **6단계: 시험 실행** — `npx playwright test tests/e2e/attempt.spec.ts` → PASS
- [ ] **7단계: 커밋** — `"응시와 제출 추가 (R-17~R-27, 설계 16절)"`

---

## 과제 12: 내 답안, 순위표, 응시 목록

**파일**: 생성 `app/contests/[id]/my-answers/page.tsx`,
`app/contests/[id]/leaderboard/page.tsx`, `app/contests/[id]/attempts/page.tsx`

- [ ] **1단계: 내 답안** — `my-answers`, `my-score`, `my-answer-row`, `my-choice`, 공개 뒤에만 `correct-choice`. `qz_my_answers` 를 쓴다. 공개 시각 전에는 행 안에 「정답」「오답」「맞음」「틀림」이나 ✓ 를 **두지 않는다**(공고 2.6.7항)
- [ ] **2단계: 순위표** — `leaderboard-row` 안에 `rank`, `name`, `score`, `elapsed`. **숫자만**(R-61). `qz_leaderboard` 를 쓴다. 로그인하지 않아도 보인다
- [ ] **3단계: 출제자 응시 목록** — `qz_contest_attempts` 로 읽고 `leave-count` 를 둔다. 링크 글자는 「응시 목록」
- [ ] **4단계: 중점 확인 3번 시험** — `tests/e2e/leaderboard.spec.ts`

```ts
test('점수와 시간이 같은 2명은 1, 1, 3 으로 보인다', async ({ page }) => {
  await expect(page.getByTestId('rank')).toHaveText(['1', '1', '3'])
})
test('지각 제출은 순위표에 없다', async ({ page }) => {
  await expect(page.getByTestId('leaderboard-row')).toHaveCount(2)
})
test('순위표에 이메일이 없다', async ({ page }) => {
  await expect(page.locator('body')).not.toContainText('@')
})
```

- [ ] **5단계: 공개 시각 전 응답에 정답이 없는지 확인** — 네트워크 응답 본문을 직접 보고 `correct` 관련 값이 없음을 확인한다(F3)
- [ ] **6단계: 커밋** — `"내 답안·순위표·응시 목록 추가 (R-28, R-33~R-42)"`

---

## 과제 13: 로그인 시도 제한 — **취소함 (2026-12-11)**

> **이 과제는 하지 않는다.** 공고 원문을 뽑아 찾아보니 로그인 시도 제한을
> 요구하는 대목이 없다. 「시도」 0회, 「연속」 0회, 「차단」 0회, 「잠금」은
> 12쪽의 빌드 잠금 파일 맥락 1회뿐이다 (19쪽 추출,
> `assert '6분이상24시간이하' in flat` 통과).
>
> 공고가 로그인에 요구하는 것은 ① 깃허브 로그인과 채점용 이메일·비밀번호
> 로그인을 둘 다 두는 것(9쪽, 4.2절 1번), ② 표지 `login-email`·
> `login-password`·`login-submit`·`login-github`(6쪽 2.6.2항), ③ 가입 확인
> 메일 없이 바로 로그인되는 것(18쪽 4.2절 1번)이며, 셋 다 이미 된다.
>
> CLAUDE.md 0절 「공고에 없는 기능을 임의로 더하지 않는다」에 따라 만들지
> 않는다. 더구나 이 기능은 채점용 계정 5개의 로그인을 막을 위험이 있고,
> 공고 3.2절 5번은 채점이 막히면 그 항목을 모두 실패로 간주한다.
>
> `qz_login_failures` 테이블은 `db/schema.sql` 에 남아 있으나 쓰지 않는다.
> (DROP 은 쓰지 않기로 해 지우지 않았다. README 에 적혀 있다.)

### 아래는 취소 전에 적어 두었던 계획이다


**파일**: 생성 `lib/login-guard.ts`, `tests/unit/login-guard.test.ts`. 수정: `app/actions/auth.ts`

**인터페이스**
- 제공: `shouldBlock(failures: Date[], now: Date): boolean`

- [ ] **1단계: 실패하는 시험 작성** — 설계 17.5절. **채점을 막지 않는 것이 요점이다**

```ts
test('성공한 로그인은 세지 않는다 — 실패 기록이 비면 절대 막지 않는다', () => {
  expect(shouldBlock([], new Date())).toBe(false)
})
test('실패 19회는 막지 않고 20회를 넘으면 막는다', () => {
  const now = new Date()
  const f = (n: number) => Array.from({length:n}, () => new Date(now.getTime() - 60_000))
  expect(shouldBlock(f(19), now)).toBe(false)
  expect(shouldBlock(f(21), now)).toBe(true)
})
test('10분보다 오래된 실패는 세지 않는다', () => {
  const now = new Date()
  const old = Array.from({length:50}, () => new Date(now.getTime() - 11*60_000))
  expect(shouldBlock(old, now)).toBe(false)
})
```

- [ ] **2단계: 실패 확인** → FAIL
- [ ] **3단계: 구현** — 10분 창, 임계 20회, 차단 5분. **IP는 보지 않는다.** 집계 단위는 이메일뿐
- [ ] **4단계: 통과 확인** → PASS
- [ ] **5단계: 액션에 연결** — 성공하면 그 이메일의 실패 기록을 지운다. 오류 문구는 "없는 이메일"과 "틀린 비밀번호"를 구별하지 않는다
- [ ] **6단계: 커밋** — `"로그인 시도 제한 추가. 성공은 세지 않음 (설계 17.5절)"`

---

## 과제 14: 배포와 배포 앱 확인

- [ ] **1단계: Vercel 배포** — 환경변수 5개를 넣는다. `SUPABASE_SECRET_KEY` 와 `OPENROUTER_API_KEY` 에 `NEXT_PUBLIC_` 을 붙이지 않는다
- [ ] **2단계: 채점용 계정 5개 확인** — `db/schema.sql` 10절 확인 조회가 5행을 보이는지. 다섯 계정으로 실제 로그인되는지
- [ ] **3단계: 표지 점검** — 공고 2.6.11항 코드를 화면 7개에서 모두 돌린다
- [ ] **4단계: 기본 기능 8가지를 배포 앱에서 확인** (공고 3.1.1항) — Playwright MCP로 실행하고 대화 화면을 보고서 증거로 남긴다
- [ ] **5단계: `git tag final` 과 푸시는 마감 직전에** — `git push origin main --tags`
- [ ] **6단계: 커밋** — `"배포 설정과 e2e 시험 추가"`

---

## 자기 점검 결과

- **공고 범위**: 2장 규칙 R-01~R-62가 과제 6~13에 모두 들어갔다. 2.6절 표지 45개는 과제 6~12에서 화면별로 붙이고 과제 7·14에서 점검한다. 2.7절은 과제 4·5. AI 초안은 과제 10. 제출물(4장)은 과제 14와 README·보고서.
- **빠진 것**: 보고서(`report/`)는 이 계획의 범위가 아니다. 공고 3.3절에 따라 별도로 쓴다. 서브에이전트·스킬 파일은 커스텀 명령어와 함께 따로 만든다.
- **이름 일관성**: `parseKstToDate`, `approvalError`, `checkSubmission`,
  `shouldBlock`, `blockedMessage`, `safeNext` 를 쓰는 과제와 정의하는 과제가 같은
  이름을 쓴다. 표지는 `resume-attempt` 와 `question-unapprove` 만 공고 목록 밖이다.
- **중점 확인 5건**: 각각 과제 8, 11, 12, 11, 10에 시험으로 들어갔다.
