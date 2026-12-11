# `db/schema.sql` 과 라이브 DB 대조 (Supabase MCP)

공고 2.7.2항은 마감판 DB 정의를 `db/schema.sql` 로 저장소에 넣으라고 한다.
저장소의 정의와 채점이 실제로 보는 DB가 어긋나면 그 파일이 거짓이 되므로,
Supabase MCP 로 라이브 DB의 메타데이터를 읽어 하나씩 맞춰 보았다.

프로젝트: `tngzsuznnrhicgbsdpya` · 대조 시점: 2026-12-11 · 코드 커밋 `3d4d12e`

## 결론

**어긋난 곳이 없다.** 아래 7가지를 모두 대조했고 전부 일치했다.

| 대조한 것 | 개수 | 결과 |
|---|---|---|
| 테이블 | 8 | 일치 |
| 열 (이름·자료형·not null·기본값) | 38 | 일치 |
| 기본키 | 7 | 일치 |
| 외래키 | 10 | 일치 |
| UNIQUE·CHECK 제약 | 1 + 12 | 일치 |
| 색인 | 11 (기본키 색인 7 포함) | 일치 |
| 뷰 | 2 | 일치 |
| RLS 정책 | 16 | 이름 전부 일치 |
| 함수 | 12 | 이름·인자·security definer·휘발성 일치 |
| 트리거 | 3 | 일치 |
| 테이블·뷰 권한 (anon·authenticated) | — | 일치 |

## 1. 테이블과 열

라이브에서 읽은 `qz_` 테이블은 8개이고, `docs/evidence/db-schema-summary.md`
1절의 표와 열 이름·자료형·`not null`·기본값이 모두 같았다. 보기:

```
qz_attempts  1 id            uuid                      not_null=true  기본값=gen_random_uuid()
qz_attempts  2 contest_id    uuid                      not_null=true  기본값=null
qz_attempts  3 player_id     uuid                      not_null=true  기본값=null
qz_attempts  4 started_at    timestamp with time zone  not_null=true  기본값=now()
qz_attempts  5 submitted_at  timestamp with time zone  not_null=false 기본값=null
qz_attempts  6 score         integer                   not_null=false 기본값=null
qz_attempts  7 leave_count   integer                   not_null=true  기본값=0
```

`qz_questions` 의 `choices` 는 라이브에서도 `text[]`, `qz_attempt_questions` 의
`choice_order` 는 `integer[]` 였다.

## 2. 기본키·외래키·제약

라이브의 외래키 10개가 `schema.sql` 의 `references` 10곳과 같고 모두
`ON DELETE CASCADE` 다.

```
qz_attempt_questions_pkey        PRIMARY KEY (attempt_id, question_id)
qz_attempt_questions_attempt_id_fkey   FOREIGN KEY (attempt_id)  REFERENCES qz_attempts(id)  ON DELETE CASCADE
qz_attempt_questions_question_id_fkey  FOREIGN KEY (question_id) REFERENCES qz_questions(id) ON DELETE CASCADE
qz_attempts_once                 UNIQUE (contest_id, player_id)
qz_profiles_user_id_fkey         FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
qz_responses_pkey                PRIMARY KEY (attempt_id, question_id)
qz_sources_pkey                  PRIMARY KEY (contest_id)
...
```

`qz_login_failures` 는 라이브에도 제약이 **0개**다 (기본키·외래키 없음).
요약 문서 1.8절에 적은 그대로다.

CHECK 제약 12개도 모두 있었다. 보기:

```
qz_contests_duration_chk  CHECK (((ends_at - starts_at) >= '00:06:00'::interval)
                             AND ((ends_at - starts_at) <= '24:00:00'::interval))
qz_aq_choice_order_chk    CHECK ((array_length(choice_order,1) = 4)
                             AND (choice_order <@ ARRAY[1,2,3,4])
                             AND (ARRAY[1,2,3,4] <@ choice_order))
```

## 3. 뷰 2개

라이브의 `pg_get_viewdef` 가 `schema.sql` 과 같은 뜻이었다.

```
qz_leaderboard      열: contest_id, rank, name, score, elapsed
  FROM qz_attempts a JOIN qz_profiles p ON p.user_id = a.player_id
  WHERE a.submitted_at IS NOT NULL
    AND (a.submitted_at - a.started_at) <= qz_time_limit()

qz_contest_public   열: id, title, starts_at, ends_at, reveal_at, approved_count
  reveal_at      = ends_at + qz_time_limit()
  approved_count = (SELECT count(*) FROM qz_questions q
                     WHERE q.contest_id = c.id AND q.approved)
  FROM qz_contests c            -- 거르는 조건 없음
```

이메일 열은 어느 뷰에도 없다.

## 4. 앞서 마이그레이션으로 바꾼 곳 — 되돌아가 있지 않다

