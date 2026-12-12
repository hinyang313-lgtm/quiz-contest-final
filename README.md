# 공정한 온라인 퀴즈 대회 웹앱

2026학년도 기말과제. 출제자가 퀴즈 대회를 열고, 응시자가 제한 시간 300초 안에
4지선다 문항을 풀고, 앱이 순위표를 보여준다.

기준 문서: [`docs/기말과제공고_261204.pdf`](docs/기말과제공고_261204.pdf)

제출자: **1957 양해인** (화면 아래 `submitter` 표지)

---

## 앱 주소

| 항목 | 값 |
|---|---|
| 배포 주소 (Vercel) | https://quiz-contest-final-ashen.vercel.app |
| Supabase 프로젝트 주소 | https://tngzsuznnrhicgbsdpya.supabase.co |

> publishable 키(옛 anon 키)는 브라우저에 공개되어도 되는 값이며 e-class 제출칸
> 3번 줄에 주소와 함께 한 줄로 적는다. secret 키와 오픈라우터 키는 적지 않는다
> (공고 2.7.1항).

## 쓰는 법

### 출제자

1. 첫 화면에서 이메일·비밀번호 또는 깃허브로 로그인하고, 처음이면 **역할 선택
   화면에서 「출제자」**를 고른다. 역할은 한 번 고르면 바꿀 수 없다.
2. 「대회 개최」로 대회 이름과 시작·종료 시각을 넣는다(길이 6분~24시간). 대회
   화면에서 자료를 붙여넣고 저장한 뒤, 문항 양식에 본문·선택지 4개·정답·판단
   기준·근거 문장·근거의 출처를 채워 저장한다. 저장하면 **초안**이 된다.
3. 초안 카드의 「승인」을 눌러 승인한다. 승인 조건 4가지를 채우지 못하면 막힌다.
   「응시 목록」에서 응시자별 화면 이탈 횟수를 본다. **시작 시각이 지나면 문항과
   시각을 고칠 수 없다.**

### 응시자

1. 로그인하고 처음이면 역할 선택 화면에서 **「응시자」**를 고른다.
2. 첫 화면의 대회 목록에서 진행 중인 대회로 들어가 「응시 시작」을 누른다. 문항과
   선택지는 응시자마다 순서가 다르게 섞여 나오고, 전체가 한 화면에 보인다.
   **제한 시간은 300초**이며 한 대회에 한 번만 응시할 수 있다.
3. 「답안 제출」을 누르면 점수가 바로 나온다. 문항별 정답은 **정답 공개 시각
   (종료 시각 + 300초)** 이 지난 뒤에 「내 답안」에서 볼 수 있다. 새로고침하거나
   다시 들어오면 같은 응시를 이어 푼다.

### 외부인 (로그인하지 않은 사람)

1. 첫 화면에서 시작 전·진행 중·끝난 대회 목록을 모두 볼 수 있다.
2. 대회 링크로 대회 화면에 들어가 시작·종료 시각과 승인 문항 수를 본다.
3. 「순위표」로 순위·이름·점수·풀이 시간을 본다. 이메일은 보이지 않는다.

## 선택한 접근 제한 방식

**강의 7장 방식과 강의 8장 방식을 함께 쓴다.** (공고 2.7.1항)

- **강의 8장 방식 (Supabase 로그인 + RLS)** 이 1차 방어선이다. "누가 어느 행을
  읽고 쓰나"를 DB가 막는다. 역할·점수·답안의 `update`/`delete` 는 **정책을 두지
  않고**, 거기에 테이블 권한까지 회수해 요청이 `42501` 로 거부되게 했다.
- **강의 7장 방식 (서버가 선별해 전송)** 이 2차 방어선이다. 시각이 걸린 판정과
  계산(정답 공개 시각, 제한 시간, 지각 판정, 점수)은 서버에서 다시 한다.
- **고른 이유**: 공고 2.4절은 금지한 요청을 "서버나 DB가" 막으라고 한다. 한쪽을
  빠뜨려도 다른 쪽이 잡는 구조가 그 요구에 맞다. 설치된 Next 16 문서도 "보안
  검사 대부분은 데이터 소스에 최대한 가깝게 두어야 하고, proxy를 유일한 방어선으로
  쓰지 말라"고 한다.
- RLS는 **행 단위**이고 열 단위가 아니다. 그래서 정답과 이메일은 가리지 않고,
  **그 열이 없는 읽기 경로만** 제공한다. `qz_questions` 는 그 대회 출제자만 직접
  조회할 수 있고, 응시자용 문항은 반환 타입에 `correct_choice` 가 없는 함수가
  돌려주며, 순위표 뷰에는 이메일 열이 없다.

자세한 내용은 [`docs/DESIGN.md`](docs/DESIGN.md) 1절과 5절.

## DB 구조 — 공고 2.7.3항에서 바꾼 것

공고 2.7.3항 목록의 **테이블 5개와 열 이름은 그대로 썼다.**
`qz_profiles.role` 은 옮기지 않았다. 아래가 더한 것이다. (공고 2.7.2항·4.2절 2번)

### 더한 테이블 3개

