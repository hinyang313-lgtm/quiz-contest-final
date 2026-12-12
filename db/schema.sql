-- ============================================================================
--  공정한 온라인 퀴즈 대회 웹앱 — DB 정의 (테이블 · 제약 · 정책)
--
--  기준  : docs/기말과제공고_261204.pdf  (공고 2.7.2항 · 2.7.3항)
--  설계  : docs/DESIGN.md                (4절 데이터 모델, 5절 RLS, 6절 함수)
--  요구  : docs/PRD.md                   (R- / N- 번호)
--
--  Supabase SQL 편집기에 전체를 붙여 넣고 한 번에 실행한다.
--  여러 번 실행해도 안전하다 (if not exists / drop … if exists / or replace).
--  맨 끝(10절)에서 채점용 계정 5개의 qz_profiles 행을 만든다.
--
--  핵심 설계: RLS는 행 단위이고 열 단위가 아니다. 그래서 정답(correct_choice)과
--  이메일은 "조회한 뒤 가리기"가 아니라, 그 열이 아예 없는 읽기 경로만 제공한다.
--    - qz_questions 는 그 대회 출제자만 직접 조회할 수 있다 (5절)
--    - 응시자용 문항은 qz_get_attempt() 가 돌려주며 반환 타입에 정답이 없다 (7절)
--    - 순위표는 qz_leaderboard 뷰로 주며 이메일 열이 없다 (8절)
-- ============================================================================

begin;

-- ============================================================================
-- 1. 공통 상수
-- ============================================================================

-- 응시 제한 시간. 모든 응시자에게 공통 300초 (공고 2.2절 5번, R-22).
-- 함수와 뷰가 이 한 곳을 참조해 값이 어긋나지 않게 한다.
create or replace function qz_time_limit()
returns interval
language sql
immutable
as $$ select interval '300 seconds' $$;


-- ============================================================================
-- 2. 테이블
--    공고 2.7.3항의 테이블 5개와 열 이름은 그대로 쓴다.
--    ⊕ 표시는 더한 것이며 README.md에 명시한다 (공고 2.7.2항).
-- ============================================================================

-- 2.1 프로필 ------------------------------------------------------------------
create table if not exists qz_profiles (
  user_id       uuid        primary key references auth.users (id) on delete cascade,
  display_name  text        not null,
  role          text        not null,
  created_at    timestamptz not null default now(),             -- ⊕
  constraint qz_profiles_role_chk
    check (role in ('setter', 'player')),
  -- 순위표에 그대로 나오는 값이다 (R-39, 설계 17.3절)
  constraint qz_profiles_display_name_chk
    check (
      char_length(display_name) between 1 and 20
      and display_name = btrim(display_name)
      and display_name !~ '[\n\r\t]'
    )
);

-- 2.2 대회 --------------------------------------------------------------------
create table if not exists qz_contests (
  id          uuid        primary key default gen_random_uuid(),
  setter_id   uuid        not null references qz_profiles (user_id) on delete cascade,
  title       text        not null,
  starts_at   timestamptz not null,
  ends_at     timestamptz not null,
  created_at  timestamptz not null default now(),               -- ⊕
  constraint qz_contests_title_chk
    check (char_length(btrim(title)) between 1 and 100),
  -- 대회 길이는 6분 이상 24시간 이하 (공고 2.2절 3번, R-05)
  constraint qz_contests_duration_chk
    check (ends_at - starts_at >= interval '6 minutes'
       and ends_at - starts_at <= interval '24 hours')
  -- 시작 시각을 과거로 막는 제약은 두지 않는다. 공고 2.2절 3번은
  -- "지금 이후의 어느 때로든 정할 수 있어야 함"이라는 능력 요건이고,
  -- 과거 시각을 거부하라는 요구는 공고에 없다 (설계 5.1절).
  -- 막으면 채점 프로그램이 현재 분을 넣을 때 대회 개최부터 실패한다.
);

-- 2.3 대회의 자료 ⊕ -----------------------------------------------------------
-- 공고 2.5절 4번의 "대회의 자료"를 따로 둔다. qz_contests 는 외부인도 조회해야
-- 하므로(R-50), 자료를 거기 두면 근거 문장의 원문이 응시자에게 노출된다.
create table if not exists qz_sources (
  contest_id   uuid        primary key references qz_contests (id) on delete cascade,
  source_text  text        not null default '',
  updated_at   timestamptz not null default now(),
  constraint qz_sources_len_chk check (char_length(source_text) <= 20000)
);

-- 2.4 문항 --------------------------------------------------------------------
create table if not exists qz_questions (
  id               uuid        primary key default gen_random_uuid(),
  contest_id       uuid        not null references qz_contests (id) on delete cascade,
  body             text        not null,
  choices          text[]      not null,
  correct_choice   int         not null,
  approved         boolean     not null default false,
  criterion        text,                                        -- ⊕ question-criterion
  evidence         text,                                        -- ⊕ question-evidence
  evidence_source  text,                                        -- ⊕ question-evidence-source
  created_at       timestamptz not null default now(),           -- ⊕
  constraint qz_questions_body_chk
    check (char_length(btrim(body)) between 1 and 2000),
  -- 선택지 4개 (공고 2.7.3항)
  constraint qz_questions_choices_chk
    check (array_length(choices, 1) = 4),
  -- 정답 선택지 번호 1~4. 섞기 전 출제자가 넣은 순서의 번호다 (공고 2.7.3항)
  constraint qz_questions_correct_chk
    check (correct_choice between 1 and 4),
  constraint qz_questions_text_len_chk
    check (coalesce(char_length(criterion), 0)       <= 2000
       and coalesce(char_length(evidence), 0)        <= 2000
       and coalesce(char_length(evidence_source), 0) <= 2000)
);

create index if not exists qz_questions_contest_idx on qz_questions (contest_id);

