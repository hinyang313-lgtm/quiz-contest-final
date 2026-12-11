# 토요일(12/12)에 이어서 할 일

마지막 작업: 2026-12-10 · **마감: 12/14(월) 23:59** — 토요일부터 **3일** 남음
· 저장소 공개 전환: 12/15 08:00까지 · 채점: 12/15~12/16

지금까지: 문서 7개와 `db/schema.sql` 까지 끝났고 **앱 코드는 없다**
(`app/` 은 create-next-app 보일러플레이트).

---

## 0. 가장 먼저 — MCP 2개 연결 (다른 일을 막는다)

공고 3.3절 4번은 **아래 대화 화면 3가지를 보고서에 제시**하라고 요구한다. MCP가
없으면 이 점수를 받을 길이 없고, 지금 이 저장소 세션에는 **둘 다 연결되어 있지
않다.**

- [ ] **Playwright MCP** — 배포 앱의 기능을 시험한 대화 화면
- [ ] **Supabase MCP** — 테이블과 접근 설정(RLS 정책 **및 테이블 권한**)을 확인한 대화 화면
- [ ] **Supabase MCP** — 클로드에게 시켜 그 접근 설정을 **바꾼** 대화 화면

연결은 대략 아래 형태다. **플래그와 패키지 이름은 실행 전에 확인할 것** — 이
명령을 검증하지 못했다.

```powershell
claude mcp add playwright -- npx -y @playwright/mcp@latest
```

```powershell
claude mcp add supabase -- npx -y @supabase/mcp-server-supabase@latest --read-only=false
```

- Supabase MCP에 줄 토큰은 **개인 액세스 토큰**이며 저장소에 적지 않는다.
- 연결한 뒤 `/mcp` 로 붙었는지 확인한다.
- 세 번째 항목(설정을 **바꾼** 화면)을 위해 읽기 전용으로 두지 않는다. 바꿀 것은
  작은 것으로 하고(예: 정책 하나를 다시 만들기) 바꾼 뒤 `db/schema.sql` 과
  어긋나지 않는지 확인한다.

## 1. 확인된 것 (다시 하지 않아도 됨)

- [x] `db/schema.sql` 전체를 Supabase SQL 편집기에서 실행 — **오류 없이 성공**
      (12/10 확인). 확인 조회에서 채점용 계정 5개가 `display_name`·`role` 까지
      제대로 나옴
- [x] 공고 3.2절 7번이 요구하는 파일 7개 전부 존재 (PRD, 설계, 구현계획,
      시험계획, CLAUDE.md, README.md, 커스텀 명령어)

## 2. 시험 환경 — vitest 의존성 충돌을 먼저 푼다

`npm install -D vitest` 가 **실패한다.** 원인은 확인했다.

```
vitest@5.1.2 의 peerOptional @types/node 는 "^22.0.0 || >=24.0.0"
이 프로젝트는 @types/node@^20 (설치본 20.19.43)
```

- [ ] `@types/node` 를 `^24` 로 올려 다시 설치한다 (권장). Next 16·React 19와
      맞는지 `npm run build` 로 확인한다
- [ ] 안 되면 `--legacy-peer-deps` 로 설치하되, 그 사실을 보고서에 적는다
- [ ] `package.json` 의 `scripts.test` 를 `vitest run` 으로 둔다

> **주의**: `package.json` 과 잠금 파일은 공고 3.2절 1번이 **앱 코드**로 본다.
> 마감 뒤에 고치면 총점 5점 감점이 아니라 **앱 점수가 최저점(-11점)** 이 된다.

## 3. 앱 코드 — `docs/PLAN.md` 과제 1~14

DB가 필요 없는 과제 1~3을 먼저 하면 MCP 연결과 병행할 수 있다.

- [ ] 과제 1 `lib/time.ts` — 한국 시각 파싱 (DB 불필요)
- [ ] 과제 2 `lib/validate.ts` — 입력 검증 (DB 불필요)
- [ ] 과제 3 `lib/rules.ts` — 승인 규칙 4가지 (DB 불필요)
- [ ] 과제 4 RLS·권한 확인 조회 — **Supabase MCP 필요**
- [ ] 과제 5 Supabase 클라이언트 3개 + `proxy.ts` + DAL
- [ ] 과제 6 로그인·깃허브 OAuth·역할 선택
- [ ] 과제 7 바닥글(`build-sha`, `submitter`) + 첫 화면 대회 목록
- [ ] 과제 8 대회 개최
- [ ] 과제 9 문항 등록과 승인
- [ ] 과제 10 AI 초안 (오픈라우터 키 없이도 「실패」만 뜨게)
- [ ] 과제 11 응시와 제출
- [ ] 과제 12 내 답안·순위표·응시 목록
- [ ] 과제 13 로그인 시도 제한
- [ ] 과제 14 배포와 배포 앱 확인

