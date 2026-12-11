# DB 구조 요약 — `db/schema.sql` 원문에서 읽은 것

이 문서는 `db/schema.sql` 의 `create table` / `create view` 원문만 보고 적었다.
라이브 DB를 조회해 적은 것이 아니다. 줄 번호는 그 파일의 것이다.

- 테이블 8개 (`qz_` 로 시작, 공고 2.7.3항)
- 뷰 2개
- 「⊕」는 `schema.sql` 이 공고에 없는 것을 더했다고 표시해 둔 것이다 (2절 머리말:
  「⊕ 표시는 더한 것이며 README.md에 명시한다 (공고 2.7.2항)」)

---

## 1. 테이블 8개 — 열 이름·자료형·기본키·외래키

### 1.1 `qz_profiles` (41–55줄)

| 열 | 자료형 | 비고 |
|---|---|---|
| `user_id` | `uuid` | **기본키**, 외래키 → `auth.users (id)` `on delete cascade` |
| `display_name` | `text` | `not null` |
| `role` | `text` | `not null` |
| `created_at` | `timestamptz` | `not null default now()` ⊕ |

제약: `qz_profiles_role_chk` (`role in ('setter','player')`),
`qz_profiles_display_name_chk` (길이 1~20, 앞뒤 공백 없음, `\n\r\t` 없음)

### 1.2 `qz_contests` (58–75줄)

| 열 | 자료형 | 비고 |
|---|---|---|
| `id` | `uuid` | **기본키**, `default gen_random_uuid()` |
| `setter_id` | `uuid` | `not null`, 외래키 → `qz_profiles (user_id)` `on delete cascade` |
| `title` | `text` | `not null` |
| `starts_at` | `timestamptz` | `not null` |
| `ends_at` | `timestamptz` | `not null` |
| `created_at` | `timestamptz` | `not null default now()` ⊕ |

제약: `qz_contests_title_chk` (다듬은 길이 1~100),
`qz_contests_duration_chk` (`ends_at - starts_at` 가 6분 이상 24시간 이하)

원문 주석: 시작 시각을 과거로 막는 제약은 **두지 않는다**. 공고 2.2절 3번은
「지금 이후의 어느 때로든 정할 수 있어야 함」이라는 능력 요건이기 때문이다.

### 1.3 `qz_sources` ⊕ (80–85줄)

| 열 | 자료형 | 비고 |
|---|---|---|
| `contest_id` | `uuid` | **기본키**, 외래키 → `qz_contests (id)` `on delete cascade` |
| `source_text` | `text` | `not null default ''` |
| `updated_at` | `timestamptz` | `not null default now()` |

제약: `qz_sources_len_chk` (`source_text` 20000자 이하)

### 1.4 `qz_questions` (88–111줄)

| 열 | 자료형 | 비고 |
|---|---|---|
| `id` | `uuid` | **기본키**, `default gen_random_uuid()` |
| `contest_id` | `uuid` | `not null`, 외래키 → `qz_contests (id)` `on delete cascade` |
| `body` | `text` | `not null` |
| `choices` | `text[]` | `not null` |
| `correct_choice` | `int` | `not null` |
| `approved` | `boolean` | `not null default false` |
| `criterion` | `text` | ⊕ `question-criterion` |
| `evidence` | `text` | ⊕ `question-evidence` |
| `evidence_source` | `text` | ⊕ `question-evidence-source` |
| `created_at` | `timestamptz` | `not null default now()` ⊕ |

제약: `qz_questions_body_chk` (1~2000), `qz_questions_choices_chk`
(`array_length(choices,1) = 4`), `qz_questions_correct_chk`
(`correct_choice between 1 and 4`), `qz_questions_text_len_chk` (세 ⊕ 열 각 2000 이하)

색인: `qz_questions_contest_idx` on `(contest_id)`

### 1.5 `qz_attempts` (116–128줄)

| 열 | 자료형 | 비고 |
|---|---|---|
| `id` | `uuid` | **기본키**, `default gen_random_uuid()` |
| `contest_id` | `uuid` | `not null`, 외래키 → `qz_contests (id)` `on delete cascade` |
| `player_id` | `uuid` | `not null`, 외래키 → `qz_profiles (user_id)` `on delete cascade` |
| `started_at` | `timestamptz` | `not null default now()` |
| `submitted_at` | `timestamptz` | 널 허용 |
| `score` | `int` | 널 허용 |
| `leave_count` | `int` | `not null default 0` ⊕ |

제약: `qz_attempts_once` **unique (contest_id, player_id)** — 한 대회에 한 번만
응시 (공고 2.2절 4번), `qz_attempts_leave_chk` (0~9999),
`qz_attempts_score_chk` (`score is null or score >= 0`)

색인: `qz_attempts_contest_idx` on `(contest_id)`

### 1.6 `qz_attempt_questions` ⊕ (139–149줄)

