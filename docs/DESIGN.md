# 설계 — 공정한 온라인 퀴즈 대회 웹앱

기준: `docs/기말과제공고_261204.pdf`, 요구사항: `docs/PRD.md` (R-·N- 번호는 PRD의 것)

작성: 2026-12-10 · 단계: 설계 (앞 `docs/PRD.md`, 다음 `docs/PLAN.md`)

---

## 1. 설계 원칙

PRD 4.1절에서 고른 **두 겹 차단**을 전체에 일관되게 적용한다.

1. **DB가 1차 방어선** — RLS 정책과 제약으로 "누가 어느 행을 읽고 쓰나"를 막는다.
2. **서버가 2차 방어선** — 시각 판정·계산·규칙 검사를 서버에서 다시 한다.
3. **화면은 방어선이 아니다** — 숨김·비활성은 공고 2.4절의 표시 요건을 채울 뿐이다.

이 순서는 설치된 Next 16 문서가 권하는 것과 같다. `app/guides/authentication.md`
는 "보안 검사의 대부분은 데이터 소스에 최대한 가깝게 수행해야 한다"고 하고,
proxy를 "유일한 방어선으로 써서는 안 되며 낙관적 검사용"으로 한정한다.

### 1.1 핵심 설계 결정: 민감한 열은 읽는 경로 자체를 막는다

RLS는 **행 단위**이고 **열 단위가 아니다.** 그런데 F3(정답이 공개 시각 전에
브라우저에 닿는 것)과 R-40(순위표에 이메일 금지)은 열 단위 문제다. 그래서
"조회한 뒤 가린다"가 아니라 **민감한 열을 포함하지 않는 읽기 경로만 제공**한다.

- `qz_questions` 는 **그 대회 출제자만** 직접 조회할 수 있다. 응시자와 외부인은
  아예 못 읽는다.
- 응시자가 보는 문항은 `security definer` 함수가 돌려주며, 그 함수의 반환
  타입에 `correct_choice` 가 **없다**. 실수로 흘릴 열이 존재하지 않는다.
- 순위표는 뷰 `qz_leaderboard` 로 제공하며, 그 뷰에 이메일 열이 **없다**.

## 2. 기술 선택

| 항목 | 선택 | 비고 |
|---|---|---|
| 프레임워크 | Next.js 16.5.1 App Router | 저장소 현재 상태 |
| 언어 | TypeScript, React 19.3.1 | |
| 스타일 | Tailwind 4 | |
| 인증·DB | Supabase (`@supabase/supabase-js`, `@supabase/ssr`) | PRD 4.1 |
| AI | 오픈라우터, `fetch` 직접 호출 | SDK 불필요 |
| 배포 | Vercel | N-05 |

### 2.1 Next 16에서 달라진 점 (반드시 지킬 것)

설치된 문서(`node_modules/next/dist/docs/`)에서 확인한 것이다. 학습 데이터나
인터넷 예제와 다르므로 그대로 따른다.

- **`middleware.ts` 는 deprecated 이고 `proxy.ts` 로 이름이 바뀌었다.** 내보내는
  함수 이름도 `proxy` 다 (`app/api-reference/file-conventions/middleware.md`:
  "has been **deprecated** in Next.js 16 and renamed to `proxy.js`").
  Supabase 예제는 대부분 `middleware.ts` 를 쓰므로 **그대로 베끼면 안 된다.**
- **`cookies()` 는 async 다.** `const cookieStore = await cookies()`.
- **`params` 는 Promise 다.** `const { id } = await params`.
- proxy에서는 `use server`·`use cache` 지시문이 동작하지 않고, `fetch` 캐시
  옵션도 듣지 않는다. 그래서 proxy에는 **DB 조회를 넣지 않는다.**

## 3. 구성 요소

```
app/
  layout.tsx                         화면 아래 build-sha, submitter (모든 화면)
  page.tsx                           첫 화면: 로그인 칸 + 대회 목록
  onboarding/page.tsx                역할 선택 (프로필 없는 계정만)
  contests/new/page.tsx              대회 개최
  contests/[id]/page.tsx             대회 화면
  contests/[id]/attempt/page.tsx     응시 화면
  contests/[id]/attempts/page.tsx    출제자용 응시 목록
  contests/[id]/leaderboard/page.tsx 순위표
  contests/[id]/my-answers/page.tsx  내 답안
  auth/callback/route.ts             깃허브 OAuth 코드 교환 (유일한 라우트 핸들러)
  **/actions.ts                      서버 액션 (대회·문항·응시·인증·이탈)
proxy.ts                             세션 쿠키 갱신 + 낙관적 리다이렉트만
lib/
  supabase/server.ts                 서버용 클라이언트 (publishable 키 + 사용자 쿠키)
  supabase/client.ts                 브라우저용 클라이언트 (publishable 키)
  ai.ts                              오픈라우터 호출 (import 'server-only')
  dal.ts                             세션·프로필 조회 (React cache)
  time.ts                            한국 시각 파싱·표시
db/schema.sql                        마감판 DB 정의 (공고 2.7.2항)
scripts/seed-grading-accounts.ts     채점용 계정 5개 생성
```

### 3.1 Supabase 클라이언트 3개와 키 분리 (N-01, N-02)

| 파일 | 키 | 쓰는 곳 | RLS |
|---|---|---|---|
| `lib/supabase/server.ts` | publishable | 서버 컴포넌트·서버 액션·라우트 핸들러 | **적용됨** (그 사용자로) |
| `lib/supabase/client.ts` | publishable | 로그인 폼 | 적용됨 |

> **구현과 맞춘 기록 (2026-12-11).** 처음 설계의 `lib/supabase/admin.ts`(secret
> 키 클라이언트)는 **만들지 않았다.** 채점용 계정은 Supabase 대시보드와 MCP 로
> 만들었고, 런타임·저장소 코드에 secret 키를 읽는 곳이 없다. 아래 문단도 그에
> 맞춰 읽는다. 브라우저 클라이언트의 파일 이름은 `client.ts` 다.

**런타임에 secret 키가 필요한 지점이 없다.** 점수 계산처럼 권한이 필요한 일은
secret 키가 아니라 아래의 `security definer` 함수가 맡는다. 그래서 secret 키
클라이언트를 아예 만들지 않아도 됐고, 만들지 않았다.

파일 맨 위에 `import 'server-only'` 를 넣어 클라이언트 번들에 섞이면 빌드가
깨지게 한다.