**시간이 모자라면** 과제 5~9와 11~12(기본 기능 8가지)를 먼저 끝낸다. 공고
3.1.1항은 관련 기본 기능이 동작할 때만 허점을 막은 것으로 인정한다 — 아무것도
동작하지 않는 앱은 막았어도 점수를 받지 못한다.

## 4. 아직 비어 있는 값

- [ ] **Supabase 프로젝트 주소와 publishable 키** → `.env.local` 과 README
- [ ] **배포 주소(Vercel)** → README의 「앱 주소」 표. 추측값을 적지 않는다
      (공고 3.2절 2번)
- [ ] **오픈라우터 키** — 없어도 앱은 동작해야 한다. 생기면
      `OPENROUTER_API_KEY` 만 채운다
- [ ] Vercel 환경변수 6개. `SUPABASE_SECRET_KEY` 와 `OPENROUTER_API_KEY` 에
      `NEXT_PUBLIC_` 을 **붙이지 않는다**

## 5. 시험 — `docs/TEST-PLAN.md`

- [ ] A1~A8 기본 기능 8가지 (Playwright MCP, 배포 앱에서)
- [ ] B1~B26 규칙 준수
- [ ] C1~C37 허점 점검 — 화면을 거치지 않고 요청을 직접 보낸다.
      `/exploit-check` 명령으로 돌릴 수 있다
- [ ] D1~D8 일반 보안. **D6**(올바른 비밀번호로 30회 연속 로그인이 전부 성공)이
      가장 중요하다 — 실패하면 채점 프로그램이 막혀 거의 전 항목이 실패한다
- [ ] E 표지 점검 — 화면 9개에서 공고 2.6.11항 콘솔 코드. `/testid-check` 로
      소스 대조도 함께
- [ ] F 비밀값 점검 — 빌드 산출물과 커밋 기록 검색

## 6. 보고서 (`report/`, 30점)

공고 3.3절. **앱 점수(10점)보다 배점이 크다.** 시간이 없어도 이건 쓴다.

- [ ] 「보고서 작성 지침」 형식을 따른다
- [ ] 서론(이 과제가 확인하려는 것) / 본문(화면 구성 — 사용 순서·안내·되돌아가는
      방법, 그리고 **해결하지 못한 문제와 원인**) / 결론(배운 점·느낀 점·다짐)
- [ ] DB 설계를 **ER 다이어그램**으로 설명 (공고 3.3절 6번)
- [ ] 깃허브 로그인 설정 과정 + 깃허브 계정으로 로그인해 앱을 쓴 화면 (3.3절 7번)
- [ ] 서브에이전트(`.claude/agents/rule-reviewer.md`)와 스킬
      (`.claude/skills/spec-lookup/`)을 구별해 활용한 원칙, 각각에 맡긴 일,
      지적을 받아들였는지와 그 근거 (3.3절 3번)
- [ ] MCP 대화 화면 3가지 (0절)
- [ ] **클로드의 보고가 실제와 달랐던 사례** — 가장 큰 몫이다.
      `docs/TEST-PLAN.md` 10절에 4건을 정리해 뒀다. `/evidence` 명령으로
      가·나·다 형식을 갖춘다
  - 열 개수를 「25개」로 보고했으나 공고 2.7.3항은 23개 (고친 커밋 있음)
  - PRD R-04에서 능력 요건을 금지 규칙으로 오독 (고친 커밋 `fa6b146`)
  - `qz_questions` insert에 `approved = false` 가 없어 승인 검사 우회 가능
    — **지적만으로는 인정되지 않는다.** C14 요청을 실제로 보내 거부 응답
    원문을 붙일 것
  - 「정책 없음」 update/delete가 0행 성공으로 돌아오는 것을 놓침
    — C6·C7 응답 원문으로 증명할 것