-- 2.5 응시 --------------------------------------------------------------------
create table if not exists qz_attempts (
  id            uuid        primary key default gen_random_uuid(),
  contest_id    uuid        not null references qz_contests (id) on delete cascade,
  player_id     uuid        not null references qz_profiles (user_id) on delete cascade,
  started_at    timestamptz not null default now(),
  submitted_at  timestamptz,
  score         int,
  leave_count   int         not null default 0,                 -- ⊕ R-27
  -- 한 대회에 한 번만 응시한다 (공고 2.2절 4번, R-19)
  constraint qz_attempts_once unique (contest_id, player_id),
  constraint qz_attempts_leave_chk check (leave_count between 0 and 9999),
  constraint qz_attempts_score_chk check (score is null or score >= 0)
);

create index if not exists qz_attempts_contest_idx on qz_attempts (contest_id);

-- 2.6 응시별 문항·선택지 순서 ⊕ -----------------------------------------------
-- 응시자마다 섞은 순서를 저장한다 (공고 2.2절 7번, R-26).
-- 두 가지 때문에 저장이 필요하다.
--   1) 재진입해도 처음 섞인 순서가 그대로여야 한다 (R-20, 설계 16.2절)
--   2) correct_choice 와 choice 는 섞기 전 번호이므로, 응시자가 고른 화면상
--      위치를 원래 번호로 되돌릴 표가 필요하다. 없으면 채점이 틀린다.
-- choice_order[k] = 화면 k번째 자리에 보여줄 "원래" 선택지 번호
create table if not exists qz_attempt_questions (
  attempt_id     uuid  not null references qz_attempts (id) on delete cascade,
  question_id    uuid  not null references qz_questions (id) on delete cascade,
  display_order  int   not null,
  choice_order   int[] not null,
  primary key (attempt_id, question_id),
  constraint qz_aq_choice_order_chk
    check (array_length(choice_order, 1) = 4
       and choice_order <@ array[1, 2, 3, 4]
       and array[1, 2, 3, 4] <@ choice_order)
);

-- 2.7 답안 --------------------------------------------------------------------
create table if not exists qz_responses (
  attempt_id   uuid not null references qz_attempts (id) on delete cascade,
  question_id  uuid not null references qz_questions (id) on delete cascade,
  choice       int  not null,
  -- 한 문항에 한 답. 제출한 답안은 고칠 수 없다 (공고 2.2절 4번, R-21)
  primary key (attempt_id, question_id),
  -- 고른 선택지 번호 1~4. 섞기 전 순서의 번호다 (공고 2.7.3항)
  constraint qz_responses_choice_chk check (choice between 1 and 4)
);

-- 2.8 로그인 실패 기록 ⊕ ------------------------------------------------------
-- 설계 17.5절. 실패만 기록한다. 성공한 로그인은 절대 세지 않으므로
-- 올바른 비밀번호를 쓰는 채점 프로그램은 이 표에 전혀 쌓이지 않는다.
create table if not exists qz_login_failures (
  email      text        not null,
  failed_at  timestamptz not null default now()
);

create index if not exists qz_login_failures_idx
  on qz_login_failures (lower(email), failed_at desc);


-- ============================================================================
-- 3. RLS 켜기 — 모든 qz_ 테이블
--    정책이 없는 동작은 막힌 것이다. 이게 R-37(점수·역할·답안 변경 불가)을
--    지키는 방식이다 (설계 5절).
-- ============================================================================

alter table qz_profiles          enable row level security;
alter table qz_contests          enable row level security;
alter table qz_sources           enable row level security;
alter table qz_questions         enable row level security;
alter table qz_attempts          enable row level security;
alter table qz_attempt_questions enable row level security;
alter table qz_responses         enable row level security;
alter table qz_login_failures    enable row level security;


-- ============================================================================
-- 4. 테이블 권한 회수
--    RLS만으로는 부족하다. 정책이 없는 UPDATE/DELETE 는 오류가 아니라
--    "0행 성공"으로 돌아오므로, 막혔다는 사실이 응답에 드러나지 않는다.
--    권한을 명시적으로 회수하면 같은 요청이 42501 로 거부된다 (설계 5.2절).
--    공고 3.3절 4번도 "RLS 정책과 테이블 권한"을 확인 대상으로 둔다.
--    쓰기는 모두 7절의 security definer 함수를 지나므로 정상 동작은 막히지 않는다.
-- ============================================================================

-- 역할·점수·답안은 어떤 경로로도 고치거나 지울 수 없다 (R-21, R-37)
revoke update, delete on qz_profiles          from anon, authenticated;
revoke update, delete on qz_attempts          from anon, authenticated;
revoke update, delete on qz_responses         from anon, authenticated;
revoke update, delete on qz_attempt_questions from anon, authenticated;

-- 응시 관련 쓰기는 함수만 한다
revoke insert on qz_attempts          from anon, authenticated;
revoke insert on qz_responses         from anon, authenticated;
revoke insert on qz_attempt_questions from anon, authenticated;

-- 문항과 자료는 로그인하지 않은 사람에게 아예 닫는다
revoke all on qz_questions from anon;
revoke all on qz_sources   from anon;

-- 로그인 실패 기록은 서버(service_role)만 다룬다
revoke all on qz_login_failures from anon, authenticated;

-- 대회 쓰기는 로그인한 출제자만 (RLS 정책이 자기 대회·시작 전으로 다시 좁힌다).
-- 로그인하지 않은 사람에게는 쓰기 권한 자체를 남기지 않는다.
revoke insert, update, delete on qz_contests from anon;

-- 정책이 없는 자리에는 권한도 남기지 않는다 (2026-12-12 에 메운 것).
--
-- 위 묶음을 처음 쓸 때 아래 네 자리를 빠뜨렸다. 정책이 없는
-- SELECT/INSERT/DELETE 는 오류가 아니라 **0행 성공**으로 돌아오므로, 막혔다는
-- 사실이 응답에 드러나지 않아 공고 3.1.1항의 허점 점검에서 차단을 확인할 수
-- 없다. 권한을 회수하면 42501 permission denied 로 돌아온다.
--
-- qz_sources 에는 delete 정책이 아예 없고 앱에도 삭제 경로가 없다.
revoke delete on qz_sources from anon, authenticated;