## 4. 데이터 모델

### 4.1 테이블

공고 2.7.3항의 테이블·열 이름은 그대로 쓴다. **더한 것은 ⊕ 로 표시**하며,
공고 2.7.2항에 따라 README.md에도 명시한다.

```sql
qz_profiles
  user_id       uuid  PK  -> auth.users(id) on delete cascade
  display_name  text  not null
  role          text  not null  check (role in ('setter','player'))
  created_at    timestamptz not null default now()          ⊕

qz_contests
  id            uuid  PK  default gen_random_uuid()
  setter_id     uuid  not null -> qz_profiles(user_id)
  title         text  not null
  starts_at     timestamptz not null
  ends_at       timestamptz not null
  created_at    timestamptz not null default now()          ⊕
  check (ends_at - starts_at >= interval '6 minutes')        -- R-05
  check (ends_at - starts_at <= interval '24 hours')         -- R-05

qz_sources                                                   ⊕ 테이블
  contest_id    uuid  PK -> qz_contests(id) on delete cascade
  source_text   text  not null default ''
  updated_at    timestamptz not null default now()

qz_questions
  id               uuid  PK default gen_random_uuid()
  contest_id       uuid  not null -> qz_contests(id) on delete cascade
  body             text  not null
  choices          text[] not null  check (array_length(choices,1) = 4)
  correct_choice   int   not null   check (correct_choice between 1 and 4)
  approved         boolean not null default false
  criterion        text                                      ⊕ question-criterion
  evidence         text                                      ⊕ question-evidence
  evidence_source  text                                      ⊕ question-evidence-source
  created_at       timestamptz not null default now()         ⊕

qz_attempts
  id            uuid  PK default gen_random_uuid()
  contest_id    uuid  not null -> qz_contests(id) on delete cascade
  player_id     uuid  not null -> qz_profiles(user_id)
  started_at    timestamptz not null default now()
  submitted_at  timestamptz
  score         int
  leave_count   int   not null default 0                      ⊕ R-27
  unique (contest_id, player_id)                              -- R-19

qz_attempt_questions                                          ⊕ 테이블 (R-26)
  attempt_id    uuid  -> qz_attempts(id) on delete cascade
  question_id   uuid  -> qz_questions(id) on delete cascade
  display_order int   not null
  choice_order  int[] not null  check (array_length(choice_order,1) = 4)
  PK (attempt_id, question_id)

qz_responses
  attempt_id    uuid  -> qz_attempts(id) on delete cascade
  question_id   uuid  -> qz_questions(id) on delete cascade
  choice        int   not null  check (choice between 1 and 4)
  PK (attempt_id, question_id)                                -- 중복 답안 불가
```

### 4.2 더한 것들의 근거

- **`qz_sources` 를 따로 둔 이유** — 대회의 자료(공고 2.5절 4번)를
  `qz_contests` 에 두면, 외부인도 대회 목록을 봐야 하므로(R-50) 공개 조회에
  자료가 함께 열린다. 자료에는 근거 문장의 원문이 들어 있어 응시자에게
  힌트가 된다. 테이블을 나눠 자료는 출제자만 읽게 한다.
- **`qz_attempt_questions` 를 둔 이유** — R-26의 섞은 순서를 저장한다. 두 가지가
  걸려 있다. 첫째, R-20에서 재진입할 때 같은 순서를 보여야 한다. 둘째,
  `correct_choice` 와 `choice` 는 **섞기 전 번호**이므로(공고 2.7.3항) 응시자가
  고른 화면상 위치를 원래 번호로 되돌릴 표가 필요하다. 이게 없으면 채점이
  틀린다.
  - 대안으로 `hash(attempt_id, question_id)` 로 매번 같은 순서를 계산하면
    테이블이 필요 없다. 저장하는 쪽을 고른 이유는 (1) 해시 구현을 바꾸면 과거
    응시의 순서가 조용히 달라지고, (2) 저장해 두면 "재진입해도 순서가 같다"를
    DB 조회 출력으로 증거로 낼 수 있어서다(공고 3.3절 5번 나.).
- **`leave_count` 를 `qz_attempts` 에 둔 이유** — 응시 1건에 1개 값이고,
  출제자의 응시 목록(R-28)에서 응시 행과 함께 읽는다.
- **지각 여부는 열로 두지 않는다** — `submitted_at - started_at > 300초` 로
  계산한다. 저장하면 `submitted_at` 과 어긋날 수 있다. `score` 는 공고가
  요구하는 열이므로 저장하고, 지각이면 0을 넣는다(R-23).

### 4.3 ER 관계

```
auth.users 1─1 qz_profiles
qz_profiles 1─N qz_contests        (setter_id)
qz_contests 1─1 qz_sources
qz_contests 1─N qz_questions
qz_contests 1─N qz_attempts
qz_profiles 1─N qz_attempts        (player_id)
qz_attempts 1─N qz_attempt_questions ─ N─1 qz_questions
qz_attempts 1─N qz_responses         ─ N─1 qz_questions
```

보고서용 ER 다이어그램은 이 관계로 그린다(공고 3.3절 6번).

## 5. RLS 정책

모든 `qz_` 테이블에 `enable row level security` 를 켠다. 정책이 **없는** 동작은
막힌 것이다 — 이게 R-37(점수·역할·답안 변경 불가)을 지키는 방식이다.

| 테이블 | select | insert | update | delete |
|---|---|---|---|---|
| `qz_profiles` | 본인 행만 | 본인 행, `role in ('setter','player')`, 행이 없을 때만 | **정책 없음** | **정책 없음** |
| `qz_contests` | **누구나** (anon 포함) | `role='setter'` + `setter_id = auth.uid()` (시작 시각은 제한하지 않음 — 5.1절) | 소유 출제자 + `now() < starts_at` | 소유 출제자 + `now() < starts_at` |
| `qz_sources` | 소유 출제자만 | 소유 출제자 + `now() < starts_at` | 소유 출제자 + `now() < starts_at` | **정책 없음** |
| `qz_questions` | **소유 출제자만** | 소유 출제자 + `now() < starts_at` + **`approved = false`** | 소유 출제자 + `now() < starts_at` + `approved = false` | 소유 출제자 + `now() < starts_at` + `approved = false` |
| `qz_attempts` | 본인 응시 **또는** 그 대회 출제자 | **정책 없음** (함수로만) | **정책 없음** | **정책 없음** |
| `qz_attempt_questions` | 본인 응시의 것 | **정책 없음** | **정책 없음** | **정책 없음** |
| `qz_responses` | 본인 응시의 것 | **정책 없음** (함수로만) | **정책 없음** | **정책 없음** |