- [ ] 보고서 표지에 **학번(끝 4자리)과 성명**을 넣는다 (없으면 2점 감점)
- [ ] `report/` 에도 PDF를 함께 둔다

## 7. 마감 절차 (12/14 23:59 전에)

공고 4.1절 순서를 지킨다. **제출칸 3줄의 순서가 틀리면 총점 2점 감점.**

- [ ] 모두 커밋해 `git status` 에 변경이 없게 한다
- [ ] `git tag final`
- [ ] `git push origin main --tags` (태그는 `git push` 만으로 올라가지 않는다)
- [ ] `git clone . ../제출용` → 그 폴더를 압축해 `학번_저장소.zip`
      (`.git` 포함, `node_modules`·`.next` 제외). **PowerShell의
      `Compress-Archive` 는 `.git` 을 빼므로 쓰지 말 것.** 대신:

```powershell
tar -a -c -f ..\학번_저장소.zip -C ..\제출용 .
```

- [ ] `.git` 이 들어갔는지 확인 — 한 줄이 나와야 한다

```powershell
tar -tf ..\학번_저장소.zip | Select-String '.git/HEAD'
```

- [ ] e-class 제출: ① 깃허브 저장소 주소 ② 배포 주소 ③ Supabase 주소와
      publishable 키(한 줄에 띄어써서) ④ `학번_저장소.zip` ⑤ `학번_보고서.pdf`
      ⑥ `학번_대화기록.zip`
- [ ] **대화 기록 내보내기** — 코드를 만들거나 고친 세션 **전부**. 작업을 모두
      마친 뒤에 내보낸다(내보낸 뒤 한 작업은 들어가지 않는다). 1시간에 6회
      제한. 내보낸 zip은 풀거나 이름을 바꾸지 말고 하나로 묶는다.
      **저장소에 커밋하지 않는다**
- [ ] 저장소를 12/15 08:00까지 **공개**로 바꾼다 (마감 뒤에)

## 8. 마감 뒤 금지 — 어기면 치명적

공고 3.2절 1번. 성적 확정까지 아래를 하지 않는다.

- 기본 브랜치(`main`)에 커밋하거나 배포
- Supabase에서 테이블·제약·정책 변경 (화면·SQL·MCP 어느 방법이든)
- Vercel 환경변수나 설정 변경
- 태그 `final` 이동, 커밋 합치기, 이력 덮어쓰기

> **`db/schema.sql` 은 문서가 아니라 앱 코드다** (공고 3.2절 1번, 12/04 더함).
> `package.json`·잠금 파일·설정 파일도 앱 코드다. 마감 뒤에 이 중 하나라도
> 고치면 총점 5점 감점이 아니라 **앱 점수가 최저점(-11점)** 이 된다.
> 문서는 `*.md` 와 저장소 맨 위의 `docs/`·`report/`·`.claude/`·`tests/` 폴더,
> `*.test.*`·`*.spec.*` 파일뿐이다.

허용되는 것: 저장소 공개 전환, 일시정지된 DB 깨우기.

- [ ] **채점 기간(12/15~16)에 Supabase가 일시정지되지 않게 한다.** 무료
      프로젝트는 7일 미사용 시 정지된다. 정지된 상태로 채점되면 거의 모든
      항목이 실패해 앱 점수가 최저점에 가까워진다. 교수는 깨워 달라고 요청하지
      않는다

---

## 9. 12/10 세션에서 남긴 것 — 직접 확인할 것

### 9.1 DB에 남아 있는 시험용 행 (지우지 않음)

트리거를 검증하려고 만든 행이다. 지우지 않고 그대로 둔다 (`DELETE` 를 쓰지
않기로 했고, 채점용으로 미리 개최한 대회는 남아 있어도 된다).

| 대회 id 앞자리 | 제목 | 성격 |
|---|---|---|
| `dddd0004-…` | ZZ 지금시작 | 시작 시각이 지난 대회. **삭제·수정이 트리거로 막혀 있어 지울 수 없다** |
| `dddd0005-…` | ZZ 미래 | 2시간 뒤 시작. 문항 1개, 자료 1개 |
| `dddd0006-…` | ZZ 곧시작 | 이미 시작됨. 문항 5개(미승인), 자료 1개 |