-- 역할 선택은 auth.getUser() 로 로그인을 확인한 뒤이므로 authenticated 로
-- 실행된다. 로그인하지 않은 사람에게 쓰기 권한을 남기지 않는다.
revoke insert on qz_profiles from anon;

-- 응시 관련 세 표의 select 정책은 모두 to authenticated 뿐이다. 외부인은
-- 대회 목록·대회 화면·순위표만 볼 수 있다 (공고 2.3절).
revoke select on qz_attempts, qz_attempt_questions, qz_responses from anon;

-- TRUNCATE 는 RLS 를 아예 거치지 않으므로 어느 테이블에서도 남겨두지 않는다.
revoke truncate, references, trigger on
  qz_profiles, qz_contests, qz_questions, qz_sources,
  qz_attempts, qz_attempt_questions, qz_responses
  from anon, authenticated;


-- ============================================================================
-- 5. RLS 정책
-- ============================================================================

-- 5.1 qz_profiles ------------------------------------------------------------
-- select: 본인 행만. insert: 본인 행, 역할은 setter/player, 행이 없을 때만.
-- update/delete: 정책 없음 → 역할을 바꿀 길이 없다 (R-37).
drop policy if exists qz_profiles_select_own on qz_profiles;
create policy qz_profiles_select_own on qz_profiles
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists qz_profiles_insert_own on qz_profiles;
create policy qz_profiles_insert_own on qz_profiles
  for insert to authenticated
  with check (user_id = auth.uid() and role in ('setter', 'player'));

-- 5.2 qz_contests ------------------------------------------------------------
-- select: 누구나 (외부인도 대회 목록·대회 화면을 봐야 한다 — R-50, R-57)
drop policy if exists qz_contests_select_all on qz_contests;
create policy qz_contests_select_all on qz_contests
  for select to anon, authenticated
  using (true);

-- insert: 출제자만, 자기 것으로. 시작 시각은 제한하지 않는다 (설계 5.1절)
drop policy if exists qz_contests_insert_setter on qz_contests;
create policy qz_contests_insert_setter on qz_contests
  for insert to authenticated
  with check (
    setter_id = auth.uid()
    and exists (select 1 from qz_profiles p
                 where p.user_id = auth.uid() and p.role = 'setter')
  );

-- update/delete: 소유 출제자 + 시작 시각 전만 (공고 2.2절 3번, R-07)
drop policy if exists qz_contests_update_before_start on qz_contests;
create policy qz_contests_update_before_start on qz_contests
  for update to authenticated
  using      (setter_id = auth.uid() and now() < starts_at)
  with check (setter_id = auth.uid() and now() < starts_at);

drop policy if exists qz_contests_delete_before_start on qz_contests;
create policy qz_contests_delete_before_start on qz_contests
  for delete to authenticated
  using (setter_id = auth.uid() and now() < starts_at);

-- 5.3 qz_sources -------------------------------------------------------------
-- 자료는 소유 출제자만 읽고 쓴다. 응시자에게 힌트가 되기 때문이다.
drop policy if exists qz_sources_select_setter on qz_sources;
create policy qz_sources_select_setter on qz_sources
  for select to authenticated
  using (exists (select 1 from qz_contests c
                  where c.id = qz_sources.contest_id and c.setter_id = auth.uid()));

drop policy if exists qz_sources_insert_setter on qz_sources;
create policy qz_sources_insert_setter on qz_sources
  for insert to authenticated
  with check (exists (select 1 from qz_contests c
                       where c.id = qz_sources.contest_id
                         and c.setter_id = auth.uid()
                         and now() < c.starts_at));

drop policy if exists qz_sources_update_setter on qz_sources;
create policy qz_sources_update_setter on qz_sources
  for update to authenticated
  using      (exists (select 1 from qz_contests c
                       where c.id = qz_sources.contest_id
                         and c.setter_id = auth.uid()
                         and now() < c.starts_at))
  with check (exists (select 1 from qz_contests c
                       where c.id = qz_sources.contest_id
                         and c.setter_id = auth.uid()
                         and now() < c.starts_at));

-- 5.4 qz_questions -----------------------------------------------------------
-- select: 그 대회 출제자만. 응시자와 외부인은 아예 못 읽는다.
--   → 정답(correct_choice)이 응시자 쪽 조회 경로에 존재하지 않는다 (F3, R-33).
--     응시자용 문항은 7절 qz_get_attempt() 가 정답 없이 돌려준다.
drop policy if exists qz_questions_select_setter on qz_questions;
create policy qz_questions_select_setter on qz_questions
  for select to authenticated
  using (exists (select 1 from qz_contests c
                  where c.id = qz_questions.contest_id and c.setter_id = auth.uid()));

-- insert: 소유 출제자 + 시작 전 + approved = false 강제.
--   approved = false 가 없으면 출제자 계정으로 approved: true 를 직접 insert 해
--   7절의 승인 검사 4가지를 전부 건너뛸 수 있다 (R-06).
drop policy if exists qz_questions_insert_setter on qz_questions;
create policy qz_questions_insert_setter on qz_questions
  for insert to authenticated
  with check (
    approved = false
    and exists (select 1 from qz_contests c
                 where c.id = qz_questions.contest_id
                   and c.setter_id = auth.uid()
                   and now() < c.starts_at)
  );