이 표에서 바로 나오는 결과:

- `qz_profiles` 에 update 정책이 없으므로 **역할을 바꿀 길이 없다** (R-37).
- `qz_attempts` 에 update 정책이 없으므로 **점수를 손댈 길이 없다** (R-37).
- `qz_responses` 에 update 정책이 없으므로 **제출한 답안을 고칠 수 없다** (R-21).
- `qz_questions` 의 select가 출제자 한정이므로 **정답이 응시자 쪽 조회 경로에
  아예 없다** (F3).
- `qz_questions` 의 update·delete에 `approved = false` 가 붙어 **승인된 문항은
  출제자도 고치거나 지울 수 없다** (R-06, R-07).
- `qz_questions` 의 **insert에도 `approved = false`** 를 걸어, 출제자 계정으로
  `approved: true` 를 직접 insert 해 6.1절 승인 검사를 건너뛰는 길을 막는다
  (R-06). 이게 없으면 "승인한 문항만 쓰인다"가 성립하지 않는다.

### 5.1 시작 시각을 과거로 막지 않는다

`qz_contests` insert에 `starts_at > now()` 를 **걸지 않는다.** 공고 2.2절 3번은
"시작 시각은 지금 이후의 어느 때로든 **정할 수 있어야** 함"이라는 능력 요건이고,
과거 시각을 거부하라는 요구는 공고에 없다. 「시작시각」이 나오는 공고의 모든 줄을
확인했고, 금지 규칙은 R-07(시작 뒤 수정 금지)과 R-17(응시 가능 구간)뿐이다.

막으면 안 되는 실질적 이유도 있다. 시각 칸은 `datetime-local` 이라 분 단위이고,
채점 프로그램이 현재 분을 넣으면(09:00:40에 `2026-12-15T09:00`) `starts_at` 이
최대 59초 과거가 된다. 여기서 거부하면 **대회 개최 자체가 실패하고**, 공고 3.2절
5번에 따라 그 뒤 기본 기능·규칙 준수·허점 점검이 연쇄 실패한다. 얻는 점수는
없고 잃는 것은 전부인 선택이다.

대회 길이 6분~24시간(R-05)은 그대로 CHECK 제약으로 막는다. 이건 공고가 범위를
명시한 금지 규칙이다.

### 5.2 RLS만으로는 부족하다 — 테이블 권한도 회수한다

5절 표에서 "정책 없음"으로 막은 update·delete는 **오류가 아니라 0행 성공으로
돌아온다.** RLS에 허용 정책이 없는 UPDATE/DELETE는 대상 행이 보이지 않는 것과
같아서, PostgREST는 2xx와 "영향받은 행 0"을 준다. insert만 `42501` 을 던진다.

그래서 두 가지 문제가 생긴다. 첫째, 12절의 「막힘」 변환이 받을 오류가 없다.
둘째, 허점 점검이 상태 코드를 본다면 역할·점수 변경 요청이 **막히지 않은 것으로
읽힐 수 있다.**

대응으로 테이블 권한을 명시적으로 회수한다.

```sql
revoke update, delete on qz_profiles,  qz_attempts, qz_responses,
                          qz_attempt_questions from anon, authenticated;
revoke insert            on qz_attempts, qz_responses,
                          qz_attempt_questions from anon, authenticated;
revoke all               on qz_questions, qz_sources from anon;
```

- 이러면 같은 요청이 `42501 insufficient_privilege` 로 거부되어 **막혔다는 사실이
  응답에 드러난다.**
- 쓰기는 모두 6절의 `security definer` 함수를 지나므로 이 회수가 정상 동작을
  막지 않는다. 함수는 소유자 권한으로 돌기 때문이다.
- 공고 3.3절 4번은 "테이블과 그 접근 설정(**RLS 정책과 테이블 권한**)"을 Supabase
  MCP로 확인한 화면을 요구한다. 즉 테이블 권한은 선택이 아니라 확인 대상이다.
- RLS 정책은 그대로 둔다. 권한 회수가 1차, RLS가 2차다.

## 6. DB 함수 (쓰기 경로)

모두 `security definer`, `set search_path = public, pg_temp`, `revoke execute from
public` 뒤 필요한 역할에만 `grant execute`. 규칙 위반은 **예외를 던지고**,
서버가 그 오류 코드를 받아 `result` 에 「막힘: 이유」를 넣는다(R-43, R-44).

| 함수 | 하는 일 | 지키는 요구사항 |
|---|---|---|
| `qz_start_attempt(contest_id)` | 호출자가 `player` 인지, 그 대회 출제자가 아닌지, 지금이 시작~종료 사이인지, 승인 문항이 5~20개인지 확인한 뒤 응시 1건과 `qz_attempt_questions`(섞은 순서)를 만든다. 이미 있으면 예외 | R-17, R-18, R-19, R-26, R-30 |
| `qz_get_attempt(contest_id)` | 호출자의 응시와 문항을 저장된 순서대로 돌려준다. **반환 타입에 `correct_choice` 가 없다.** 제한 시간이 지났어도 문항과 선택지를 돌려준다 | R-20, R-24, F3 |
| `qz_submit_answers(attempt_id, question_ids[], display_choices[])` | 응시 소유 확인, `submitted_at is null` 확인. 화면상 선택 위치를 `choice_order` 로 원래 번호로 되돌려 `qz_responses` 에 넣는다. `elapsed = now() - started_at`, 지각이면 `score = 0`, 아니면 맞힌 수. `submitted_at`·`score` 를 쓴다. 종료 시각은 보지 않는다 | R-21, R-22, R-23, R-25, R-31 |
| `qz_record_leave(attempt_id)` | 응시 소유 + 미제출 확인 후 `leave_count` 를 1 올린다 | R-27 |
| `qz_approve_question(question_id)` | 소유 출제자 + `now() < starts_at` 확인. 아래 승인 조건 4가지를 검사하고 통과하면 `approved = true` | R-07, R-12 ~ R-15 |
| `qz_my_answers(contest_id)` | 호출자의 답안. `correct_choice` 는 **`now() >= ends_at + interval '300 seconds'` 일 때만** 채우고, 그전에는 NULL | R-33, R-35, R-36 |
| `qz_contest_attempts(contest_id)` | **그 대회 출제자에게만** 응시 목록을 돌려준다: `display_name`, `started_at`, `submitted_at`, `score`, `leave_count`. 이메일과 답안 내용은 반환 타입에 없다 | R-28, 8.5절 |