| 열 | 자료형 | 비고 |
|---|---|---|
| `attempt_id` | `uuid` | `not null`, 외래키 → `qz_attempts (id)` `on delete cascade` |
| `question_id` | `uuid` | `not null`, 외래키 → `qz_questions (id)` `on delete cascade` |
| `display_order` | `int` | `not null` |
| `choice_order` | `int[]` | `not null` |

**기본키**: `(attempt_id, question_id)` 복합키

제약: `qz_aq_choice_order_chk` — 길이 4이고 `{1,2,3,4}` 와 서로 포함
(= 1~4의 순열)

원문 주석: `choice_order[k]` 는 「화면 k번째 자리에 보여줄 **원래** 선택지 번호」다.
저장하는 이유 2가지 — ① 재진입해도 처음 섞인 순서가 그대로여야 함
② `correct_choice` 와 `choice` 가 섞기 전 번호이므로 되돌릴 표가 필요함.

### 1.7 `qz_responses` (152–160줄)

| 열 | 자료형 | 비고 |
|---|---|---|
| `attempt_id` | `uuid` | `not null`, 외래키 → `qz_attempts (id)` `on delete cascade` |
| `question_id` | `uuid` | `not null`, 외래키 → `qz_questions (id)` `on delete cascade` |
| `choice` | `int` | `not null` |

**기본키**: `(attempt_id, question_id)` 복합키 — 한 문항에 한 답,
제출한 답안은 고칠 수 없음 (공고 2.2절 4번)

제약: `qz_responses_choice_chk` (`choice between 1 and 4`)

### 1.8 `qz_login_failures` ⊕ (165–168줄)

| 열 | 자료형 | 비고 |
|---|---|---|
| `email` | `text` | `not null` |
| `failed_at` | `timestamptz` | `not null default now()` |

**기본키 없음. 외래키 없음.**

색인: `qz_login_failures_idx` on `(lower(email), failed_at desc)`

> 이 표는 만들어 두었으나 앱이 쓰지 않는다. 공고에 로그인 시도 제한 요구가
> 없어서 그 기능을 취소했기 때문이다 (`docs/TODO.md` §17, 커밋 `f857674`).

---

## 2. 공고 2.7.3항이 요구하는 것과 더한 것

### 2.1 공고가 요구한 테이블 5개 · 열 23개 — 모두 있고 이름이 그대로다

| 테이블 | 공고가 요구한 열 | 개수 |
|---|---|---|
| `qz_profiles` | `user_id`, `display_name`, `role` | 3 |
| `qz_contests` | `id`, `setter_id`, `title`, `starts_at`, `ends_at` | 5 |
| `qz_questions` | `id`, `contest_id`, `body`, `choices`, `correct_choice`, `approved` | 6 |
| `qz_attempts` | `id`, `contest_id`, `player_id`, `started_at`, `submitted_at`, `score` | 6 |
| `qz_responses` | `attempt_id`, `question_id`, `choice` | 3 |
| | **합계** | **23** |

`choices` 는 `text[]` 로 선택지 4개의 배열이고, `correct_choice` 와 `choice` 는
1~4로 제한된다 (`check` 제약). `role` 은 `qz_profiles` 에 그대로 두었다.

### 2.2 더한 테이블 3개

| 테이블 | 왜 더했나 (원문 주석) |
|---|---|
| `qz_sources` | 공고 2.5절 4번의 「대회의 자료」. `qz_contests` 는 외부인도 조회해야 하므로 자료를 거기 두면 근거 문장이 응시자에게 노출된다 |
| `qz_attempt_questions` | 응시자마다 섞은 순서를 저장. 재진입 시 같은 순서, 그리고 화면 위치를 섞기 전 번호로 되돌리기 위함 |
| `qz_login_failures` | 설계 17.5절. 실패만 기록. **지금은 쓰지 않는다** |

### 2.3 더한 열 7개 (공고 5개 테이블 안)

| 테이블 | 더한 열 | 자료형 |
|---|---|---|
| `qz_profiles` | `created_at` | `timestamptz` |
| `qz_contests` | `created_at` | `timestamptz` |
| `qz_questions` | `criterion`, `evidence`, `evidence_source`, `created_at` | `text`×3, `timestamptz` |
| `qz_attempts` | `leave_count` | `int` |

`qz_responses` 에는 더한 열이 없다.

---

## 3. 테이블 사이 관계

```
auth.users
    │ 1
    │        user_id (PK, FK, cascade)
    ▼ 1
qz_profiles ──────────────┐
    │ 1                   │ 1
    │ setter_id           │ player_id
    ▼ N                   │
qz_contests               │
    │ 1                   │
    ├──────────────┐      │
    │ contest_id   │ contest_id (PK+FK)
    ▼ N            ▼ 1    │
qz_questions   qz_sources │
    │ 1                   │
    │                     │
    │              qz_attempts ◄───────────┘ N
    │                  │ 1
    │                  ├──────────────┬──────────────┐
    │                  │ attempt_id   │ attempt_id   │
    │   question_id    ▼ N            ▼ N            │
    ├─────────► qz_attempt_questions  qz_responses   │
    │                  ▲                   ▲         │
    └──────────────────┴───────────────────┘         │
                  question_id                        │
```