- [ ] 첫 화면 대회 목록에 `ZZ ` 로 시작하는 대회가 섞여 보인다. 채점 전에
      눈에 거슬리면 제목만 바꾸는 것은 `ZZ 미래` 만 가능하다(나머지는 시작됨).
- [ ] 지우려면 트리거를 `alter table … disable trigger` 로 잠시 끄거나
      `qz_contest_time_guard` 를 고쳐야 한다. **마감 뒤에는 하면 안 된다**
      (공고 3.2절 1번 — `db/schema.sql` 은 앱 코드다).

### 9.2 Supabase MCP 사용 제약 (12/10 결정)

- `DELETE` · `DROP` · `TRUNCATE` 를 MCP로 실행하지 않는다 (승인 창이 떠서
      작업이 멈춘다). DB 변경은 `create or replace` 와 `alter` 만 쓴다.
- `drop` 이 꼭 필요한 항목은 건너뛰고 이 문서에 적는다.
- [ ] `db/schema.sql` 7.8절의 `drop trigger if exists` 는 **이미 적용된**
      것이고, 파일은 처음부터 다시 실행할 때를 위해 그대로 둔다.

### 9.3 아직 실행으로 확인하지 못한 것

- [ ] 로그인한 **출제자 세션**으로 REST 요청을 보내 규칙 차단을 확인하기.
      출제자 계정 비밀번호가 없어 `authenticated` 세션을 만들지 못했다.
      트리거는 postgres 에게도 걸리므로 MCP SQL로 확인했으나, RLS 정책
      자체(`qz_contests_update_before_start` 등)는 미확인이다.
- [ ] `qz_approve_question()` 의 네 조건 거부를 함수 호출로 확인하기
      (postgres 로는 `auth.uid()` 가 비어 `ERR_AUTH` 만 나온다).

---

## 10. 12/11 세션 — 앱 코드를 넣은 뒤 남은 것

### 10.1 아직 만들지 않은 것

- [ ] **과제 13 로그인 시도 제한** — `qz_login_failures` 표는 있으나 쓰는
      코드가 없다. 공고의 요구가 아니라 설계에서 더한 것이므로 미룬다.
      넣을 때 **D6**(올바른 비밀번호로 30회 연속 성공)을 깨지 않게,
      성공은 절대 세지 않는다
- [ ] **과제 14 배포** — Vercel 프로젝트와 환경변수 6개.
      `SUPABASE_SECRET_KEY`·`OPENROUTER_API_KEY` 에 `NEXT_PUBLIC_` 금지
- [ ] 깃허브 OAuth 앱을 만들고 Supabase Auth 의 GitHub provider 에
      넣기. 콜백 주소는 `<배포주소>/auth/callback`
- [ ] `OPENROUTER_API_KEY` — 없으면 ai-draft 가 result 에
      「실패: …」만 보여준다 (그렇게 동작하도록 만들어 뒀다)
- [ ] 문항 삭제 화면 — 공고가 요구하는 금지(시작 뒤 삭제)는 트리거로
      막았지만, 시작 전에 초안을 지우는 단추는 아직 없다

### 10.2 실행으로 확인하지 못한 것 (가장 중요)

로그인한 세션을 만들 수 없어 아래는 **코드만 작성한 상태**다. 채점용 계정
비밀번호를 `.env.local` 에 두지 않았고 Auth 에 직접 넣어야 한다.

- [ ] 출제자로 로그인 → 대회 개최 → 자료 저장 → 문항 등록 → 승인
- [ ] 승인 네 조건 거부 4가지 (판단기준·근거·출처·선택지 중복)
- [ ] 응시자로 로그인 → 응시 시작 → 섞인 순서 → 제출 → 점수
- [ ] **300초 + 15초 뒤 재진입 후 제출 → result 「지각」** (12/04 수정본 1번)
- [ ] 새로고침·재진입이 같은 응시를 이어 풀게 하는지
- [ ] 정답 공개 시각 전 correct-choice 가 없는지, 뒤에 생기는지
- [ ] leave-count 가 화면 이탈로 올라가는지
- [ ] 출제자가 자기 대회에 응시할 수 없는지 (화면·서버 둘 다)

### 10.3 확인한 것