`qz_contest_attempts` 가 필요한 이유: `qz_profiles` 의 select가 본인 행 한정이라
출제자가 응시자의 `display_name` 을 읽을 경로가 없다. 공고 2.2절 8번은 출제자가
이탈 횟수가 많은 **응시자에게** 따로 확인할 수 있어야 한다고 하므로 누구인지
알아야 한다. 1.1절 원칙대로 돌려줄 열을 함수 반환 타입에 고정해, 이메일이 섞일
가능성을 없앤다.

### 6.1 승인 조건 검사 (`qz_approve_question`)

공고 2.5절 3번을 그대로 옮긴다. 손으로 넣은 초안에도 똑같이 적용한다.

1. **최상급 표현** — `body` 에 「가장」「최초」「최고」「제일」「최대」「최소」가
   하나라도 있으면 `criterion` 이 비어 있으면 안 된다 → `ERR_CRITERION`
2. **근거 문장** — `evidence` 가 비어 있으면 안 되고, `qz_sources.source_text`
   안에 **그대로** 들어 있어야 한다 → `ERR_EVIDENCE`
   - 비교는 공백을 하나로 줄이고 앞뒤를 자른 뒤 부분 문자열로 본다. 자료가
     비어 있으면 어떤 근거 문장도 통과하지 못한다.
3. **근거의 출처** — `evidence_source` 가 비어 있으면 안 된다 → `ERR_SOURCE`
4. **선택지 4개가 서로 다름** — 공백을 정리한 뒤 중복이 있으면 안 된다
   → `ERR_CHOICES`

> 공고 2.6.10항에 따르면 채점 프로그램은 문항을 넣기 전에 자료를 `source-text`
> 에 넣으므로 자료가 비는 경우는 없다. 그래도 2번은 자료가 빌 때 승인을 막는
> 쪽으로 구현한다.

### 6.2 순위표 뷰

```sql
create view qz_leaderboard as
select a.contest_id,
       rank() over (partition by a.contest_id
                    order by a.score desc, elapsed asc) as rank,
       p.display_name as name,
       a.score,
       elapsed
from   qz_attempts a
join   qz_profiles p on p.user_id = a.player_id
cross  join lateral (select floor(extract(epoch from
         (a.submitted_at - a.started_at)))::int as elapsed) e
where  a.submitted_at is not null
  and  a.submitted_at - a.started_at <= interval '300 seconds';
```

- **이메일 열이 없다.** 조회 결과에 넣을 수가 없으므로 R-40이 구조적으로 지켜진다.
- `rank()` 를 쓴다. `dense_rank()` 가 아니다 — 공고 2.3절 4번은 동점 다음 순위를
  인원만큼 **건너뛰라**고 한다(1, 1, 3). `rank()` 가 그 동작이다 (R-41).
- `where` 절이 미제출과 지각을 뺀다 (R-38).
- `security_invoker = false`(기본값)로 두어 소유자 권한으로 돌게 하고 `anon`
  과 `authenticated` 에 `select` 를 준다. 외부인도 봐야 하기 때문이다(R-42).
  **노출 열을 위 4개로 고정한 것이 이 선택의 전제다.**
- 대회 목록용으로 같은 방식의 `qz_contest_public` 뷰를 둔다 — `id`, `title`,
  `starts_at`, `ends_at`, 승인 문항 수. 승인 문항 수를 세기 위해
  `qz_questions` 를 열지 않아도 되게 한다 (R-51).

## 7. 인증과 역할

### 7.1 로그인

- **이메일·비밀번호** (R-46) — 서버 액션에서 `signInWithPassword`.
- **깃허브** (R-45) — 서버 액션에서 `signInWithOAuth({ provider: 'github',
  options: { redirectTo: <배포주소>/auth/callback } })` 로 URL을 받아
  `redirect()` 한다. `app/auth/callback/route.ts` 가 코드를 세션으로 바꾼 뒤
  첫 화면이나 `/onboarding` 으로 보낸다.
- 세션은 `@supabase/ssr` 의 쿠키 방식으로 들고, `proxy.ts` 가 갱신한다.
  proxy는 **DB를 조회하지 않는다** (2.1절).

### 7.2 역할 결정 (PRD 4.2)

```
로그인 성공
  └ qz_profiles 행이 있나?  (lib/dal.ts, React cache 로 1회만 조회)
      ├ 있다  → 그 역할로 진행
      └ 없다  → /onboarding 으로 보냄

/onboarding
  역할을 고르세요. 한 번 고르면 바꿀 수 없습니다.
    [ 출제자로 시작 ]   [ 응시자로 시작 ]
```

- 서버 액션이 `qz_profiles` 에 insert 한다. RLS insert 정책이 `user_id =
  auth.uid()`, `role in ('setter','player')`, 그리고 행이 없을 때만을 보장한다.
  PK가 `user_id` 이므로 두 번째 insert는 DB가 거부한다.
- update 정책이 없으므로 그 뒤 변경은 불가능하다 (R-37).
- `display_name` 은 깃허브 프로필 이름이나 이메일 앞부분에서 가져오고, 비면
  「응시자」/「출제자」 뒤에 짧은 번호를 붙인다. 순위표에 쓰이는 값이다.
- 채점용 계정 5개는 `scripts/seed-grading-accounts.ts` 가 `role` 과
  `display_name` 을 미리 넣으므로 이 화면을 지나지 않는다 (R-47).

## 8. 화면 설계

표지는 `CLAUDE.md` 1절의 45개를 철자 그대로 쓴다. 아래 괄호가 그 위치다.

### 8.1 첫 화면 `/` — 외부인도 전부 보임

```
┌────────────────────────────────────────────────┐
│ 퀴즈 대회                        [로그아웃]    │  logout (로그인 시)
│                                                │
│ 로그인                                         │
│  이메일 [______]  비밀번호 [______]  [로그인]  │  login-email, login-password,
│                                                │  login-submit
│  [ 깃허브로 로그인 ]                           │  login-github
│                                                │
│ 대회 목록                      [대회 개최]     │  contest-new
│  ─ 진행 중 ─                                   │
│  2026 겨울 1차 · 12/15 09:00~10:00  [대회]     │  contest-link
│  ─ 시작 전 ─ / ─ 끝남 ─  (모두 한 화면에)      │  R-51, R-52
├────────────────────────────────────────────────┤
│ a1b2c3d   1957 양해인                          │  build-sha / submitter
└────────────────────────────────────────────────┘
```