| 테이블 | 열 | 왜 |
|---|---|---|
| `qz_sources` | `contest_id`, `source_text`, `updated_at` | 공고 2.5절 4번의 "대회의 자료". `qz_contests` 는 외부인도 조회해야 하므로 자료를 거기 두면 근거 문장의 원문이 응시자에게 노출된다 |
| `qz_attempt_questions` | `attempt_id`, `question_id`, `display_order`, `choice_order` | 응시자별로 섞은 문항·선택지 순서를 저장한다. 재진입 때 같은 순서를 보여주고, 응시자가 고른 화면상 위치를 **섞기 전 번호**로 되돌리는 데 쓴다 |
| `qz_login_failures` | `email`, `failed_at` | **앱이 쓰지 않는다.** 로그인 시도 제한을 설계했다가 공고에 그 요구가 없어 뺐다(`docs/DESIGN.md` 17.5절). 표만 남아 있고 `anon`·`authenticated` 권한과 정책이 없다 |

### 더한 열

| 테이블 | 더한 열 |
|---|---|
| `qz_profiles` | `created_at` |
| `qz_contests` | `created_at` |
| `qz_questions` | `criterion`, `evidence`, `evidence_source`, `created_at` |
| `qz_attempts` | `leave_count` |

`criterion`·`evidence`·`evidence_source` 는 공고 2.5절 4번이 DB에 저장하라고 한
판단 기준·근거 문장·근거의 출처다. `leave_count` 는 공고 2.2절 8번의 화면 이탈
횟수다.

### 더한 뷰와 함수

- 뷰: `qz_leaderboard`(순위표 — 이메일 열 없음), `qz_contest_public`(대회 목록)
- 함수 12개:
  - 응시 — `qz_start_attempt`, `qz_get_attempt`, `qz_submit_answers`,
    `qz_record_leave`, `qz_my_answers`, `qz_time_limit`
  - 출제 — `qz_approve_question`, `qz_unapprove_question`,
    `qz_contest_attempts`
  - 거듦 — `qz_shuffle4`(선택지 순서 섞기)
  - 트리거 함수 — `qz_contest_time_guard`, `qz_question_start_guard`
    (시작 시각이 지난 뒤의 변경을 막는다)

전체 정의는 [`db/schema.sql`](db/schema.sql) 에 있다.

## 문서

공고 3.3절 2번의 **기본 경로를 그대로** 썼다.

| 문서 | 경로 |
|---|---|
| PRD | [`docs/PRD.md`](docs/PRD.md) |
| 설계 | [`docs/DESIGN.md`](docs/DESIGN.md) |
| 구현 계획 | [`docs/PLAN.md`](docs/PLAN.md) |
| 시험 계획 | [`docs/TEST-PLAN.md`](docs/TEST-PLAN.md) |
| 클로드 지시 | [`CLAUDE.md`](CLAUDE.md) |
| 커스텀 명령어 | `.claude/commands/` (`testid-check`, `exploit-check`, `evidence`) |
| 서브에이전트 | `.claude/agents/rule-reviewer.md` |
| 스킬 | `.claude/skills/spec-lookup/SKILL.md` |
| DB 정의 | [`db/schema.sql`](db/schema.sql) |
| 보고서 | `report/` (작성 예정) |

## 로컬 실행

```bash
npm install
cp .env.local.example .env.local   # 값을 채운다
npm run dev                        # http://localhost:3000
npm test                           # Vitest (순수 함수)
```

### 환경변수

[`.env.local.example`](.env.local.example) 에 변수 이름만 있다. 값은
`.env.local` 에 넣고 커밋하지 않는다.

| 변수 | 공개 여부 |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | 브라우저에 공개 |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | 브라우저에 공개 (옛 anon 키) |
| `NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA` | 브라우저에 공개 (Vercel이 자동 주입) |
| `SUPABASE_SECRET_KEY` | **서버 전용** (옛 service_role 키) |
| `OPENROUTER_API_KEY` | **서버 전용** |
| `OPENROUTER_MODEL` | 서버 전용 |

`SUPABASE_SECRET_KEY` 와 `OPENROUTER_API_KEY` 에는 `NEXT_PUBLIC_` 을 **붙이지
않는다.** 브라우저로 내려가면 안 되는 값이다(공고 2.7.1항).

**오픈라우터 키가 없어도 앱은 멈추지 않는다.** AI 초안 단추는 `result` 에
「실패」를 보여주고 문항을 손으로 넣는 칸을 안내한다(공고 2.5절 2번).

## DB 준비

1. Supabase 프로젝트를 만든다.
2. [`db/schema.sql`](db/schema.sql) 전체를 SQL 편집기에 붙여 한 번에 실행한다.
   여러 번 실행해도 안전하다.
3. 채점용 계정 5개를 Supabase Auth에 만든다(가입 확인 메일 없이 바로 로그인되게).
   이메일과 표시 이름은 공고 4.2절 1번 표를 따르고, 비밀번호는 e-class 쪽지 값을
   쓴다. **비밀번호는 이 저장소에 적지 않는다.**
4. `schema.sql` 맨 끝의 확인 조회가 **5행**을 보이는지 확인한다. 이 SQL이
   `auth.users` 에서 이메일로 id를 찾아 `qz_profiles` 행을 만든다.

## 현재 상태

문서와 DB 정의까지 작성했고 **앱 코드는 아직 없다.** 구현은
[`docs/PLAN.md`](docs/PLAN.md) 의 과제 1~14 순서로 진행한다.