- [x] `npm run build` 성공 (Next 16.5.1, 라우트 14개, Proxy 인식)
- [x] 표지 45개 전부 소스에 있음
- [x] 로그인 안 한 상태에서 첫 화면·대회 화면·순위표가 보이고
      build-sha·submitter 가 보임
- [x] 순위표에서 동점 같은 순위(1,1,3), 지각·미제출 제외, 숫자만,
      이메일 없음 — 실제 데이터로 브라우저에서 확인
- [x] 로그인 안 한 상태로 /manage, /contests/new 접근 → /login 으로 보냄
- [x] 대회 시각 규칙 트리거 (길이·과거 시작·시작 뒤 변경) — MCP SQL 로 확인

### 10.4 DB에 더 남긴 시험 데이터 (지우지 않음)

`ZZ 곧시작`(`dddd0006-…`) 에 순위표 확인용 응시 5건을 넣었다 —
동점 2건, 보통 1건, 지각 1건, 미제출 1건. `player_id` 로 출제자 계정도
썼으므로 사람이 보기엔 어색하지만 뷰 확인용이다.

## 11. 2026-12-11 — 채점용 계정으로 실제 로그인해 확인한 결과

로컬(`http://localhost:3000`)에서 채점용 계정 5개로 실제 로그인해 확인했다.
배포 주소(`quiz-contest-final-ashen.vercel.app`)에는 staging·dev 같은 시험
환경 표시가 없어서, 비밀번호를 넣는 확인은 전부 로컬에서만 했다.

### 11.1 이번에 찾아 고친 결함

`qz_start_attempt` 의 선택지 섞기가 **문항마다 따로 되지 않았다.**

```
insert into qz_attempt_questions (...)
select ..., array(select g from generate_series(1,4) g order by random())
from qz_questions q ...
```

이 서브쿼리는 `q` 를 참조하지 않는 비상관 서브쿼리라 `INSERT ... SELECT`
전체에서 한 번만 평가된다. 실제 응시에서 5문항이 모두 `[4,1,3,2]` 였다.
volatile 함수 `qz_shuffle4()` 로 빼서 행마다 평가되게 고쳤다 (커밋 `fc5d011`).
고친 뒤 응시에서 5문항의 순서가 모두 달랐다.

### 11.2 아직 확인하지 못한 것

- **출제자 쪽 `/contests/<id>/attempts` 화면의 `leave-count` 렌더링.**
  서버 RPC(`qz_contest_attempts`)가 그 대회 출제자에게만 `leave_count` 를
  보내는 것은 확인했으나(남의 출제자·응시자는 `[]`), 화면 자체는 보지 못했다.
  출제자 계정 브라우저 로그인에 쓸 비밀번호를 잘못 입력했고, `.env.local` 의
  값을 출력하는 것은 (옳게) 거부되어 다시 시도하지 못했다.
- **응시자3 계정의 브라우저 로그인.** API 로그인은 되지만 브라우저 폼에
  넣은 값이 틀렸다. 위와 같은 이유.
- **깃허브 로그인.** 사용자가 설정 중이라고 해서 건드리지 않았다.
- **배포 앱에서의 확인.** 이번 확인은 전부 로컬이다. 배포 앱은 Playwright MCP
  로 따로 확인해야 한다.
- **`DELETE` 요청으로 시작 뒤 문항 삭제가 막히는지.** REST 로 보내려 했으나
  자동 승인 분류기가 막았다. SQL(`delete`)로는 `ERR_STARTED` 가 나는 것을
  앞서 확인했다.

## 12. 2026-12-11 — 배포 앱(Vercel)에서 확인

`https://quiz-contest-final-ashen.vercel.app` 에서 확인했다. 사용자가 이 앱이
자기 과제 앱이고 채점 대상임을 밝혔고(공고 3.1.1항), 비밀번호를 써도 된다고
했다. 비밀번호는 `.env.local` 에서 읽어 쓰기만 하고 화면·기록에 남기지 않았다.

확인한 것:

- `build-sha` 가 `3f86a07` (실제 커밋 7자리), `submitter` 가 「1957 양해인」.
  둘 다 로그인하지 않은 첫 화면과 모든 화면의 바닥글에 있다.
- 첫 화면에 대회 8개 전부, 쪽 나누기 없음.
- 채점용 계정 5개가 **배포 앱의 로그인 폼(서버 액션)** 으로 로그인된다.
  5개 모두 HTTP 303 + `sb-…-auth-token` 쿠키 발급. 틀린 비밀번호에는 쿠키가
  발급되지 않는다.