말로 적으면:

| 부모 | 자식 | 열 | 관계 | 삭제 시 |
|---|---|---|---|---|
| `auth.users` | `qz_profiles` | `user_id` | 1 : 1 (같은 열이 PK) | cascade |
| `qz_profiles` | `qz_contests` | `setter_id` | 1 : N | cascade |
| `qz_profiles` | `qz_attempts` | `player_id` | 1 : N | cascade |
| `qz_contests` | `qz_sources` | `contest_id` | 1 : 0‥1 (FK가 곧 PK) | cascade |
| `qz_contests` | `qz_questions` | `contest_id` | 1 : N | cascade |
| `qz_contests` | `qz_attempts` | `contest_id` | 1 : N | cascade |
| `qz_attempts` | `qz_attempt_questions` | `attempt_id` | 1 : N | cascade |
| `qz_questions` | `qz_attempt_questions` | `question_id` | 1 : N | cascade |
| `qz_attempts` | `qz_responses` | `attempt_id` | 1 : N | cascade |
| `qz_questions` | `qz_responses` | `question_id` | 1 : N | cascade |

- `qz_attempt_questions` 와 `qz_responses` 는 둘 다 `(attempt_id, question_id)`
  복합 기본키를 갖는 **이어주는 표**다.
- `qz_attempts` 의 `unique (contest_id, player_id)` 가 한 사람이 한 대회에
  응시를 2개 만들지 못하게 한다.
- `qz_login_failures` 는 어떤 표와도 외래키로 이어지지 않는다.

---

## 4. 뷰 2개

원문 6절 머리말: 「소유자 권한으로 돌아 RLS를 지나가므로, 노출 열을 여기서
고정하는 것이 안전의 전제다. **이메일 열은 어느 뷰에도 없다.**」

### 4.1 `qz_leaderboard` (399–413줄) — 순위표

**어디서 뽑나**: `qz_attempts a` 에 `qz_profiles p` 를 `p.user_id = a.player_id`
로 join. 그 둘뿐이다.

**무엇을 뽑나**

| 뷰의 열 | 식 |
|---|---|
| `contest_id` | `a.contest_id` |
| `rank` | `rank() over (partition by a.contest_id order by a.score desc, 걸린초 asc)` |
| `name` | `p.display_name` |
| `score` | `a.score` |
| `elapsed` | `floor(extract(epoch from (a.submitted_at - a.started_at)))::int` |

**무엇을 거르나**

```sql
where a.submitted_at is not null
  and a.submitted_at - a.started_at <= qz_time_limit()
```

제출하지 않은 응시와, 제한 시간(`qz_time_limit()` = 300초)을 넘겨 제출한 지각
응시를 뺀다.

**권한**: `grant select to anon, authenticated` 뒤
`revoke insert, update, delete, truncate, references, trigger`.
원문 주석: Supabase 의 public 스키마 기본 권한이 새 뷰에 쓰기까지 자동으로
주기 때문에 `grant select` 만으로는 쓰기 권한이 남는다.

### 4.2 `qz_contest_public` (429–438줄) — 대회 목록

**어디서 뽑나**: `qz_contests c` 하나. 그리고 `approved_count` 를 위해
`qz_questions` 를 세는 스칼라 서브쿼리.

**무엇을 뽑나**

| 뷰의 열 | 식 |
|---|---|
| `id` | `c.id` |
| `title` | `c.title` |
| `starts_at` | `c.starts_at` |
| `ends_at` | `c.ends_at` |
| `reveal_at` | `c.ends_at + qz_time_limit()` (정답 공개 시각) |
| `approved_count` | `(select count(*) from qz_questions q where q.contest_id = c.id and q.approved)` |

거르는 조건이 없다. 시작 전·진행 중·끝난 대회가 모두 나온다.

**정답은 이 뷰에 없다.** 승인 문항 수를 세려고 `qz_questions` 를 직접 열지
않아도 되게 하는 것이 목적이다.

**권한**: `grant select to anon, authenticated` 뒤 쓰기 권한 회수.
원문 주석: `id`/`title`/`starts_at`/`ends_at` 이 자동 갱신 가능한 열이어서,
쓰기 권한이 남으면 로그인하지 않은 사람이 이 뷰를 통해 `qz_contests` 의 제목과
시각을 고치거나 대회를 지울 수 있다 (RLS 우회).

---

## 참고: 이 문서가 다루지 않은 것

`schema.sql` 에는 RLS 정책(5절), 함수(7절), 함수 실행 권한(8절), 트리거,
채점용 계정 프로필(10절)도 들어 있다. 이 문서는 요청대로 **테이블·열·키·관계·뷰**
만 적었다.