-- update/delete: 소유 출제자 + 시작 전 + 아직 승인되지 않은 초안만.
--   승인된 문항은 출제자도 고치거나 지울 수 없다 (R-06, R-07).
--   approved 를 false → true 로 바꾸는 길도 여기서 막힌다. 승인은 함수만 한다.
drop policy if exists qz_questions_update_draft on qz_questions;
create policy qz_questions_update_draft on qz_questions
  for update to authenticated
  using      (approved = false
              and exists (select 1 from qz_contests c
                           where c.id = qz_questions.contest_id
                             and c.setter_id = auth.uid()
                             and now() < c.starts_at))
  with check (approved = false
              and exists (select 1 from qz_contests c
                           where c.id = qz_questions.contest_id
                             and c.setter_id = auth.uid()
                             and now() < c.starts_at));

drop policy if exists qz_questions_delete_draft on qz_questions;
create policy qz_questions_delete_draft on qz_questions
  for delete to authenticated
  using (approved = false
         and exists (select 1 from qz_contests c
                      where c.id = qz_questions.contest_id
                        and c.setter_id = auth.uid()
                        and now() < c.starts_at));

-- 5.5 qz_attempts ------------------------------------------------------------
-- select: 본인 응시, 또는 그 대회 출제자 (출제자는 감독자다 — R-28)
-- insert/update/delete: 정책 없음. 7절 함수만 쓴다 → 점수를 손댈 길이 없다 (R-37)
drop policy if exists qz_attempts_select_own_or_setter on qz_attempts;
create policy qz_attempts_select_own_or_setter on qz_attempts
  for select to authenticated
  using (
    player_id = auth.uid()
    or exists (select 1 from qz_contests c
                where c.id = qz_attempts.contest_id and c.setter_id = auth.uid())
  );

-- 5.6 qz_attempt_questions ---------------------------------------------------
-- select: 본인 응시의 것만. (정답은 여기에 없다 — 순서만 있다)
drop policy if exists qz_aq_select_own on qz_attempt_questions;
create policy qz_aq_select_own on qz_attempt_questions
  for select to authenticated
  using (exists (select 1 from qz_attempts a
                  where a.id = qz_attempt_questions.attempt_id
                    and a.player_id = auth.uid()));

-- 5.7 qz_responses -----------------------------------------------------------
-- select: 본인 응시의 것만. 남의 답안은 정답 공개 뒤에도 볼 수 없다 (R-36)
-- insert/update/delete: 정책 없음 → 제출한 답안을 고칠 수 없다 (R-21)
drop policy if exists qz_responses_select_own on qz_responses;
create policy qz_responses_select_own on qz_responses
  for select to authenticated
  using (exists (select 1 from qz_attempts a
                  where a.id = qz_responses.attempt_id
                    and a.player_id = auth.uid()));

-- 5.8 qz_login_failures ------------------------------------------------------
-- 정책 없음 + 권한 회수. service_role 만 다룬다.


-- ============================================================================
-- 6. 뷰 — 공개 읽기 경로
--    소유자 권한으로 돌아 RLS를 지나가므로, 노출 열을 여기서 고정하는 것이
--    안전의 전제다. 이메일 열은 어느 뷰에도 없다.
-- ============================================================================

-- 6.1 순위표 (R-38 ~ R-42) ---------------------------------------------------
--   - 제한 시간 안에 제출한 응시만. 지각과 미제출은 제외 (R-38)
--   - 순위·이름·점수·풀이 시간만. 이메일 없음 (R-39, R-40)
--   - 동점·동시간은 같은 순위, 다음 순위는 인원만큼 건너뜀 (1,1,3) → rank() (R-41)
--   - 풀이 시간은 초 단위로 소수점 아래 버림 (R-32)
drop view if exists qz_leaderboard;
create view qz_leaderboard as
select
  a.contest_id,
  rank() over (
    partition by a.contest_id
    order by a.score desc,
             floor(extract(epoch from (a.submitted_at - a.started_at)))::int asc
  )                                                                      as rank,
  p.display_name                                                         as name,
  a.score                                                                as score,
  floor(extract(epoch from (a.submitted_at - a.started_at)))::int         as elapsed
from qz_attempts a
join qz_profiles p on p.user_id = a.player_id
where a.submitted_at is not null
  and a.submitted_at - a.started_at <= qz_time_limit();

grant select on qz_leaderboard to anon, authenticated;

-- 뷰는 소유자(postgres) 권한으로 돌므로(security_invoker off) 뷰를 거친 접근에는
-- 기반 테이블의 RLS가 적용되지 않는다. 그래서 읽기 말고는 모두 거둔다.
-- Supabase 의 public 스키마 기본 권한(alter default privileges ... grant all)이
-- 새로 만든 뷰에 insert/update/delete/truncate 까지 자동으로 주기 때문에,
-- 위의 grant select 만으로는 쓰기 권한이 남는다.
revoke insert, update, delete, truncate, references, trigger
  on qz_leaderboard from anon, authenticated;

-- 6.2 대회 목록 (R-50 ~ R-52) ------------------------------------------------
-- 승인 문항 수를 세려고 qz_questions 를 열지 않아도 되게 한다.
-- 정답은 이 뷰에 없다.
drop view if exists qz_contest_public;
create view qz_contest_public as
select
  c.id,
  c.title,
  c.starts_at,
  c.ends_at,
  c.ends_at + qz_time_limit()                            as reveal_at,
  (select count(*) from qz_questions q
    where q.contest_id = c.id and q.approved)            as approved_count
from qz_contests c;

grant select on qz_contest_public to anon, authenticated;

-- qz_contest_public 은 id/title/starts_at/ends_at 이 자동 갱신 가능한 열이어서,
-- 쓰기 권한이 남아 있으면 로그인하지 않은 사람이 이 뷰를 통해 qz_contests 의
-- 제목과 시작/종료 시각을 고치거나 대회를 지울 수 있다 (RLS 우회).
revoke insert, update, delete, truncate, references, trigger
  on qz_contest_public from anon, authenticated;


-- ============================================================================
-- 7. 함수 — 쓰기 경로와 보호된 읽기 경로
--    모두 security definer. 규칙 위반은 예외를 던지고, 서버가 그 코드를 받아
--    result 에 「막힘: 이유」로 바꾼다 (공고 2.4절, R-43, R-44).
-- ============================================================================