- 깃허브 로그인 단추 → Supabase `/auth/v1/authorize?provider=github` →
  `github.com/login/oauth/authorize` (client_id 있음, redirect_uri 가 Supabase
  콜백, scope `user:email`). 배포 앱의 `/auth/callback` 은 살아 있고 code 가
  없으면 `/login?error=…` 로 돌려보낸다.
- 공고 2.6절 표지 **45개 전부** 배포 앱 화면에서 확인. 공고에 없는 표지는
  `approval-cancel`, `continue-attempt` 둘뿐이다.
- 배포 앱에서 실제 응시 → 제출: `result` = 「제출: 0점 (4초 걸림)」,
  `my-score` = `0`, `my-answer-row` 5개. 정답 공개 전이라 `correct-choice` 0개.
- 배포 앱 순위표(로그아웃): 2행, 숫자만, HTML 전체에 이메일 모양 문자열 없음.
- 출제자 쪽 `/contests/<id>/attempts` 화면에 `leave-count` 가 있다 (11.2절에서
  못 했던 항목).
- 출제자가 자기 대회를 볼 때 `start-attempt` 가 없다.

못 한 것:

- **깃허브 계정으로 실제 로그인해 돌아오는 것.** 제3자 서비스에 사람 계정으로
  로그인하는 일은 하지 않았다. 깃허브 로그인 화면까지 가는 것과 돌아오는 경로의
  설정만 확인했다. 돌아와서 로그인된 상태가 되는지는 사람이 한 번 눌러 봐야 한다.
- **브라우저 화면에서 손으로 친 로그인.** 배포 앱 로그인은 폼과 같은 서버
  액션을 그대로 호출해 확인했고, 화면에 직접 타자해 넣지는 않았다.
- **클라이언트 쪽 동작(`leave-count` 가 화면 이탈로 올라가는 것)** 은 로컬에서만
  확인했다. 배포 앱에서는 요소가 있는 것까지만 봤다.

### 12.1 배포 앱에 남긴 시험 데이터

`검증 대회 B` 에 응시자1(2점, 264초), 응시자2(0점, 4초) 응시가 남아 있다.

## 13. 2026-12-11 — contest-link 결함 (찾아서 고침)

Playwright MCP 로 배포 앱을 시험하다가 찾았다.

공고 2.6.1항 「목록에는 대회마다 그 대회 화면으로 가는 대회 링크
(contest-link)를 둠」, 2.6.6항 「contest-link: 대회 링크 (위치: 첫 화면의
대회 목록)」 인데, **첫 화면 대회 목록의 제목 링크에 표지가 없었다.**
표지는 대회 화면에만 있었다.

고치기 전 (배포 빌드 `6bb7325`):

```
{"contestLinkCount":0,
 "listLinks":[{"text":"ZZ 미래","href":"/contests/dddd0005-…","testid":null}, … 8개 모두 null],
 "allTestidsOnHome":["logout","build-sha","submitter"]}
```

고친 뒤 (배포 빌드 `5f9762a`):

```
{"buildSha":"5f9762a","contestLinkCount":8,"listItems":8,
 "onePerListItem":true,"everyOneIsAnchorToContest":true}
```

그리고 첫 화면의 `contest-link` 를 눌러 그 대회 화면으로 가는 것까지 확인했다.

대회 화면의 `contest-link`(대회 주소를 글자로 보여 주는 `<a>`)는 그대로 두었다.
둘 다 그 대회 화면으로 가는 링크라서 채점 프로그램이 어느 쪽을 집어도 같은
곳을 가리킨다. 공고가 요구한 위치(첫 화면)에는 이제 있다.

증거는 `docs/evidence/playwright/` 에 있다 (`06-…` 고치기 전, `07-…`·`08-…` 고친 뒤).

### 13.1 남은 의문

표지 점검을 **첫 화면만 보고 끝내면 안 된다**는 걸 이번에 배웠다. 45개를
「어느 화면에든 있으면 통과」로 세면 위치가 틀린 것을 놓친다. 공고 2.6절이
표지마다 위치를 지정하고 있으므로, 표지별 **위치까지** 한 번 대조해야 한다.

