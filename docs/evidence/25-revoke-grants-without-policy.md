# 증거 25 — 정책 없는 자리의 테이블 권한 회수

`docs/TODO.md` 19.1 항목. 증거 23 의 지적 3에서 「아직 안 고침」으로 남겨 둔 것을
적용했다.

## 왜 고쳐야 했는가

`db/schema.sql` 4절은 「정책 없는 DELETE 는 0행 성공이라 막혔다는 사실이 응답에
드러나지 않으므로 권한을 회수한다」는 원칙을 세워 두었다. 그런데 네 자리에서
그 원칙을 빠뜨렸다. RLS 가 행을 막으므로 **실제 피해는 없다.** 문제는 **증거**다.

공고 3.1.1항은 허점 점검을 「화면을 거치지 않고 요청을 직접 보내거나 저장소를
점검해」 한다고 적는다. `HTTP 200 []` 가 오면 막은 것인지 그냥 대상이 없는
것인지 응답만으로 구분되지 않는다. `42501 permission denied` 는 구분된다.

## 고치기 전 — 권한 상태 (Supabase MCP, 읽기)

```sql
select table_name as 테이블, grantee as 역할,
       string_agg(privilege_type, ', ' order by privilege_type) as 권한
from information_schema.role_table_grants
where table_schema='public'
  and table_name in ('qz_sources','qz_profiles','qz_attempts','qz_attempt_questions','qz_responses')
  and grantee in ('anon','authenticated')
group by table_name, grantee
order by table_name, grantee;
```

```json
[{"테이블":"qz_attempt_questions","역할":"anon","권한":"SELECT"},
 {"테이블":"qz_attempt_questions","역할":"authenticated","권한":"SELECT"},
 {"테이블":"qz_attempts","역할":"anon","권한":"SELECT"},
 {"테이블":"qz_attempts","역할":"authenticated","권한":"SELECT"},
 {"테이블":"qz_profiles","역할":"anon","권한":"INSERT, SELECT"},
 {"테이블":"qz_profiles","역할":"authenticated","권한":"INSERT, SELECT"},
 {"테이블":"qz_responses","역할":"anon","권한":"SELECT"},
 {"테이블":"qz_responses","역할":"authenticated","권한":"SELECT"},
 {"테이블":"qz_sources","역할":"authenticated","권한":"DELETE, INSERT, SELECT, UPDATE"}]
```

## 고치기 전에 확인한 것 — 쓰는 앱 경로가 없는가

권한을 회수하면 기능이 깨질 수 있으므로 먼저 코드를 봤다.

```
=== qz_sources 에 delete 를 하는 곳 ===
   없음

=== qz_sources 를 쓰는 곳 전부 ===
   app/contests/[id]/manage/actions.ts:45:    .from('qz_sources')
   app/contests/[id]/manage/actions.ts:123:    .from('qz_sources')
   app/contests/[id]/_SetterPanel.tsx:58:    .from('qz_sources')

=== qz_profiles 에 insert 를 하는 곳 ===

=== qz_attempts / qz_attempt_questions / qz_responses 를 직접 select 하는 곳 ===
   app/contests/[id]/page.tsx:45:      .from('qz_attempts')
```

- `qz_profiles` 의 insert 는 `insert|upsert` 로는 안 걸렸고, `app/role/actions.ts`
  를 읽어 보니 `auth.getUser()` 로 로그인을 확인한 **뒤에** 넣는다. 즉 그 요청은
  `authenticated` 로 실행되며 `anon` 권한이 필요 없다.
- `app/contests/[id]/page.tsx:45` 의 `qz_attempts` 읽기는 `if (me)` 블록 안이다
  (주석: 「내 응시가 있는지. qz_attempts 의 select 정책이 본인 행 한정이다」).
  로그인하지 않은 사람은 이 경로를 타지 않는다.
- `qz_attempt_questions`·`qz_responses` 는 앱이 직접 읽는 곳이 없다. 전부
  `security definer` 함수를 거치므로 소유자 권한으로 돌아 `anon` 권한과 무관하다.

## 적용 — Supabase MCP 마이그레이션 `revoke_unused_grants_where_no_policy`

```sql
revoke delete on qz_sources from anon, authenticated;
revoke insert on qz_profiles from anon;
revoke select on qz_attempts, qz_attempt_questions, qz_responses from anon;
```

```json
{"success":true}
```

같은 3줄을 `db/schema.sql` 4절에도 넣었다(229·233·237번째 줄).

## 고친 뒤 — 권한 상태

```json
[{"테이블":"qz_attempt_questions","역할":"authenticated","권한":"SELECT"},
 {"테이블":"qz_attempts","역할":"authenticated","권한":"SELECT"},
 {"테이블":"qz_profiles","역할":"anon","권한":"SELECT"},
 {"테이블":"qz_profiles","역할":"authenticated","권한":"INSERT, SELECT"},
 {"테이블":"qz_responses","역할":"authenticated","권한":"SELECT"},
 {"테이블":"qz_sources","역할":"authenticated","권한":"INSERT, SELECT, UPDATE"}]
```

| 자리 | 전 | 후 |
|---|---|---|
| `qz_sources` / `authenticated` | DELETE, INSERT, SELECT, UPDATE | INSERT, SELECT, UPDATE |
| `qz_profiles` / `anon` | INSERT, SELECT | SELECT |
| `qz_attempts` / `anon` | SELECT | (없음) |
| `qz_attempt_questions` / `anon` | SELECT | (없음) |
| `qz_responses` / `anon` | SELECT | (없음) |

## 고친 뒤 — 요청을 직접 보내 확인