선택지 섞기 결함을 고칠 때는 `schema.sql` 을 고치는 것과 별도로 라이브 DB에
마이그레이션(`qz_shuffle4_per_question`)을 적용했다. 두 쪽이 어긋나기 쉬운
지점이라 따로 확인했다.

```
{ "라이브가_qz_shuffle4_씀": true,
  "라이브에_인라인_섞기_남음": false }
```

라이브의 `qz_start_attempt` 가 `qz_shuffle4()` 를 쓰고, 결함이 있던 인라인
`generate_series(1, 4)` 식은 남아 있지 않다. `schema.sql` 쪽도 같다
(465줄의 함수 안에서 `qz_shuffle4()` 호출).

## 5. RLS 정책 16개 — 이름이 전부 같다

```
qz_aq_select_own                    qz_questions_delete_draft
qz_attempts_select_own_or_setter    qz_questions_insert_setter
qz_contests_delete_before_start     qz_questions_select_setter
qz_contests_insert_setter           qz_questions_update_draft
qz_contests_select_all              qz_responses_select_own
qz_contests_update_before_start     qz_sources_insert_setter
qz_profiles_insert_own              qz_sources_select_setter
qz_profiles_select_own              qz_sources_update_setter
```

테이블별 개수도 같다: `qz_contests` 4, `qz_questions` 4, `qz_sources` 3,
`qz_profiles` 2, `qz_attempts` 1, `qz_attempt_questions` 1, `qz_responses` 1,
`qz_login_failures` 0. 8개 테이블 모두 RLS 가 켜져 있다.

`qz_login_failures` 의 정책 0개는 의도한 것이다 — 정책이 없으면 RLS 가 모두
막고, 권한도 회수해 `service_role` 만 다룬다.

## 6. 함수 12개와 트리거 3개

라이브 함수 12개가 `schema.sql` 의 12개와 이름·인자가 같다. 쓰기 경로 함수는
모두 `security definer` 이고, `qz_shuffle4` 는 `volatile`,
`qz_time_limit` 은 `immutable` 이다 (각각 행마다 섞이게 하려고, 그리고 상수라서).

트리거 3개도 같다.

```
qz_contests_time_guard    BEFORE INSERT OR DELETE OR UPDATE ON qz_contests  → qz_contest_time_guard()
qz_questions_start_guard  BEFORE INSERT OR DELETE OR UPDATE ON qz_questions → qz_question_start_guard()
qz_sources_start_guard    BEFORE INSERT OR DELETE OR UPDATE ON qz_sources   → qz_question_start_guard()
```

## 7. 테이블·뷰 권한 (공고 3.3절 4번의 「테이블 권한」)

`schema.sql` 4절의 `revoke` 가 라이브에 그대로 반영돼 있다.

| 대상 | anon | authenticated | `schema.sql` 의 의도 |
|---|---|---|---|
| `qz_profiles` | INSERT, SELECT | INSERT, SELECT | `revoke update, delete` — 역할을 바꿀 길이 없다 |
| `qz_contests` | SELECT | DELETE, INSERT, SELECT, UPDATE | 외부인은 읽기만. 쓰기는 RLS 가 자기 대회·시작 전으로 좁힘 |
| `qz_questions` | (권한 없음) | DELETE, INSERT, SELECT, UPDATE | `revoke all from anon` |
| `qz_sources` | (권한 없음) | DELETE, INSERT, SELECT, UPDATE | `revoke all from anon` |
| `qz_attempts` | SELECT | SELECT | `revoke insert, update, delete` — 쓰기는 함수만 |
| `qz_attempt_questions` | SELECT | SELECT | 같음 |
| `qz_responses` | SELECT | SELECT | 같음 — 제출한 답안을 고칠 길이 없다 |
| `qz_login_failures` | (권한 없음) | (권한 없음) | `revoke all` — service_role 만 |
| `qz_leaderboard` (뷰) | SELECT | SELECT | 쓰기 회수됨 |
| `qz_contest_public` (뷰) | SELECT | SELECT | 쓰기 회수됨 |

뷰 2개에 쓰기 권한이 남아 있지 않은 것이 특히 중요하다. 뷰는 소유자 권한으로
돌아 기반 테이블의 RLS 를 지나가므로, 쓰기가 남으면 로그인하지 않은 사람이
뷰를 통해 `qz_contests` 를 고칠 수 있다.

## 이 대조가 보지 않은 것

- 행 데이터(대회·응시·답안). 구조만 보았다.
- 함수 **본문**의 전체 일치. 이름·인자·`security definer`·휘발성과,
  `qz_start_attempt` 의 섞기 식만 확인했다. 나머지 함수 본문을 한 줄씩
  맞춰 보지는 않았다.