- 로그인 칸을 첫 화면에 둔다(R-49). `/login` 은 만들지 않는다.
- 목록은 한 번에 모두 렌더한다. 쪽 나누기·「더 보기」·`limit` 를 쓰지 않는다(R-52).
- 바닥글은 `app/layout.tsx` 에 있어 **로그인하지 않은 첫 화면에도 보인다**(R-58).

### 8.2 대회 개최 화면 `/contests/new` — 출제자만

```
대회 개최
  대회 이름   [________________]        contest-title
  시작 시각   [2026-12-15T09:00]        contest-starts   (datetime-local)
  종료 시각   [2026-12-15T10:00]        contest-ends     (datetime-local)
  [저장]                                contest-save
  결과: 막힘: 대회 길이는 6분~24시간    result
```

- 첫 화면에 개최 칸을 두지 않으므로 첫 화면에 `contest-new` 링크를 둔다(공고 2.6.3항).
- 시각 칸은 9절대로 한국 시각으로 읽는다. 과거 시작 시각은 막지 않는다(5.1절).
- 길이 범위 위반은 `result` 에 「막힘」으로 보여주고, DB CHECK 제약이 실제로 막는다.

### 8.3 대회 화면 `/contests/[id]`

세 역할이 같은 경로를 쓰고, 보이는 내용이 역할에 따라 다르다.

```
2026 겨울 1차
시작 12/15 09:00  종료 12/15 10:00  (한국 시각)
승인 문항 7개 · 정답 공개 12/15 10:05

[출제자(소유자)에게만]
  대회의 자료
   [____________________________]  source-text
   [자료 저장]                      source-save
   [AI로 문항 초안 만들기]          ai-draft
  문항 넣기
   본문 [______]                    question-body
   선택지 1~4 [__][__][__][__]      question-choice-1, question-choice-2,
                                    question-choice-3, question-choice-4
   정답 [_]                          question-correct
   판단 기준 [______]                question-criterion
   근거 문장 [______]                question-evidence
   근거의 출처 [______]              question-evidence-source
   [저장]                            question-save
  초안 목록 (카드 1개 = 초안 1개)
   ┌──────────────────────────────┐
   │ 다음 중 가장 큰 행성은?       │  ← 본문을 글자로 보여줌 (R-59)
   │ 1 지구 2 목성 3 화성 4 금성   │
   │ [승인]                        │  question-approve
   └──────────────────────────────┘
  [응시 목록]                        링크 글자 고정 (R-54)

[응시자에게만]
  [응시 시작]                        start-attempt
  [내 답안]                          my-answers-link

[누구에게나]
  [순위표]                           leaderboard-link
  결과: ...                          result
```

- **응시 목록·순위표·내 답안은 링크로 분리한다.** 공고 2.6.1항이 허용하는
  방식이고, 대회 화면이 역할별로 이미 복잡해서다. 링크 글자는 「응시 목록」으로
  고정한다.
- 초안 카드는 본문 글자와 `question-approve` 를 **같은 카드 안에** 두고, 카드
  하나에 다른 초안의 본문을 넣지 않는다(R-59). 승인된 문항 카드에는
  `question-approve` 를 두지 않는다.
- 승인 취소 단추를 둘 경우 표지는 `question-unapprove` 로 한다 — 공고 목록에
  없는 이름이므로 채점용 표지와 겹치지 않는다.

### 8.4 응시 화면 `/contests/[id]/attempt`

```
남은 시간 3:41          응시 화면을 2번 벗어났습니다.
                        이 횟수는 출제자에게 보입니다.   ← R-29

┌ 문항 1 ─────────────────────────┐   attempt-question
│ 다음 중 가장 큰 행성은?         │
│ ( ) 화성  ( ) 목성              │   answer-choice (문항 요소 안)
│ ( ) 금성  ( ) 지구              │
└─────────────────────────────────┘
┌ 문항 2 ─────────────────────────┐   attempt-question
...                                     ← 전체를 한 화면에 (R-55)

[답안 제출]                            submit-answers
결과: 제출 — 7문항 중 5개                result
```

- 문항 전체를 한 화면에 렌더한다. 「다음」 단추를 두지 않는다(R-55).
- `answer-choice` 는 그 문항의 `attempt-question` 요소 **안**에 둔다(R-56).
- 남은 시간은 보기용이다. 0이 되어도 화면을 잠그지 않는다 — 제한 시간이 지난
  뒤에도 문항과 선택지가 남아 제출할 수 있어야 한다(R-24). 판정은 서버가 한다.
- 제출 뒤 `result` 는 제한 시간 안이면 「제출」, 지나면 「지각」으로 시작한다(R-60).

### 8.5 나머지 화면

| 경로 | 내용 | 표지 |
|---|---|---|
| `/contests/[id]/attempts` | 출제자용. 응시자 이름, 제출 시각, 이탈 횟수. `qz_contest_attempts` 로 읽는다 | `leave-count` |
| `/contests/[id]/leaderboard` | 순위표. 외부인도 봄 | `leaderboard-row` 안에 `rank`·`name`·`score`·`elapsed` — **숫자만** (R-61) |
| `/contests/[id]/my-answers` | 내 점수와 문항별 행 | `my-answers`, `my-score`, `my-answer-row` 안에 `my-choice`, 공개 뒤에만 `correct-choice` |

`my-answers` 는 공개 시각 전에 `my-answer-row` 안에 「정답」「오답」「맞음」
「틀림」이나 ✓ 를 **넣지 않는다**(공고 2.6.7항). `qz_my_answers` 가 공개 시각
전에는 `correct_choice` 를 NULL로 주므로, 화면에 쓸 값 자체가 없다.

## 9. 시각 처리 (R-62, N-04)

채점 프로그램은 시각 칸에 한국 시각을 넣는다. 서버의 시간대에 의존하지 않고
명시적으로 다룬다.

- 입력 칸은 `datetime-local` 로 하고, 채점 프로그램이 넣는
  `2026-12-15T09:00` 을 받는다.
- 서버가 이 문자열에 **`+09:00` 을 붙여** `timestamptz` 로 저장한다. 값에 이미
  오프셋이 있으면(`2026-12-15T09:00:00+09:00`) 그대로 쓴다. 둘 다
  `lib/time.ts` 의 한 함수에서 처리한다.