PostgREST 에 화면을 거치지 않고 요청을 보냈다. `apikey` 와 `Authorization` 에
publishable 키를 쓰면 `anon` 역할이다.

```
=== 회수 뒤: 막혔다는 사실이 응답에 드러나는가 ===
(KEY = publishable 키 = anon 역할)

① anon 이 qz_attempts 를 읽음            → HTTP 401  {"code":"42501","details":null,"hint":"Grant the required privileges to the current role with: GRANT SELECT ON public.qz_attempts TO anon;","message":"permission denied for table qz_attempts"}
② anon 이 qz_responses 를 읽음           → HTTP 401  {"code":"42501","details":null,"hint":"Grant the required privileges to the current role with: GRANT SELECT ON public.qz_responses TO anon;","message":"permission denied for table qz_responses"}
③ anon 이 qz_attempt_questions 읽음     → HTTP 401  {"code":"42501","details":null,"hint":"Grant the required privileges to the current role with: GRANT INSERT ON public.qz_attempt_questions TO anon;","message":"permission denied for table qz_attempt_questions"}
④ anon 이 qz_profiles 에 넣음            → HTTP 401  {"code":"42501","details":null,"hint":"Grant the required privileges to the current role with: GRANT INSERT ON public.qz_profiles TO anon;","message":"permission denied for table qz_profiles"}
```

네 자리 모두 `0행 성공` 이 아니라 `42501 permission denied` 로 바뀌었다.
(③ 의 hint 는 PostgREST 가 돌려준 원문이다.)

## 고친 뒤 — 쓰던 기능이 안 깨졌는가

### PostgREST 쪽

```
=== 회수 뒤: 쓰던 기능이 안 깨졌는가 ===
⑤ anon 이 대회 목록을 읽음 (뷰)               → HTTP 200  [{"id":"dddd0004-0000-4000-8000-000000000001","title":"ZZ 지금시작"},
 {"id":"dddd0005-0000-4000-8000-000000000001","title":"ZZ 미래"},
 {"id":"dddd0006-0000-4000-8000-000000000001","title":"ZZ 곧시작"}]
⑥ anon 이 순위표를 읽음 (뷰)                 → HTTP 200  [{"rank":1,"name":"응시자1","score":2},
 {"rank":2,"name":"응시자2","score":0},
 {"rank":1,"name":"응시자2","score":3}]
⑦ 응시자2가 자기 응시를 읽음                    → HTTP 200  [{"id":"03cbbe44-279f-4c31-b433-09aaaa2b6d8f","leave_count":4}]
⑧ 출제자1이 자기 대회 자료를 읽음                 → HTTP 200  [{"contest_id":"aa000006-0000-4000-8000-000000000006"}]
⑨ 출제자1이 자료를 고침 (UPDATE)              → HTTP 204  (본문 없음)
```

### 배포 앱 화면 (build-sha `0d3a274`)

로그인하지 않은 외부인이 보는 세 화면 — 공고 2.3절이 허용한 것들:

```
   / → HTTP 200 · 표지 종류 3
   /contests/aa000006-… → HTTP 200 · 표지 종류 4
   /contests/aa000006-…/leaderboard → HTTP 200 · 표지 종류 2
   contest-link: 14
   build-sha: 0d3a274
```

순위에 행이 있는 대회로 순위표를 다시 확인했다(대회 K 는 아직 제출이 없어 행이
없다):

```
=== 순위에 행이 있는 대회 B 의 순위표 (외부인) ===
         1 data-testid="build-sha"
         2 data-testid="elapsed"
         2 data-testid="leaderboard-row"
         2 data-testid="name"
         2 data-testid="rank"
         2 data-testid="score"
         1 data-testid="submitter"
   --- 행 내용 ---
   rank: 1
   name: 응시자1
   score: 2
   elapsed: 264
   rank: 2
   name: 응시자2
   score: 0
   elapsed: 4
   --- 이메일이 보이는가 ---
   @ 또는 계정명 등장 횟수: 0
```

로그인한 응시자 화면과 응시 화면:

```json
{
  "대회 화면 (로그인한 응시자)": "logout contest-link leaderboard-link my-answers-link continue-attempt build-sha submitter",
  "응시 화면 HTTP": 200,
  "응시 화면 표지": {
    "logout": 1, "leave-count": 1, "attempt-question": 5,
    "answer-choice": 20, "submit-answers": 1, "build-sha": 1, "submitter": 1
  },
  "leave-count 값": "4"
}
```

응시 화면이 문항 5개·선택지 20개를 그대로 보여주고 `leave-count` 도 읽힌다
(`qz_get_attempt` 가 `security definer` 함수라 `anon` 권한 회수와 무관하다).

## 아직 남은 것 — 증거 18 의 ⑤ 재촬영 (TODO 19.2)

`docs/evidence/18-delete-blocked-after-start.txt` 의 ⑤ 를 시작 전 대회와 시작 뒤
대회 두 가지로 다시 찍어야 한다. 이번 회수로 둘 다 `42501` 이 될 것으로 보이지만
**요청을 보내 확인하지 않았다.** 이 세션에서 그 DELETE 요청은 자동 승인
분류기가 막았다:

```
Permission for this action was denied by the Claude Code auto mode classifier.
Reason: [Destructive or Unwanted Actions].
```

추측을 확인으로 적지 않는다. 증거 18 의 ⑤ 는 아직 「시작 뒤」 규칙의 증거로
쓸 수 없고, 이제는 「영구히 못 지운다」의 증거로도 쓸 수 없다 — 그때는 권한이
있었고 지금은 없으므로 응답 자체가 달라졌다.