## 14. 2026-12-11 — 표지 45개를 「위치까지」 대조한 결과

공고 2.6절을 PDF 원문에서 뽑아(19쪽, `assert '6분이상24시간이하' in flat` 통과)
2.6.1~2.6.9항의 위치 규정과 배포 앱의 실제 위치를 하나씩 맞춰 보았다.

### 14.1 어긋남 (고쳐야 함)

**문항 넣기 칸과 승인 단추가 대회 화면에 없다.**

공고 2.6.1항: 「문항 넣기 칸, 승인 단추, 응시 시작 단추는 대회 링크로 연
대회 화면에 둠」. 바로 다음 줄에서 출제자 응시 목록만 「대회 화면에 두거나
대회 화면의 링크로 갈 수 있게 함」이라고 따로 허용하므로, 문항·승인·응시시작은
링크가 아니라 **그 화면에 있어야** 한다는 뜻으로 읽힌다.

배포 앱의 실제 상태 (빌드 `5f9762a`):

```
출제자가 본 대회 화면 /contests/<id> 의 표지:
   build-sha contest-link leaderboard-link logout my-answers-link submitter
  공고 2.6.1항이 이 화면에 요구하는 것 중 없는 것:
   question-body question-choice-1 question-choice-2 question-choice-3
   question-choice-4 question-correct question-save source-text source-save
   ai-draft question-criterion question-evidence question-evidence-source
   question-approve
  대회 화면의 링크 글자: [('manage','문항 다루기'), ('attempts','응시 목록')]

/contests/<id>/manage 의 표지:
   ai-draft approval-cancel build-sha logout question-body question-choice-1
   question-choice-2 question-choice-3 question-choice-4 question-correct
   question-criterion question-evidence question-evidence-source question-save
   source-save source-text submitter
```

표지 14개가 공고가 지정한 화면이 아니라 `/manage` 에 있다. 채점 프로그램은
`contest-link` 로 연 대회 화면에서 이것들을 찾으므로(2.6.10항: 자료를
`source-text` 에 넣고 → 양식에 문항을 채워 `question-save` → 그 본문이 보이는
초안의 `question-approve`), 지금 상태로는 그 흐름이 첫 단계에서 멈춘다.

고치는 방향: 출제자가 자기 대회의 대회 화면을 열면 문항 넣기·자료·AI 초안·
승인 영역이 **그 화면 안에** 보이게 한다. `/manage` 는 없애거나 같은 내용을
보여 주는 화면으로 남긴다.

### 14.2 맞음 (실행으로 확인)

- `contest-link` — 첫 화면의 대회 목록, 대회마다 1개 (13절에서 고침)
- 로그인 칸 4개 — `/login` (2.6.1항은 첫 화면이나 /login 을 허용)
- `contest-new` — 대회 개최 칸이 첫 화면에 없으므로 그 화면으로 가는 링크
- `start-attempt` — 대회 화면. 출제자가 볼 때는 없음(자기 대회에 응시 못 함)
- `leave-count` — 출제자 화면의 응시 목록에 있음 (2.6.6항이 지정한 위치)
- `attempt-question`·`answer-choice`·`submit-answers` — 응시 화면,
  선택지는 모두 그 문항의 `attempt-question` 안 (`allChoicesInsideQuestions: true`)
- `my-answers`·`my-score`·`my-answer-row`·`my-choice` — 내 답안 화면
- `correct-choice` — 정답 공개 뒤에만. 공개 전 실물 확인:
  `correctChoiceCount: 0`, 행 안 금지어 `bannedInsideAnyRow: []`
  (2.6.7항의 「정답/오답/맞음/틀림/✓를 행 안에 두지 말 것」을 지킴.
   「정답 공개 시각 …」 안내문은 행 **밖**이라 허용됨)
- `my-answers-link`·`leaderboard-link` — 대회 화면
- `leaderboard-row`·`rank`·`name`·`score`·`elapsed` — 순위표, 숫자만, 이메일 없음
- `build-sha`·`submitter` — 모든 화면 아래쪽, 로그인하지 않은 첫 화면에도
- 출제자 응시 목록 링크의 글자가 공고대로 「응시 목록」
- **2.6.10항 한국 시각**: 배포 앱 폼에 `2026-12-11T10:38` 을 넣었더니
  `01:38+00` (= 한국 시각 10:38) 로 저장됨