- 표시는 `Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul' })` 로 한다.
- 모든 판정의 기준 시각은 **DB의 `now()`** 다. 브라우저 시각은 남은 시간 표시에만
  쓰고 판정에 쓰지 않는다.

## 10. 이탈 횟수 기록 (R-27 ~ R-29)

- 응시 화면에서 `document.visibilityState` 가 `hidden` 으로 바뀔 때, 그리고
  `window` 가 `blur` 될 때 1회로 센다. 한 번의 탭 전환이 두 이벤트를 모두 내므로,
  「벗어나 있는 상태」를 들고 `focus` 또는 `visible` 로 돌아오기 전까지는 다시
  세지 않는다. (처음에는 1초 창으로 묶었으나 1초 안의 서로 다른 두 이탈을 덜
  세므로 상태 방식으로 바꿨다 — `docs/evidence/22-leave-count-undercount.md`.)
- **서버 액션 `recordLeave` 로 보낸다.** `sendBeacon` 과 `/api/leave` 라우트
  핸들러는 쓰지 않았다(그런 라우트를 만들지 않았다). Next 가 서버 액션 POST 의
  출처를 확인하므로 교차 출처 요청은 실행 전에 거부된다.
- 서버 액션은 `qz_record_leave` 를 부른다. 응시 소유자이고 아직 제출하지
  않았을 때만 올라간다. 클라이언트는 횟수를 보내지 않는다.
- **화면 이탈을 막지 않는다.** 경고창이나 포커스 가로채기를 넣지 않는다.
- 응시자 화면의 횟수는 서버 값으로 렌더하고, 이벤트가 나면 화면에서 1 올려
  보여준다. 점수에는 영향이 없다.

## 11. AI 문항 초안 (R-09 ~ R-11)

**오픈라우터 키가 없어도 앱이 멈추지 않는다.** 키는 아직 없는 상태이므로 이
경로를 먼저 "실패하는 경로"로 만들고, 키가 생기면 값만 채운다.

서버 액션 `aiDraft`(`app/contests/[id]/manage/actions.ts`)가 `lib/ai.ts` 를 부른다.
(처음 설계의 `POST /api/ai-draft` 라우트 핸들러는 **만들지 않았다.** 아래 표의
분기는 그대로 서버 액션 안에 있다.) 동작:

```
키(OPENROUTER_API_KEY)가 없다          → { ok: false, reason: 'NO_KEY' }
자료(source_text)가 비어 있다           → { ok: false, reason: 'NO_SOURCE' }
오픈라우터 호출이 실패·시간초과·비정상   → { ok: false, reason: 'CALL_FAILED' }
응답 JSON이 기대한 모양이 아니다        → { ok: false, reason: 'BAD_SHAPE' }
성공                                    → { ok: true, drafts: [...] }
```

- 어느 경우에도 **예외를 던지지 않고** `ok: false` 로 돌려준다. HTTP 상태는 200을
  쓴다. 화면이 오류 처리 분기 없이 `result` 만 쓰면 되게 하려는 것이다.
- `ok: false` 면 화면은 `result` 에 **「실패」로 시작하는 글**을 넣고 손으로 넣는
  칸을 안내한다. 예: 「실패: AI 초안을 만들지 못했습니다. 아래 칸에 손으로 넣어
  주세요.」 그리고 `question-body` 에 포커스를 준다 (R-11, R-60).
- `AbortController` 로 20초 제한을 둔다.
- 호출은 **서버에서만** 한다. 키가 브라우저로 가지 않는다 (N-01).
- 만들어진 초안은 `approved = false` 로 저장되며, 승인은 6.1절 검사를 통과해야
  한다. AI 초안도 손으로 넣은 초안과 같은 문을 지난다 (R-06).
- 저장소에 AI 호출 코드가 있어야 한다(공고 3.1.1항 ⑧). 키가 없어도 코드는 남는다.

## 12. 금지 동작의 표시와 차단 (R-43, R-44)

두 겹을 한 흐름으로 묶는다.

```
화면          서버 액션 / 라우트 핸들러        DB
─────         ──────────────────────           ──────
단추를 숨기   역할·소유·시각·상태를 다시      RLS 정책 + 제약 +
거나 비활성   검사하고, 어긋나면              함수 안의 검사.
(상태를 보고) { blocked, reason } 반환        어긋나면 예외.
   ↑                   │                          │
   └── result 「막힘: 이유」 ◄───────────────────┘
```

- 서버 액션은 세 가지를 모두 「막힘: …」 으로 바꾼다.
  1. DB 함수가 던진 예외 코드 (`ERR_CRITERION`, `ERR_EVIDENCE`, `ALREADY_ATTEMPTED` …)
  2. 테이블 권한 거부 `42501` (5.2절)
  3. RLS가 조용히 걸러 **영향 행이 0**인 경우 — 오류가 없으므로 영향 행 수를
     직접 보고 0이면 막힌 것으로 처리한다. 5.2절의 권한 회수로 대부분은 1·2번에서
     걸리지만, 영향 행 수 확인을 마지막 그물로 남긴다.
- 화면에 단추가 아예 없는 금지 동작(역할 변경, 점수 변경)은 공고 2.4절의 "단추를
  숨긴다"에 해당하므로 `result` 문구를 따로 만들지 않는다. 차단은 5.1·5.2절과
  RLS가 하고, 시험 계획에서 요청을 직접 보내 확인한다.
- 화면에서 단추를 숨기는 것은 **표시 요건을 채우려는 것이고**, 차단은 아래
  두 층이 한다. 화면 조건을 지워도 동작이 막혀야 정상이다 — 시험 계획에서
  이걸 확인한다.

## 13. 채점용 계정 준비 (R-47)

`scripts/seed-grading-accounts.ts` 가 secret 키로 계정 5개를 만든다.

- 이메일과 표시 이름은 **공고 4.2절 1번 표**에서 읽어 쓴다. 비밀번호는 e-class
  쪽지 값을 환경변수로 받는다.
- **이메일과 비밀번호를 이 저장소에 적지 않는다.** 저장소는 12/15에 공개되고,
  비밀번호를 올리면 공고 3.2절 3번 감점 대상이다.
- 가입 확인 메일 없이 바로 로그인되게 만든다 (`email_confirm: true`).
- 출제자 2개는 `role='setter'`, 응시자 3개는 `role='player'` 로
  `qz_profiles` 행을 함께 넣는다.