-- 7.1 응시 시작 (R-17, R-18, R-19, R-26, R-30) -------------------------------
-- 선택지 1~4의 무작위 순열. volatile 이라 행마다 새로 평가된다 (R-26).
create or replace function qz_shuffle4()
returns int[]
language sql
volatile
as $$ select array(select g from generate_series(1, 4) g order by random()) $$;

revoke all on function qz_shuffle4() from public;

create or replace function qz_start_attempt(p_contest_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid       uuid := auth.uid();
  v_contest   qz_contests;
  v_role      text;
  v_approved  int;
  v_attempt   uuid;
begin
  if v_uid is null then
    raise exception 'ERR_AUTH';
  end if;

  select role into v_role from qz_profiles where user_id = v_uid;
  if v_role is distinct from 'player' then
    raise exception 'ERR_NOT_PLAYER';
  end if;

  select * into v_contest from qz_contests where id = p_contest_id;
  if not found then
    raise exception 'ERR_NO_CONTEST';
  end if;

  -- 출제자는 자기가 만든 대회에 응시할 수 없다 (공고 2.1절, R-30)
  if v_contest.setter_id = v_uid then
    raise exception 'ERR_OWN_CONTEST';
  end if;

  -- 응시는 시작 시각과 종료 시각 사이에만 시작할 수 있다 (공고 2.2절 3번, R-17)
  if now() < v_contest.starts_at or now() > v_contest.ends_at then
    raise exception 'ERR_NOT_OPEN';
  end if;

  -- 승인 문항이 5개 이상 20개 이하일 때만 (공고 2.2절 3번, R-18)
  select count(*) into v_approved
    from qz_questions where contest_id = p_contest_id and approved;
  if v_approved < 5 or v_approved > 20 then
    raise exception 'ERR_QUESTION_COUNT';
  end if;

  -- 한 대회에 한 번만 (R-19). 이미 있으면 새로 만들지 않는다.
  if exists (select 1 from qz_attempts
              where contest_id = p_contest_id and player_id = v_uid) then
    raise exception 'ERR_ALREADY_ATTEMPTED';
  end if;

  insert into qz_attempts (contest_id, player_id)
  values (p_contest_id, v_uid)
  returning id into v_attempt;

  -- 문항 순서와 문항별 선택지 순서를 여기서 한 번만 섞어 저장한다 (R-26).
  -- 재진입 때 다시 섞지 않는다 (설계 16.2절).
  -- 선택지 섞기는 반드시 qz_shuffle4() 로 한다. 인라인으로
  --   array(select g from generate_series(1,4) g order by random())
  -- 라고 쓰면 q 를 참조하지 않는 비상관 서브쿼리라서 INSERT 전체에서 한 번만
  -- 평가되고, 한 응시의 모든 문항이 같은 선택지 순서를 받는다.
  -- (2026-12-11 실제 응시로 확인: 5문항이 모두 [4,1,3,2] 였다.)
  insert into qz_attempt_questions (attempt_id, question_id, display_order, choice_order)
  select
    v_attempt,
    q.id,
    row_number() over (order by random()),
    qz_shuffle4()
  from qz_questions q
  where q.contest_id = p_contest_id and q.approved;

  return v_attempt;
end;
$$;

-- 7.2 응시 조회 / 이어 풀기 (R-20, R-24, F3) ---------------------------------
-- 반환 타입에 correct_choice 가 없다. 흘릴 열이 존재하지 않는다.
-- 경과 시간을 보지 않으므로 제한 시간이 지난 뒤 재진입해도 문항과 선택지가
-- 그대로 돌아온다 (공고 2.2절 5번 12/04 수정본, R-24).
create or replace function qz_get_attempt(p_contest_id uuid)
returns table (
  attempt_id     uuid,
  started_at     timestamptz,
  submitted_at   timestamptz,
  leave_count    int,
  question_id    uuid,
  display_order  int,
  body           text,
  choices        text[]
)
language sql
security definer
set search_path = public, pg_temp
as $$
  select
    a.id,
    a.started_at,
    a.submitted_at,
    a.leave_count,
    q.id,
    aq.display_order,
    q.body,
    array[
      q.choices[aq.choice_order[1]],
      q.choices[aq.choice_order[2]],
      q.choices[aq.choice_order[3]],
      q.choices[aq.choice_order[4]]
    ]
  from qz_attempts a
  join qz_attempt_questions aq on aq.attempt_id = a.id
  join qz_questions q          on q.id = aq.question_id
  where a.contest_id = p_contest_id
    and a.player_id  = auth.uid()
  order by aq.display_order;
$$;

-- 7.3 답안 제출 (R-21, R-22, R-23, R-25, R-31, R-32) -------------------------
-- p_display_choices[i] 는 화면에 보인 i번째 자리 번호다. choice_order 로
-- 원래 번호로 되돌려 저장한다 (qz_responses.choice 는 섞기 전 번호).
create or replace function qz_submit_answers(
  p_attempt_id      uuid,
  p_question_ids    uuid[],
  p_display_choices int[]
)
returns table (late boolean, score int, elapsed int)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid     uuid := auth.uid();
  v_attempt qz_attempts;
  v_elapsed int;
  v_late    boolean;
  v_score   int;
  v_n       int;
begin
  if v_uid is null then
    raise exception 'ERR_AUTH';
  end if;

  select * into v_attempt from qz_attempts where id = p_attempt_id;
  if not found or v_attempt.player_id <> v_uid then
    raise exception 'ERR_NOT_OWNER';
  end if;

  -- 제출한 답안은 고칠 수 없다 (공고 2.2절 4번, R-21)
  if v_attempt.submitted_at is not null then
    raise exception 'ERR_ALREADY_SUBMITTED';
  end if;

  v_n := coalesce(array_length(p_question_ids, 1), 0);
  if v_n <> coalesce(array_length(p_display_choices, 1), 0) then
    raise exception 'ERR_LENGTH_MISMATCH';
  end if;

  -- 입력 검증 (설계 17.2절): 중복 없음, 범위 1~4,
  -- 그리고 모든 문항이 이 응시의 문항이어야 한다.
  -- 안 고른 문항이 있어도 받는다(= 틀린 것으로 처리).
  if v_n > 0 then
    if (select count(distinct x) from unnest(p_question_ids) x) <> v_n then
      raise exception 'ERR_DUPLICATE_QUESTION';
    end if;
    if exists (select 1 from unnest(p_display_choices) c where c < 1 or c > 4) then
      raise exception 'ERR_CHOICE_RANGE';
    end if;
    if exists (
      select 1 from unnest(p_question_ids) qid
      where not exists (select 1 from qz_attempt_questions aq
                         where aq.attempt_id = p_attempt_id and aq.question_id = qid)
    ) then
      raise exception 'ERR_FOREIGN_QUESTION';
    end if;

    insert into qz_responses (attempt_id, question_id, choice)
    select p_attempt_id, t.qid, aq.choice_order[t.dc]
    from unnest(p_question_ids, p_display_choices) as t(qid, dc)
    join qz_attempt_questions aq
      on aq.attempt_id = p_attempt_id and aq.question_id = t.qid;
  end if;

  -- 시각은 서버 시각 기준 (공고 2.2절 5번, N-04)
  v_elapsed := floor(extract(epoch from (now() - v_attempt.started_at)))::int;
  v_late    := (now() - v_attempt.started_at) > qz_time_limit();

  -- 지각 제출은 0점이지만 접수한다 (공고 2.2절 5번, R-23).
  -- 종료 시각은 보지 않는다 — 제한 시간 안이면 제출할 수 있다 (R-25).
  if v_late then
    v_score := 0;
  else
    select count(*)::int into v_score
    from qz_responses r
    join qz_questions q on q.id = r.question_id
    where r.attempt_id = p_attempt_id
      and r.choice = q.correct_choice;
  end if;

  update qz_attempts
     set submitted_at = now(), score = v_score
   where id = p_attempt_id;

  return query select v_late, v_score, v_elapsed;
end;
$$;

-- 7.4 이탈 횟수 기록 (R-27) --------------------------------------------------
-- 막지 않고 기록만 한다. 점수에 영향이 없다.
create or replace function qz_record_leave(p_attempt_id uuid)
returns int
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_count int;
begin
  update qz_attempts
     set leave_count = least(leave_count + 1, 9999)
   where id = p_attempt_id
     and player_id = auth.uid()
     and submitted_at is null
  returning leave_count into v_count;

  if v_count is null then
    raise exception 'ERR_NOT_OWNER';
  end if;
  return v_count;
end;
$$;

-- 7.5 초안 승인 (R-07, R-12 ~ R-15) ------------------------------------------
-- 공고 2.5절 3번의 네 조건. 손으로 넣은 초안이든 AI가 만든 초안이든 같다.
create or replace function qz_approve_question(p_question_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_q       qz_questions;
  v_contest qz_contests;
  v_source  text;
  v_ev      text;
  v_src     text;
begin
  if auth.uid() is null then
    raise exception 'ERR_AUTH';
  end if;

  select * into v_q from qz_questions where id = p_question_id;
  if not found then
    raise exception 'ERR_NO_QUESTION';
  end if;

  select * into v_contest from qz_contests where id = v_q.contest_id;
  if v_contest.setter_id <> auth.uid() then
    raise exception 'ERR_NOT_SETTER';
  end if;

  -- 시작 시각이 지나면 승인할 수 없다 (공고 2.2절 3번, R-07)
  if now() >= v_contest.starts_at then
    raise exception 'ERR_STARTED';
  end if;

  if v_q.approved then
    raise exception 'ERR_ALREADY_APPROVED';
  end if;

  -- (1) 최상급 표현이 들어 있으면 판단 기준이 있어야 한다 (R-12)
  if v_q.body ~ '(가장|최초|최고|제일|최대|최소)'
     and coalesce(btrim(v_q.criterion), '') = '' then
    raise exception 'ERR_CRITERION';
  end if;

  -- (2) 근거 문장은 자료에서 그대로 따온 것이어야 한다 (R-13).
  --     공백을 하나로 줄여 비교한다. 자료가 비면 어떤 근거도 통과하지 못한다.
  select source_text into v_source from qz_sources where contest_id = v_q.contest_id;
  v_ev  := regexp_replace(btrim(coalesce(v_q.evidence, '')), '\s+', ' ', 'g');
  v_src := regexp_replace(btrim(coalesce(v_source, '')),    '\s+', ' ', 'g');
  if v_ev = '' or v_src = '' or position(v_ev in v_src) = 0 then
    raise exception 'ERR_EVIDENCE';
  end if;

  -- (3) 근거의 출처가 있어야 한다 (R-14)
  if coalesce(btrim(v_q.evidence_source), '') = '' then
    raise exception 'ERR_SOURCE';
  end if;

  -- (4) 선택지 4개가 서로 달라야 한다 (R-15)
  if (select count(distinct regexp_replace(btrim(c), '\s+', ' ', 'g'))
        from unnest(v_q.choices) c) <> 4 then
    raise exception 'ERR_CHOICES';
  end if;

  update qz_questions set approved = true where id = p_question_id;
end;
$$;

-- 7.6 내 답안 (R-33, R-35, R-36) ---------------------------------------------
-- correct_display_choice 는 정답 공개 시각(종료 + 제한 시간) 뒤에만 채운다.
-- 그전에는 NULL 이므로 화면에 쓸 값 자체가 없다 (공고 2.6.7항).
create or replace function qz_my_answers(p_contest_id uuid)
returns table (
  attempt_id             uuid,
  score                  int,
  late                   boolean,
  revealed               boolean,
  question_id            uuid,
  display_order          int,
  body                   text,
  choices                text[],
  my_display_choice      int,
  correct_display_choice int
)
language sql
security definer
set search_path = public, pg_temp
as $$
  select
    a.id,
    a.score,
    (a.submitted_at is not null
      and a.submitted_at - a.started_at > qz_time_limit())            as late,
    (now() >= c.ends_at + qz_time_limit())                            as revealed,
    q.id,
    aq.display_order,
    q.body,
    array[
      q.choices[aq.choice_order[1]],
      q.choices[aq.choice_order[2]],
      q.choices[aq.choice_order[3]],
      q.choices[aq.choice_order[4]]
    ],
    array_position(aq.choice_order, r.choice),
    case when now() >= c.ends_at + qz_time_limit()
         then array_position(aq.choice_order, q.correct_choice)
         else null end
  from qz_attempts a
  join qz_contests c           on c.id = a.contest_id
  join qz_attempt_questions aq on aq.attempt_id = a.id
  join qz_questions q          on q.id = aq.question_id
  left join qz_responses r     on r.attempt_id = a.id and r.question_id = q.id
  where a.contest_id = p_contest_id
    and a.player_id  = auth.uid()
  order by aq.display_order;
$$;

-- 7.7 출제자용 응시 목록 (R-28) ----------------------------------------------
-- qz_profiles select 가 본인 행 한정이라 출제자가 응시자 이름을 읽을 경로가
-- 없다. 공고 2.2절 8번은 출제자가 이탈이 많은 "응시자에게" 따로 확인할 수
-- 있어야 한다고 하므로 누구인지 알아야 한다.
-- 이메일과 답안 내용은 반환 타입에 없다.
create or replace function qz_contest_attempts(p_contest_id uuid)
returns table (
  attempt_id    uuid,
  name          text,
  started_at    timestamptz,
  submitted_at  timestamptz,
  score         int,
  late          boolean,
  leave_count   int
)
language sql
security definer
set search_path = public, pg_temp
as $$
  select
    a.id,
    p.display_name,
    a.started_at,
    a.submitted_at,
    a.score,
    (a.submitted_at is not null
      and a.submitted_at - a.started_at > qz_time_limit()) as late,
    a.leave_count
  from qz_attempts a
  join qz_profiles p on p.user_id = a.player_id
  where a.contest_id = p_contest_id
    and exists (select 1 from qz_contests c
                 where c.id = p_contest_id and c.setter_id = auth.uid())
  order by a.started_at;
$$;


-- ============================================================================
-- 7.8 시각 규칙 트리거 (공고 2.2절 3번)
--
--   RLS 정책에도 now() < starts_at 조건이 있으나, RLS 는 security definer
--   함수와 service_role 에는 적용되지 않는다. 트리거는 경로와 무관하게
--   모든 쓰기에 걸리므로 차단 위치를 하나 더 둔다 (CLAUDE.md 4절
--   "가능하면 둘 다").
--
--   공고 원문(2.2절 3번):
--     「시작 시각은 지금 이후의 어느 때로든 정할 수 있어야 함」  ← 능력 요건
--     「대회 길이(…)는 6분 이상 24시간 이하이며, 출제자가 이 범위 안에서 정함」
--     「대회의 시작 시각이 지나면 출제자도 그 대회의 문항, 정답, 시작 시각,
--       종료 시각을 고칠 수 없으며, 문항을 추가하거나, 삭제하거나, 승인하거나,
--       승인을 취소할 수도 없음」                                ← 금지 규칙
--
--   시작 시각을 과거로 "거부"하라는 요구는 공고에 없다. 다만 과거로 한참
--   물린 대회를 만들면 응시 창과 아래 수정 잠금을 함께 피할 수 있으므로,
--   2분의 여유를 두고 그보다 더 과거인 것만 막는다. 채점 프로그램이 현재
--   분(이미 몇 초 지난 값)을 넣어도 통과한다.
-- ============================================================================

create or replace function qz_contest_time_guard()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_grace    interval := interval '2 minutes';
  v_duration interval;
begin
  if tg_op = 'DELETE' then
    -- 시작한 대회는 지울 수 없다 (지우면 문항·정답도 함께 사라진다)
    if now() >= old.starts_at then
      raise exception 'ERR_STARTED';
    end if;
    return old;
  end if;

  v_duration := new.ends_at - new.starts_at;
  if v_duration < interval '6 minutes' or v_duration > interval '24 hours' then
    raise exception 'ERR_DURATION';
  end if;

  if tg_op = 'INSERT' then
    if new.starts_at < now() - v_grace then
      raise exception 'ERR_STARTS_PAST';
    end if;
    return new;
  end if;

  -- UPDATE: 시작 시각이 지났으면 제목·시작 시각·종료 시각을 못 고친다
  if now() >= old.starts_at then
    if new.title     is distinct from old.title
    or new.starts_at is distinct from old.starts_at
    or new.ends_at   is distinct from old.ends_at then
      raise exception 'ERR_STARTED';
    end if;
  end if;

  if new.starts_at is distinct from old.starts_at
     and new.starts_at < now() - v_grace then
    raise exception 'ERR_STARTS_PAST';
  end if;

  return new;
end;
$$;

drop trigger if exists qz_contests_time_guard on qz_contests;
create trigger qz_contests_time_guard
  before insert or update or delete on qz_contests
  for each row execute function qz_contest_time_guard();


-- 문항: 시작 시각이 지나면 추가·수정·삭제·승인·승인취소 전부 막는다.
create or replace function qz_question_start_guard()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_starts timestamptz;
begin
  select starts_at into v_starts
    from qz_contests
   where id = coalesce(new.contest_id, old.contest_id);

  if v_starts is not null and now() >= v_starts then
    raise exception 'ERR_STARTED';
  end if;

  -- 대회를 옮겨 잠금을 피하는 것도 막는다
  if tg_op = 'UPDATE' and new.contest_id is distinct from old.contest_id then
    raise exception 'ERR_MOVE_CONTEST';
  end if;

  return case tg_op when 'DELETE' then old else new end;
end;
$$;

drop trigger if exists qz_questions_start_guard on qz_questions;
create trigger qz_questions_start_guard
  before insert or update or delete on qz_questions
  for each row execute function qz_question_start_guard();


-- 자료: 시작 시각이 지나면 고칠 수 없다. 근거 문장 검사의 기준이기 때문이다.
drop trigger if exists qz_sources_start_guard on qz_sources;
create trigger qz_sources_start_guard
  before insert or update or delete on qz_sources
  for each row execute function qz_question_start_guard();


-- 7.9 승인 취소 (공고 2.2절 3번) ---------------------------------------------
-- 공고는 「시작 시각이 지나면 … 승인을 취소할 수도 없음」이라고 하므로
-- 시작 전에는 할 수 있어야 한다. qz_questions 의 update 정책은
-- USING (approved = false) 이라 REST 로는 승인된 행을 건드릴 수 없다.
-- 그래서 security definer 함수로 두고, 시작 뒤에는
-- qz_question_start_guard 트리거가 다시 막는다.
create or replace function qz_unapprove_question(p_question_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_q       qz_questions;
  v_contest qz_contests;
begin
  if auth.uid() is null then
    raise exception 'ERR_AUTH';
  end if;

  select * into v_q from qz_questions where id = p_question_id;
  if not found then
    raise exception 'ERR_NO_QUESTION';
  end if;

  select * into v_contest from qz_contests where id = v_q.contest_id;
  if v_contest.setter_id <> auth.uid() then
    raise exception 'ERR_NOT_SETTER';
  end if;

  if now() >= v_contest.starts_at then
    raise exception 'ERR_STARTED';
  end if;

  update qz_questions set approved = false where id = p_question_id;
end;
$$;


-- ============================================================================
-- 8. 함수 실행 권한
--    public 에서 회수한 뒤 필요한 역할에만 준다.
-- ============================================================================

revoke all on function qz_start_attempt(uuid)                 from public;
revoke all on function qz_get_attempt(uuid)                   from public;
revoke all on function qz_submit_answers(uuid, uuid[], int[])  from public;
revoke all on function qz_record_leave(uuid)                  from public;
revoke all on function qz_approve_question(uuid)              from public;
revoke all on function qz_unapprove_question(uuid)            from public;
revoke all on function qz_my_answers(uuid)                    from public;
revoke all on function qz_contest_attempts(uuid)              from public;

grant execute on function qz_start_attempt(uuid)                to authenticated;
grant execute on function qz_get_attempt(uuid)                  to authenticated;
grant execute on function qz_submit_answers(uuid, uuid[], int[]) to authenticated;
grant execute on function qz_record_leave(uuid)                 to authenticated;
grant execute on function qz_approve_question(uuid)             to authenticated;
grant execute on function qz_unapprove_question(uuid)           to authenticated;
grant execute on function qz_my_answers(uuid)                   to authenticated;
grant execute on function qz_contest_attempts(uuid)             to authenticated;

grant execute on function qz_time_limit() to anon, authenticated;


-- ============================================================================
-- 9. 확인용 조회 — 실행 뒤 눈으로 확인한다
-- ============================================================================

-- RLS가 모든 qz_ 테이블에서 켜져 있는지
-- select relname, relrowsecurity from pg_class
--  where relname like 'qz_%' and relkind = 'r' order by relname;

-- 정책 목록
-- select tablename, policyname, cmd, roles from pg_policies
--  where tablename like 'qz_%' order by tablename, policyname;

-- 테이블 권한 (공고 3.3절 4번의 확인 대상)
-- select table_name, grantee, privilege_type from information_schema.role_table_grants
--  where table_schema = 'public' and table_name like 'qz_%'
--    and grantee in ('anon','authenticated') order by table_name, grantee;


-- ============================================================================
-- 10. 채점용 계정 5개의 qz_profiles 행 (공고 4.2절 1번)
--
--     계정은 Supabase Auth에 이미 만들어져 있다. 여기서는 이메일로
--     auth.users 의 id를 찾아 프로필 행만 만든다.
--     여러 번 실행해도 중복이 생기지 않고, 역할과 표시 이름을 공고 값으로
--     맞춘다 (on conflict do update).
--
--     비밀번호는 이 파일에 적지 않는다. e-class 쪽지 값을 Supabase Auth에
--     직접 넣는다 (공고 3.2절 3번).
-- ============================================================================

insert into qz_profiles (user_id, display_name, role)
select u.id, v.display_name, v.role
from (values
    ('haewoong150+setter1@gmail.com', '출제자1', 'setter'),
    ('haewoong150+setter2@gmail.com', '출제자2', 'setter'),
    ('haewoong150+player1@gmail.com', '응시자1', 'player'),
    ('haewoong150+player2@gmail.com', '응시자2', 'player'),
    ('haewoong150+player3@gmail.com', '응시자3', 'player')
  ) as v(email, display_name, role)
join auth.users u on lower(u.email) = lower(v.email)
on conflict (user_id) do update
  set display_name = excluded.display_name,
      role         = excluded.role;

commit;

-- 채점용 계정 5개가 모두 들어갔는지 확인한다. 5행이 나와야 한다.
-- 행이 모자라면 그 이메일의 계정이 Supabase Auth에 없다는 뜻이다.
select v.email,
       case when p.user_id is null then '없음 — Auth에 계정 먼저 만들 것'
            else '있음' end            as 상태,
       p.display_name,
       p.role
from (values
    ('haewoong150+setter1@gmail.com'),
    ('haewoong150+setter2@gmail.com'),
    ('haewoong150+player1@gmail.com'),
    ('haewoong150+player2@gmail.com'),
    ('haewoong150+player3@gmail.com')
  ) as v(email)
left join auth.users u  on lower(u.email) = lower(v.email)
left join qz_profiles p on p.user_id = u.id
order by v.email;