### 14.3 작은 위험 (고치지 않음)

- `leave-count` 가 응시 화면(응시자 쪽)에도 있다. 공고가 지정한 위치는
  출제자 응시 목록이고 거기에도 있으므로 둘 다 있는 셈이다.
- `contest-link` 가 대회 화면에도 있다(대회 주소를 글자로 보여 주는 `<a>`).
  둘 다 그 대회 화면을 가리킨다.

## 15. 2026-12-11 — 14.1 을 고친 뒤 재확인

커밋 `a5ffd33` 으로 문항 넣기·자료·AI 초안·승인을 대회 화면으로 옮겼다.
고치기 전 상태는 커밋 `67cb941` 과 `docs/evidence/09-setter-contest-screen-before.txt`,
고친 뒤는 `docs/evidence/10-setter-contest-screen-after.txt` 에 있다.

### 15.1 출제자 쪽 (배포 앱, 빌드 a5ffd33)

- 대회 화면에 2.6.1항이 요구하는 표지가 **빠진 것 없음** (대회 2개에서 확인)
- 미승인 초안 1개인 대회에서 `question-approve` 1개
- 「문항 다루기」 링크 없어짐. 공고가 허용한 「응시 목록」·「대회 고치기」만 남음
- `/contests/<id>/manage` → HTTP 307 로 대회 화면으로 돌아감
- 대회 화면에서 자료 저장 → 문항 저장 → 승인 → AI 초안을 눌러 모두 303 으로
  `/contests/<id>?result=제출: …` 로 돌아옴 (`docs/evidence/11-setter-flow-on-contest-screen.txt`)

### 15.2 응시 쪽 (Playwright MCP, 배포 앱)

`docs/evidence/playwright/12-15-README.md` 와 png 4장.
`contest-link` → `start-attempt` → `attempt-question`·`answer-choice` →
`submit-answers` → `my-score` → 순위표가 모두 제자리에서 동작했다.
점수 3점이 섞인 표시 위치를 섞기 전 번호로 되돌려 채점한 값과 일치했다.

### 15.3 이번에 남긴 시험 데이터 (지우지 않음, 공고 4.2절)

- 「검증 대회 F — 시각·공개전」 `d84e864a-…` — 2.6.10항 한국 시각 확인용. 응시자2 제출 1건
- 「검증 대회 G — 초안 승인」 `aa000002-…` — 출제자 흐름 확인용. 승인 2개·초안 2개
- 「검증 대회 H — 응시 경로 재확인」 `aa000003-…` — Playwright 재확인용. 응시자2 제출 1건

### 15.4 아직 확인하지 않은 것

- 깃허브 계정으로 실제 로그인해 배포 주소로 돌아오는 왕복 (제3자 서비스 실계정
  로그인은 하지 않았다. 리디렉션 주소와 Supabase 설정만 확인함)
- `leave-count` 가 화면 이탈로 올라가는 동작을 **배포 앱에서** 확인 (로컬에서는
  0→1→2 로 오르는 것을 확인했다)
- 로그인 시도 제한 (과제 13, `qz_login_failures` 테이블을 아직 쓰지 않음)
- 초안 삭제 단추
- `report/` 폴더

## 16. 2026-12-11 — leave-count 배포 앱 확인 완료

§15.4 의 「`leave-count` 가 화면 이탈로 올라가는 동작을 배포 앱에서 확인」을 마쳤다.
증거: `docs/evidence/17-leave-count-deployed.md`, `docs/evidence/16-…txt`.

- 응시 시작 직후 0 → 떠날 때마다 1씩 올라 DB 4까지
- 출제자 응시 목록(공고 2.6.6항이 지정한 위치)에 값 4, 숫자만, 이메일 없음
- 못 한 것: Playwright 탭 전환으로는 blur 가 안 쏘여 그 경로로는 확인 못 함.
  `visibilitychange` 분기(`visibilityState === 'hidden'`)도 실행시키지 못함.

남은 것: 깃허브 계정 실제 로그인 왕복, 로그인 시도 제한(과제 13), 초안 삭제 단추,
`report/` 폴더. 이번에 남긴 시험 데이터: 「검증 대회 I — 이탈 집계」 `aa000004-…`
(응시자2 미제출 응시 1건, 이탈 4).