- 스크립트는 여러 번 실행해도 같은 결과가 되게 한다.

## 14. 확인 계획과의 연결

세부 항목은 `docs/TEST-PLAN.md` 에서 정한다. 이 설계가 확인을 전제하는 지점은
아래와 같다.

- **RLS·함수** — Supabase MCP로 정책과 테이블 권한을 읽어 5절 표와 맞는지 본다.
  바꿀 때도 Supabase MCP로 바꾼다 (공고 3.3절 4번의 대화 화면 3가지).
- **서버 차단** — 화면을 거치지 않고 요청을 직접 보내 거부되는지 본다. 특히
  `qz_questions` 직접 조회, 남의 `qz_attempts` 조회, `role`·`score` 수정,
  공개 시각 전 정답 조회.
- **기본 흐름** — Playwright MCP로 **배포한 앱**에서 확인한다.
- **표지** — 공고 2.6.11항 콘솔 코드를 화면마다 돌린다.
- **지각 경로** — 응시 시작 후 315초쯤에 제출해 `result` 가 「지각」으로
  시작하고 순위표에서 빠지는지 본다 (채점 프로그램과 같은 조건).
- **비밀값** — `.next` 빌드 산출물과 커밋 기록을 검색해 키가 없음을 확인한다.

## 15. 남은 결정과 전제

1. **Supabase 프로젝트 주소와 publishable 키** — 새 프로젝트를 만드는 중이다.
   값이 오면 `.env.local` 에 넣는다. 변수 이름은 `.env.local.example` 에 잡아 뒀다.
2. **오픈라우터 키** — 아직 없다. 11절대로 키 없이도 동작하게 만들고, 키가
   생기면 `OPENROUTER_API_KEY` 만 채운다. 모델 이름은 `OPENROUTER_MODEL` 로
   받고 기본값을 코드에 둔다.
3. **`submitter` 값** — 「1957 양해인」으로 고정한다 (R-58).
4. **AI 초안 1회 호출로 몇 개를 만들까** — 채점 프로그램은 `ai-draft` 를 1회만
   누른다. 한 번에 5개를 만들어 승인 문항 수 하한(5개)을 한 번에 채울 수 있게
   한다. 내 판단이며, 바꿔도 채점에는 영향이 없다.
5. **응시 중 고른 답의 중간 저장** — `localStorage` 에 임시 저장한다(16.1절).
6. **일반 보안 수칙의 범위** — 전부 넣는다(17절).

## 16. 이어 풀기

### 16.1 고른 답은 `localStorage` 에 임시 저장한다

`qz_responses` 에는 **제출 시점에만** 쓴다. 제출 전 고른 답은 브라우저의
`localStorage` 에 담아 새로고침·재진입 때 되살린다.

- 키는 **응시 id**로 한다: `qz:attempt:<attempt_id>`.
- 담는 값은 **화면상 선택 위치뿐**이다. 정답은 애초에 클라이언트로 오지
  않으므로(1.1절) 담길 것이 없다.
- `sessionStorage` 가 아니라 `localStorage` 를 쓴다. `sessionStorage` 는 탭을
  닫으면 사라져, 공고 2.2절 4번의 "대회 화면이나 응시 화면에 **다시 들어옴**"을
  다른 탭에서 하면 복원되지 않는다. `localStorage` 는 같은 브라우저의 다른
  탭에서도 읽히고 탭을 닫아도 남는다.
- 제출이 성공하면 그 키를 지운다.
- 이 값은 **근거가 아니다.** 서버는 제출 요청에 담겨 온 선택만 보고,
  `localStorage` 를 신뢰하거나 참조하지 않는다. 값이 없거나 깨져 있어도 응시는
  정상 진행된다.
- **R-21의 근거가 그대로 유지된다.** 제출 전 DB 쓰기 경로가 생기지 않으므로
  "`qz_responses` 에 update 정책이 없어서 제출한 답안을 고칠 수 없다"가 계속
  성립한다. 제출 후 수정 금지는 허점 점검(10점) 쪽이고 중간 저장은 규칙
  준수(0.35점) 쪽이므로, 더 비싼 쪽의 근거를 약하게 만들지 않는다.

### 16.2 이어 풀기에서 반드시 지킬 네 가지

| 지킬 것 | 지키는 방법 | 근거 |
|---|---|---|
| 재진입해도 **문항 순서와 선택지 순서가 처음 섞인 그대로** 유지된다. 매번 다시 섞지 않는다 | 섞기는 `qz_start_attempt` 가 응시를 만들 때 **한 번만** 하고 `qz_attempt_questions`(`display_order`, `choice_order`)에 저장한다. `qz_get_attempt` 는 저장된 순서를 읽기만 하고 섞지 않는다 | R-26, 4.2절 |
| **`started_at` 이 바뀌지 않는다** | `qz_start_attempt` 가 insert할 때만 쓴다. `qz_attempts` 에 update 정책이 없고 테이블 권한도 회수했으므로(5.2절) 갱신 경로가 없다. 재진입은 조회(`qz_get_attempt`)일 뿐이다 | R-20, R-22 |
| **제한 시간이 지난 뒤 재진입해도** `attempt-question` 과 선택지가 화면에 남아 있고, `submit-answers` 로 제출되어 `result` 에 「지각」이 뜬다 | `qz_get_attempt` 는 경과 시간을 보지 않고 늘 문항과 선택지를 돌려준다. 화면은 타이머가 0이어도 잠그지 않는다. `qz_submit_answers` 는 `submitted_at is null` 이면 접수하고, 300초를 넘겼으면 `score = 0` 과 함께 지각으로 기록한다. 종료 시각은 보지 않는다 | R-23, R-24, R-25, 공고 2.2절 5번(12/04 수정본) |
| 이미 시작한 응시를 **이어 푸는 단추에는 `start-attempt` 를 붙이지 않는다** | 대회 화면은 응시 유무를 보고 단추를 바꾼다. 응시가 없으면 「응시 시작」에 `start-attempt`, 있으면 「이어 풀기」에 **`resume-attempt`** 를 붙인다. `resume-attempt` 는 공고 2.6절 목록에 없는 이름이라 채점용 표지와 겹치지 않는다 | 공고 2.6.6항 |

채점 프로그램은 응시를 시작한 지 300초가 지나고 15초쯤 뒤에 이 화면에서 답을
고르고 제출한다(공고 2.2절 5번). 즉 **세 번째 줄이 채점에서 실제로 실행되는
경로**다. 시험 계획에서 이 시나리오를 그대로 재현한다.

## 17. 일반 보안 수칙 (N-08)

공고 3.1.1항의 허점 점검은 2장 규칙 **과** 일반 보안 수칙을 함께 보며 세부를
공개하지 않는다. 아래를 범위에 넣는다.

### 17.1 깃허브 복귀 주소 검증 (오픈 리다이렉트)

- `signInWithOAuth` 의 `redirectTo` 는 **코드에 있는 배포 주소**로 고정한다.
  요청에서 받은 값을 쓰지 않는다.
- `auth/callback` 이 로그인 뒤 보낼 경로는 **같은 출처의 상대 경로만** 허용한다.
  검사는 "`/` 로 시작하고 `//` 로 시작하지 않는다"로 하며, `https://…`,
  `//evil.com`, 역슬래시로 시작하는 값은 버리고 `/` 로 보낸다.
- Supabase 쪽 Redirect URL 허용 목록에도 배포 주소와 로컬 주소만 넣는다.

### 17.2 서버 액션·라우트 핸들러 입력 검증

클라이언트가 보낸 값은 모양부터 의심한다. 외부 의존성을 더하지 않고 직접
검사한다.

| 입력 | 검사 |
|---|---|
| `title` | 1~100자, 공백만이면 거부 |
| `body`, `criterion`, `evidence`, `evidence_source` | 각 1~2000자 |
| `choices` | 배열 길이 정확히 4, 각 1~200자 |
| `correct_choice` | 정수 1~4 |
| `source_text` | 0~20000자 |
| `question_ids` | 모두 그 응시의 문항이어야 하고 중복이 없어야 한다. **개수는 전체보다 적어도 받는다** — 안 고른 문항은 틀린 것으로 처리한다. 전체 일치를 요구하면 채점 프로그램이 일부만 고르고 제출할 때 거부되어 실패한다 |
| `display_choices` | `question_ids` 와 길이 같음, 각 정수 1~4 |
| 모든 id | UUID 형식 |

- `qz_submit_answers` 는 `question_ids` 가 그 응시의 문항과 일치하지 않으면
  예외를 던진다. 남의 문항 id를 섞어 보내 채점을 흔드는 길을 막는다.
- 길이 상한은 DB에도 CHECK 제약으로 둔다. 서버만 믿지 않는다.

### 17.3 `display_name` 제약

순위표에 그대로 나오는 값이다(R-39).

- 1~20자, 줄바꿈과 제어문자 금지, 앞뒤 공백 제거. CHECK 제약과 서버 검증
  양쪽에 둔다.
- 채점용 계정 5개는 공고 4.2절 1번 표의 표시 이름을 그대로 쓴다.

### 17.4 이탈 기록 남용 방어

> **구현과 맞춘 기록 (2026-12-11).** 이 절은 처음에 `/api/leave` 라우트
> 핸들러를 전제로 썼으나, **그 라우트는 만들지 않았다.** 이탈 기록은 서버 액션
> `recordLeave`(`app/contests/[id]/attempt/actions.ts`)이고, 라우트 핸들러는
> `app/auth/callback/route.ts` 하나뿐이다. 아래는 지금 구현 그대로다.

- 서버 액션이므로 Next 가 POST 의 `Origin` 을 같은 출처로 확인하고, 교차 출처
  요청은 액션이 실행되기 전에 거부된다. 별도의 `Sec-Fetch-Site` 검사는 두지
  않았다.
- 신원과 상태는 DB가 다시 본다 — `qz_record_leave` 가 `auth.uid()` 로 응시
  소유자인지, 아직 미제출인지 확인할 때만 올린다. 클라이언트는 횟수를 보내지
  않고 `attempt_id` 만 보낸다.
- `leave_count` 에 상한(9999)을 둔다. 이 값은 점수에 영향이 없으므로(R-27)
  남용해도 순위가 바뀌지 않는다.
- 한 번의 탭 전환이 `blur` 와 `visibilitychange` 를 둘 다 내므로, 클라이언트는
  「벗어나 있는 상태」를 들고 `focus`/`visible` 로 돌아오기 전까지 다시 세지
  않는다(`LeaveCounter.tsx`). 이는 화면 쪽 중복 제거일 뿐이고, 세는 주체는
  어디까지나 DB 함수다.

### 17.5 로그인 시도 제한 — 취소함 (2026-12-11)

> **이 절의 설계는 구현하지 않았고, 계획에서 뺐다.** 공고 12/04 판 전문을
> 「시도」·「연속」·「차단」·「레이트」·「잠금」으로 검색해 **로그인 시도 제한을
> 요구하는 구절이 없음**을 확인했다(유일한 「잠금」은 12쪽의 lock 파일 이야기).
> CLAUDE.md 0절이 「공고에 없는 기능을 임의로 더하지 않는다」고 하므로 뺐다.
> 되돌린 커밋은 `f857674` 이고, 근거는 `docs/PLAN.md` 의 「과제 13」 항목에 있다.
>
> `db/schema.sql` 의 `qz_login_failures` 표는 **남아 있으나 앱이 쓰지 않는다**
> (`app/`·`lib/` 에서 참조 0). 지우려면 DROP 이 필요해 남겼다 —
> `docs/TODO.md` 에 적어 두었다.

### 17.6 그 밖에

- 비밀값은 N-01·N-02대로 서버 환경변수에만 둔다. (처음 설계의
  `lib/supabase/admin.ts` 는 **만들지 않았다**. `lib/supabase/` 에는
  `client.ts`·`server.ts` 뿐이고, secret 키를 쓰는 코드는 런타임에 없다.
  AI 호출은 `lib/ai.ts` 가 `import 'server-only'` 로 서버에 묶여 있다.)
- 오류 응답에 DB 메시지 원문이나 스택을 담지 않는다. 서버 로그에만 남긴다.
- `result` 의 「막힘: …」 설명은 규칙 위반 사실만 적고 내부 구조를 설명하지 않는다.

### 17.7 이 범위를 고른 뒤 늘어난 작업

작업 항목이 5개(17.1~17.5) 늘고 시험 항목도 같은 수만큼 늘어난다. 일정은
`docs/PLAN.md` 에서 잡는다. 범위를 넓히기로 한 것은 허점 점검 10점이 세부를
공개하지 않기 때문이다.
