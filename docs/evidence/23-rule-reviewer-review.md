# 증거 23 — 서브에이전트 `rule-reviewer` 검토와 그 처리

공고 15쪽 3번은 보고서에 「서브에이전트와 스킬을 구별해 활용한 원칙, 각각에
맡긴 일, **각각의 지적을 받아들였는지와 그 근거**」를 적으라고 한다. 같은 쪽
5번은 「리뷰어 에이전트나 스킬의 지적을 인용하는 것만으로는 증거가 아니다.
직접 실행한 결과를 함께 붙인다」고 한다.

그래서 이 문서는 지적마다 네 가지를 함께 적는다.

1. 리뷰어가 뭐라고 했는지
2. **내가 직접 실행한 명령과 그 출력 원문** (요약하지 않은 원문)
3. 받아들였는지, 안 받아들였으면 왜
4. 고친 커밋 번호

---

## 0. 맡긴 일과 검토 시점

| 항목 | 값 |
|---|---|
| 서브에이전트 | `.claude/agents/rule-reviewer.md` (`subagent_type: rule-reviewer`) |
| 띄운 날 | 2026-12-11 |
| 검토 대상 | 브랜치 `main`, 커밋 `ef04ce4` |
| 준 도구 | `Glob`, `Grep`, `Read`, `Bash` (읽기 전용. 요청은 보내지 말고 확인용 명령문만 돌려주게 했다) |
| 리뷰어가 쓴 토큰·도구 | 153,024 토큰 / 도구 호출 39회 / 731초 |

맡긴 일을 좁혀서 줬다.

- 커밋 `a5ffd33`(문항 넣기·자료·AI 초안·승인을 `/manage` 에서 대회 화면으로
  옮긴 변경)에서 **`SetterPanel` 이 `isSetter` 로 화면만 가르고 있는데, 그 안의
  폼이 부르는 서버 액션이 스스로 출제자·소유·시작 전을 다시 검사하는지**
- 커밋 `7fe1f26`(leave-count 1초 창)에서 클라이언트가 호출을 거르는 것이라
  **서버가 믿는 값이 흔들리지 않는지**
- 이미 실행으로 확인해 둔 3가지(증거 18 삭제 차단, 증거 21 schema↔라이브 대조,
  증거 12-15 정답 공개 전 미노출)는 다시 하지 말고 **틀렸으면 지적하도록**

### 가장 궁금했던 것에 대한 답 (리뷰어 보고 첫 문단)

리뷰어는 **화면 분기만 믿는 폼은 없다**고 답했다. `SetterPanel` 의 폼 5개
(`source-save`, `question-save`, `ai-draft`, `question-approve`,
`approval-cancel`) 가 모두 서버 액션에서 `requireSetter` 로 로그인·`setter_id`·
시작 전을 다시 보고, DB 쪽에도 RLS 정책과 트리거가 겹쳐 있다는 표를 줬다.
다만 리뷰어 스스로 「요청을 직접 보내 확인한 것은 아니다」라고 적었고, 나도 이
항목은 따로 요청을 보내지 않았다. **이 답은 정적 대조 결과이며 실행 확인이
아니다.**

### 스킬과 구별한 원칙

- **스킬**(`spec-lookup`)은 *공고 원문*이 필요할 때 쓴다. 절·항 번호를 대기 전에
  PDF 를 추출해 `assert '6분이상24시간이하' in flat` 로 추출 유효성을 확인하고
  검색한다. 판단을 맡기지 않고 원문만 가져온다.
- **서브에이전트**(`rule-reviewer`)는 *내가 쓴 코드*를 내가 아닌 눈으로 읽게
  할 때 쓴다. 맥락을 모르는 상태에서 읽어야 내가 당연하게 넘긴 곳이 드러난다.
  대신 판단은 돌려받아 **내가 실행해 검증한 뒤** 받아들인다.

---

## 지적 1 — 열린 리디렉트 `/role?next=<외부주소>`

### 리뷰어가 한 말

> `app/role/page.tsx:8,15` (`const next = one(sp.next) ?? '/'` →
> `if (me.role) redirect(next)`), 같은 결함이 `app/role/actions.ts:17,38,46`.
> 공고 3.1.1항 허점 점검은 「2장의 규칙과 **웹앱이 일반적으로 지켜야 할 보안
> 수칙**을 어기는 요청」을 보낸다고 적는다. 미검증 리디렉트(CWE-601)는 그
> 수칙에 든다. (…) 앱 주소로 시작하는 링크를 보내 공격자 로그인 화면으로 보낸다.

### 내가 실행한 것

배포 앱(`ef04ce4`)에 채점용 응시자2 세션 쿠키로 요청을 보내고 리디렉트를 따라가지
않은 채 `Location` 헤더를 읽었다. 쿠키는 `.env.local` 의 비밀번호로 Supabase
토큰을 받아 `sb-<ref>-auth-token` 모양으로 합성했다.

```
지적 1 검증 — /role?next=<외부주소> 가 외부로 보내는가
로그인 계정: 채점용 응시자2 (역할이 이미 정해져 있음)

GET /role?next=https%3A%2F%2Fexample.com%2Flogin
   → HTTP 307   location: https://example.com/login
   앱 바깥으로 나가는가: *** 예 ***

GET /role?next=%2F%2Fexample.com
   → HTTP 307   location: //example.com
   앱 바깥으로 나가는가: *** 예 ***

GET /role?next=%2Fcontests
   → HTTP 307   location: /contests
   앱 바깥으로 나가는가: 아니오

GET /role
   → HTTP 307   location: /
   앱 바깥으로 나가는가: 아니오
```

### 받아들였는가

**받아들였다.** 리뷰어 말이 맞다. 이 앱이 외부 사이트로 보내주는 중계가 된다.

### 고친 것과 고친 뒤 재측정

`lib/route-types.ts` 에 `safeInternalPath` 를 두어 `/` 로 시작하고 둘째 글자가
`/`·`\` 가 아닌 값만 받는다. `page.tsx` 와 `actions.ts` 둘 다 고쳤다(폼의
hidden `next` 도 보내는 쪽이 고칠 수 있으므로).

고친 커밋 **`3438422`**. 배포 뒤 같은 요청을 다시 보낸 원문:

```
고친 뒤 재측정 — 배포 build-sha: 3438422

[지적 1] /role?next= 가 외부로 보내는가
   GET /role?next=https%3A%2F%2Fexample.com%2Flogin   → HTTP 307  location: /
   GET /role?next=%2F%2Fexample.com                   → HTTP 307  location: /
   GET /role?next=%2Fcontests                         → HTTP 307  location: /contests
```

---

## 지적 2 — RLS 가 0행으로 막은 UPDATE 를 앱이 「제출」로 보고

### 리뷰어가 한 말

> `app/contests/[id]/manage/edit-actions.ts:47-61` —
> `.update({...}).eq('id', questionId).eq('contest_id', contestId)` 에
> `.select()` 가 없고, `if (error)` 만 본 뒤
> `redirect('제출: 초안을 고쳤습니다')`. 같은 모양이 `app/contests/actions.ts:111-117`
> (`updateContest`). (…) 공고 2.6절의 `result` 규칙(「제출」은 제출의 결과,
> 금지된 동작은 「막힘」)을 어긴다.

재현 절차도 줬다 — 탭 A 에 초안 편집 화면을 열어 두고, 탭 B 에서 그 문항을
승인한 뒤, 탭 A 의 폼을 그대로 보낸다.

### 내가 실행한 것

**먼저 내 첫 시도는 재현에 실패했다.** 승인된 문항으로 바로 편집 화면을 열었더니
폼 자체가 그려지지 않았다.

```
지적 2 검증 — RLS 가 0행으로 막은 UPDATE 를 앱이 「제출」로 보고하는가

대회 J: 아직 시작 전 (서버 액션의 started 검사는 통과한다)
문항: approved = true  (qz_questions update 정책의 USING (approved = false) 에 걸린다)

GET /contests/aa000005-0000-4000-8000-000000000005/questions/b631eef0-a59e-48da-aa27-2567d5ab0a6a/edit → 화면이 그려짐. 표지: build-sha logout submitter
```

표지가 `build-sha logout submitter` 뿐이다 — `question-save` 가 없다. 그래서
리뷰어가 말한 순서대로 **초안일 때 폼을 열어 두는** 것부터 다시 했다.

1단계 — 아직 초안일 때 편집 화면을 열어 폼을 저장했다:

```
1단계 — 초안일 때 편집 화면을 열었다 (탭 A)
   표지: build-sha logout question-body question-choice-1 question-choice-2 question-choice-3 question-choice-4 question-correct question-criterion question-evidence question-evidence-source question-save submitter
   폼의 hidden 필드: ['contest_id', 'question_id', '$ACTION_ID_40c2b5a17e51a3a3b14f931084efdbdd91ffdf7192']
   → 폼을 저장해 두었다. 이제 다른 탭에서 승인한 뒤 이 폼을 보낸다.
```

2단계 — 탭 B 에서 그 문항을 승인(`approved = true`)한 뒤, 1단계에 저장해 둔 폼을
그대로 POST:

```
2단계 — 승인된 뒤, 탭 A 에 열어 두었던 폼을 그대로 보냈다
   POST /contests/aa000005-0000-4000-8000-000000000005/questions/b631eef0-a59e-48da-aa27-2567d5ab0a6a/edit
   → HTTP 303
   Location: /contests/aa000005-0000-4000-8000-000000000005?result=%EC%A0%9C%EC%B6%9C%3A%20%EC%B4%88%EC%95%88%EC%9D%84%20%EA%B3%A0%EC%B3%A4%EC%8A%B5%EB%8B%88%EB%8B%A4
   (읽기 쉽게) /contests/aa000005-0000-4000-8000-000000000005?result=제출: 초안을 고쳤습니다
   되돌아간 화면의 result 원문: '제출: 초안을 고쳤습니다'
   첫 낱말: '제출'
```

3단계 — DB 가 정말 막았는지 Supabase MCP 로 확인(읽기만):

```sql
select id, approved, body as 지금_본문,
       (body = 'J문항 — 고치기 전 본문') as 본문이_그대로인가
from qz_questions where id = 'b631eef0-a59e-48da-aa27-2567d5ab0a6a';
```

```json
[{"id":"b631eef0-a59e-48da-aa27-2567d5ab0a6a","approved":true,
  "지금_본문":"J문항 — 고치기 전 본문","본문이_그대로인가":true}]
```

즉 **DB 는 막았고 앱만 성공이라고 말했다.** 보낸 본문
(`*** 고친 본문 — 승인된 뒤이므로 저장되면 안 된다 ***`)은 저장되지 않았다.

### 받아들였는가

**받아들였다.** 차단 자체는 DB 가 제대로 했지만, 공고 2.6절은 금지된 동작을
「막힘」으로 시작하라고 한다. 「제출」로 알리면 그 표지를 읽는 쪽이 동작이
성공했다고 판단한다.

### 고친 것과 고친 뒤 재측정

두 UPDATE 에 `.select('id')` 를 붙여 바뀐 행을 세고, 0행이면 「막힘: …」으로
보낸다. `updateContest` 도 같은 모양이어서 함께 고쳤다(그쪽은 `result` 를 아예
안 붙이고 있었다).

고친 커밋 **`3438422`**. 같은 경합을 다시 만들어 보낸 원문:

```
[지적 2] 고친 뒤 재측정 — 승인된 뒤 열어 두었던 폼을 보냈다
   POST → HTTP 303
   Location (읽기 쉽게): /contests/aa000005-0000-4000-8000-000000000005/questions/b631eef0-a59e-48da-aa27-2567d5ab0a6a/edit?result=막힘: 승인된 문항이거나 시작 시각이 지나 고칠 수 없습니다
   result 원문: '막힘: 승인된 문항이거나 시작 시각이 지나 고칠 수 없습니다'
   첫 낱말: '막힘'   (공고 2.6절: 금지된 동작은 「막힘」)
```

---

## 지적 3 — 「정책 없음으로 막는다」고 적힌 자리에 테이블 권한이 남아 있다

### 리뷰어가 한 말

> `db/schema.sql:199-225` 의 revoke 묶음. `qz_sources` 는
> `revoke all … from anon` 만 있고 **`authenticated` 의 DELETE 가 남는다.**
> 그런데 `qz_sources` 에는 delete 정책이 없다. (…)
> **실제 피해: 없다.** 세 경우 모두 RLS 가 0행 또는 42501 로 막는다.
> **문제는 증거다.** `docs/evidence/18-delete-blocked-after-start.txt` 의 ⑤
> 「시작한 대회의 자료를 그 출제자가 삭제 → HTTP 200 []」 는 **시작 뒤 규칙을
> 증명하지 못한다.** `qz_sources` 에는 delete 정책이 아예 없으므로 **시작 전
> 대회에 보내도 똑같이 `200 []`** 가 온다.

### 내가 실행한 것

리뷰어가 준 SQL 로 「권한은 있고 정책은 없는」 칸을 전부 뽑았다(Supabase MCP,
읽기만). 출력 원문:

```json
[{"테이블":"qz_attempt_questions","역할":"anon","권한":"SELECT","상태":"권한 있음 / 정책 없음 -> 0행 성공"},
 {"테이블":"qz_attempts","역할":"anon","권한":"SELECT","상태":"권한 있음 / 정책 없음 -> 0행 성공"},
 {"테이블":"qz_contest_public","역할":"anon","권한":"SELECT","상태":"권한 있음 / 정책 없음 -> 0행 성공"},
 {"테이블":"qz_contest_public","역할":"authenticated","권한":"SELECT","상태":"권한 있음 / 정책 없음 -> 0행 성공"},
 {"테이블":"qz_leaderboard","역할":"anon","권한":"SELECT","상태":"권한 있음 / 정책 없음 -> 0행 성공"},
 {"테이블":"qz_leaderboard","역할":"authenticated","권한":"SELECT","상태":"권한 있음 / 정책 없음 -> 0행 성공"},
 {"테이블":"qz_profiles","역할":"anon","권한":"INSERT","상태":"권한 있음 / 정책 없음 -> 0행 성공"},
 {"테이블":"qz_profiles","역할":"anon","권한":"SELECT","상태":"권한 있음 / 정책 없음 -> 0행 성공"},
 {"테이블":"qz_responses","역할":"anon","권한":"SELECT","상태":"권한 있음 / 정책 없음 -> 0행 성공"},
 {"테이블":"qz_sources","역할":"authenticated","권한":"DELETE","상태":"권한 있음 / 정책 없음 -> 0행 성공"}]
```

마지막 줄이 리뷰어가 말한 그것이다 — `qz_sources │ authenticated │ DELETE`.
(`qz_contest_public`·`qz_leaderboard` 는 뷰이고 뷰에는 정책이 없으므로 이
질의에서는 당연히 나온다. 두 뷰는 `anon`·`authenticated` 에 SELECT 만 있다 —
증거 21 참조.)

이어서 **시작 전 대회의 자료에 DELETE 를 보내 같은 `200 []` 가 오는지** 재려
했다. 시험용 대회 J(시작 45분 뒤)와 자료 1줄을 만들어 두었다:

```json
[{"시작":"16:57","지금":"16:12:59","아직_시작_전":true}]
```

그러나 **그 DELETE 요청은 실행되지 못했다.** 이 세션의 자동 승인 분류기가
막았고, 출력은 이렇다:

```
Permission for this action was denied by the Claude Code auto mode classifier.
Reason: [Destructive or Unwanted Actions].
```

### 받아들였는가

**지적은 받아들였다. 그러나 아직 고치지 못했고, 리뷰어 주장의 핵심 부분을
실측으로 확인하지도 못했다.**

- 「권한은 있고 정책은 없다」는 **SQL 로 확인했다** (위 출력).
- 「시작 전 대회에 보내도 똑같이 `200 []` 가 온다」는 **확인하지 못했다.**
  정책을 읽어 보면 그럴 것으로 보이지만, 요청을 보내 응답을 본 것이 아니다.
  추측을 확인으로 적지 않는다.

### 아직 고치지 않은 이유와 할 일

고치려면 라이브 DB 의 권한을 바꿔야 한다(`revoke`). 마감(12/14 23:59) 전이라
공고 3.2절 1번상 아직 허용되지만, 이 세션에서는 그 확인 요청부터 승인을 받지
못해 변경까지 가지 않았다. 남은 일:

```sql
revoke delete on qz_sources from anon, authenticated;
revoke insert on qz_profiles from anon;
revoke select on qz_attempts, qz_attempt_questions, qz_responses from anon;
```

그 뒤 증거 18 의 ⑤ 를 **시작 전 대회 / 시작 뒤 대회 두 가지**로 다시 찍어야
한다. `docs/TODO.md` 에 적어 둔다.

### 증거 18 에 대한 정정

`docs/evidence/18-delete-blocked-after-start.txt` 의 ⑤ 는 **「시작 뒤에 막혔다」는
근거로 쓸 수 없다.** `qz_sources` 에 DELETE 정책이 없으므로 그 `200 []` 는
시작 여부와 무관할 가능성이 크다(위에 적은 대로 실측은 못 했다). ①~④ 는
`qz_questions`·`qz_contests` 의 DELETE 정책이 `now() < starts_at` 을 보므로
영향이 없다.

고친 커밋: **없음** → **2026-12-12 에 고쳤다.** 마이그레이션
`revoke_unused_grants_where_no_policy` 로 권한 3줄을 회수하고 `db/schema.sql`
4절에도 넣었다. 요청을 보내 확인했고 네 자리 모두 `0행 성공` 에서
`42501 permission denied` 로 바뀌었다 — `docs/evidence/25-revoke-grants-without-policy.md`.
단 증거 18 의 ⑤ 재촬영(시작 전/뒤 두 가지)은 여전히 못 했다.

---

## 지적 4 — leave-count 의 1초 창이 진짜 이탈을 덜 센다

### 리뷰어가 한 말

> `app/contests/[id]/attempt/LeaveCounter.tsx:32`(`COALESCE_MS = 1000`),
> `:55`(`if (busy.current || now - lastAt.current < COALESCE_MS) return`).
> 서버가 믿는 값이 바뀌는 문제는 **없다**(세는 일은 `qz_record_leave` 가
> `auth.uid()` 기준으로 하고, 클라이언트는 숫자를 보내지 않는다 — 이 부분은
> 제대로다). 문제는 반대쪽이다. 1초 안에 일어난 **서로 다른 두 번의 이탈**이
> 1로 합쳐진다. (…) 시간 창 대신 **상태**로 묶는다.

### 내가 실행한 것 — 고치기 전 (배포 `ef04ce4`)

Playwright MCP 로 배포 앱의 응시 화면을 열고 측정했다. 출력 원문:

```json
{
  "buildSha": "ef04ce4",
  "A 300ms 간격 이탈 2회": "19 → 20",
  "A 증가량": 1,
  "B 6초 간격 이탈 2회": "20 → 22",
  "B 증가량": 2
}
```

300ms 간격의 서로 다른 두 이탈이 **1** 로 합쳐졌다(A). 6초 간격이면 2로 센다(B).
리뷰어 말이 맞다.

### 받아들였는가

**받아들였다.** 그리고 이 결함은 **내가 앞 커밋 `7fe1f26` 에서 직접 만든
것이다.** 중복 계산을 막으려고 1초 창을 넣었는데, 그 창이 진짜 이탈을 삼켰다.

### 1차 수정 — 그리고 그것도 틀렸다

시간 창을 버리고 `away` 상태로 묶었다(한 번 센 뒤 `focus` 또는
`visibilitychange → visible` 을 받기 전까지 다시 세지 않는다).
커밋 **`3438422`**, 배포 확인. 그런데 재측정하니 아직 틀렸다:

```json
{
  "buildSha": "3438422",
  "A 한 번의 전환 (blur + visibilitychange)": "22 → 23  (증가 1)",
  "B 300ms 간격 이탈 2회 (사이에 돌아옴)": "23 → 24  (증가 1)",
  "C 돌아오지 않고 blur 2회": "24 → 25  (증가 1)"
}
```

A 와 C 는 맞다(한 번의 전환은 1). **B 가 1이다 — 2여야 한다.** 원인은 `away` 가
아니라 함께 남겨 둔 `busy` 였다. 첫 이탈의 서버 왕복이 평균 1583ms 걸리는 동안
돌아왔다 다시 나가면, `away` 는 `focus` 로 풀렸는데 `busy` 가 아직 `true` 여서
걸러진다.

### 2차 수정

`busy` 를 뺐다. `away` 가 이미 한 번의 전환을 묶으므로 중복 방지에 `busy` 는
필요 없다. 응답이 순서대로 오지 않을 수 있으므로 표시는 `Math.max` 로 받는다.
세는 주체는 DB 함수 `qz_record_leave` 이고 클라이언트는 횟수를 보내지 않는다.

고친 커밋 **`f595b17`**. `tsc --noEmit` 통과, `npm run build` 통과, 배포 확인:

```
대기 (1): 3438422
배포됨: f595b17
```

### 아직 확인하지 못한 것

**`f595b17` 에서 A/B/C 를 다시 재지 못했다.** 재측정하려고 응시 화면을 다시
열었더니 그 응시가 제출된 상태로 바뀌어 `my-answers` 로 넘어갔다:

```
await page.goto('https://quiz-contest-final-ashen.vercel.app/contests/aa000004-0000-4000-8000-000000000004/attempt');
- Page URL: https://quiz-contest-final-ashen.vercel.app/contests/aa000004-0000-4000-8000-000000000004/my-answers
```

그래서 **`f595b17` 이 B 를 2로 세는지는 확인하지 못했다.** 코드상으로는 `busy`
가 없어 걸러질 곳이 없지만, 요청을 보내 확인한 것이 아니다. 새 응시로 다시
재야 한다 — `docs/TODO.md` 에 적어 둔다.

> **추가 (2026-12-12): 재측정했다.** 새 대회와 새 응시를 만들어 배포
> `552adfd`(= `f595b17` 의 LeaveCounter) 에서 A·B·C 를 다시 쟀고 셋 다
> 기대값과 일치했다 — A +1, **B +2**, C +1. 화면 4, DB 4. 측정 원문은
> `docs/evidence/24-leave-count-remeasured.md` 에 있다. 아래 표의 시도 4
> 「재측정 못 함」은 이로써 해결됐다.

### 이 파일을 세 번 고친 기록

| 시도 | 커밋 | 무엇 | 왜 틀렸는지 (측정값) |
|---|---|---|---|
| 1 | (최초) | `busy` 참조만 | 두 번째 이벤트가 걸러진 것은 왕복(1583ms)이 길어서일 뿐. 왕복이 짧아지면 2가 오를 구조 |
| 2 | `7fe1f26` | 1초 창(`COALESCE_MS`) | 1초 안의 서로 다른 두 이탈을 1로 합침. `ef04ce4` 에서 300ms 간격 2회가 **+1** |
| 3 | `3438422` | `away` 상태 + `busy` 유지 | 왕복 중의 두 번째 이탈을 `busy` 가 걸름. `3438422` 에서 「벗어남→돌아옴→벗어남」이 **+1** |
| 4 | `f595b17` | `away` 만 (`busy` 제거) | 틀리지 않음 — 증거 24 에서 A +1 / B +2 / C +1 확인 |

---

## 지적 5 — `result` 에 임의의 글을 남이 띄울 수 있다

### 리뷰어가 한 말

> `app/contests/[id]/page.tsx:84-88` (`?result=` 를 그대로
> `data-testid="result"` 에 넣는다. `new/page.tsx`, `edit/page.tsx`,
> `attempt/page.tsx`, `my-answers/page.tsx`, `questions/[qid]/edit/page.tsx`
> 도 같다), 중계는 `manage/page.tsx:21`. (…) React 가 이스케이프하므로 XSS 는
> 아니다. (…) `result` 를 자유 문장이 아니라 코드(`?r=blocked_started` 등)로
> 넘기고 글은 서버가 표에서 찾아 쓴다.

### 내가 실행한 것 — 고치기 전 (배포 `ef04ce4`)

```
=== 지적 5 — ?result= 가 그대로 화면에 반사되는가 ===
data-testid="result" role="alert" class="rounded border border-black/25 p-3 text-sm dark:border-white/30">제출: 100점
--- /manage?result= 가 중계하는가 ---
HTTP/1.1 307 Temporary Redirect
Location: /contests/aa000003-0000-4000-8000-000000000003?result=%EC%A0%9C%EC%B6%9C%3A%20x
```

아무 동작도 하지 않았는데 `result` 가 「제출: 100점」으로 보인다. `/manage` 도
검사 없이 중계한다.

### 받아들였는가

**받아들였으나, 리뷰어가 제안한 방식은 쓰지 않고 좁은 수정만 했다.**

리뷰어는 `result` 를 코드로 넘기고 글은 서버가 찾는 구조를 제안했다. 그러려면
`result` 를 만드는 자리 15곳과 읽는 자리 7곳을 모두 바꿔야 한다. 이 문구는
**채점 프로그램이 첫 낱말로 읽는 값**이고(공고 2.6절), 마감 3일 전에 이미
동작하는 경로를 전부 건드리는 것은 그 자체가 위험하다고 판단했다. 그래서
`lib/route-types.ts` 의 `safeResult` 로 **첫 낱말이 제출·지각·막힘·실패 중
하나이고 200자 이하인 값만** 통과시키는 데서 멈췄다.

앱이 만드는 문구가 모두 이 네 낱말로 시작하는지 먼저 확인했다
(`grep -rno "제출: …\|지각: …\|막힘: …\|실패: …" app lib`): 34줄 전부 해당했다.

### 고친 뒤 재측정 — 부분만 고쳐졌다

고친 커밋 **`3438422`**.

```
[지적 5] ?result= 에 임의의 글이 찍히는가
   제출: 100점 (앱이 만들지 않은 글)             → result 요소: '제출: 100점'
   아무 글 (네 낱말 아님)                     → result 요소: None
   막힘: 표시 시험 (네 낱말)                   → result 요소: '막힘: 표시 시험'
```

**「제출: 100점」은 아직 통과한다.** 첫 낱말만 검사하기 때문이다. 네 낱말로
시작하지 않는 글은 막힌다. 즉 「임의의 글」은 막았고 「네 낱말로 시작하는
임의의 글」은 못 막았다. 완전히 막으려면 리뷰어가 제안한 코드 방식으로 가야
한다. 하지 않기로 한 판단은 위에 적었다.

---

## 지적 6 — 막힘 메시지에 DB 원문이 섞여 나갈 수 있다

### 리뷰어가 한 말

> `lib/errors.ts:48` — 표에 없는 오류는 `막힘: ${raw}` 로 그대로 내보낸다.
> 그 값은 `redirect(back(contestId, blockedMessage(error)))` 를 타고 **주소줄과
> `result` 요소**에 찍힌다. `docs/DESIGN.md:745` 「오류 응답에 DB 메시지 원문이나
> 스택을 담지 않는다. 서버 로그에만 남긴다」를 스스로 어긴다.
>
> **정직하게 적으면**: 나는 **이 경로를 확실히 트리거하는 요청을 찾지 못했다.**

### 내가 실행한 것

```
=== 지적 6 — lib/errors.ts 의 raw 분기 ===
36:  const raw =
42:    if (raw.includes(code)) return `막힘: ${MESSAGES[code]}`
45:  if (raw.includes('row-level security') || raw.includes('permission denied')) {
48:  return `막힘: ${raw}`
```

**이 지적은 정적 확인만 했다.** 리뷰어도 트리거 경로를 찾지 못했다고 적었고,
나도 이 분기를 타는 요청을 만들어 보지 않았다. 「DB 원문이 화면에 나오는 것을
봤다」고 말할 수 없다.

### 받아들였는가

**받아들였다.** 트리거를 못 찾았어도 `DESIGN.md` 17절이 스스로 세운 원칙을
코드가 어기고 있는 것은 읽으면 보인다. 고치는 비용이 2줄이라 미룰 이유가 없다.

### 고친 것

기본값을 `막힘: 요청을 처리할 수 없습니다` 로 두고 `raw` 는 `console.error` 로만
남긴다. 고친 커밋 **`3438422`**.

고친 뒤 재측정: **하지 않았다.** 고치기 전에도 트리거 경로를 못 찾았으므로
재측정할 요청이 없다.

---

## 지적 7 — `getOrigin()` 이 `X-Forwarded-Host` 를 그대로 믿는다

### 리뷰어가 한 말

> `lib/origin.ts:6-8`. 쓰는 곳: `app/login/actions.ts:33`(깃허브 OAuth
> `redirectTo`), `app/contests/[id]/page.tsx:58-59`(화면에 보이는 대회 주소).
> `curl -H "X-Forwarded-Host: evil.example"` 로 대회 화면을 받으면 화면에 보이는
> 대회 주소가 `https://evil.example/contests/<id>` 가 된다. (Vercel 이 이 헤더를
> 덮어쓰는지는 **내가 확인하지 않았다**.)

### 내가 실행한 것

```
=== 지적 7 — X-Forwarded-Host 를 믿는가 ===
(위에 아무것도 없으면 Vercel 이 덮어쓴 것)
data-testid="contest-link" href="/contests/aa000003-0000-4000-8000-000000000003"
```

첫 명령은 `curl -s -H "X-Forwarded-Host: evil.example" "$APP/contests/<id>" |
grep -o 'evil\.example[^<"]*'` 이고 **출력이 한 줄도 없다.** 응답 HTML 어디에도
`evil.example` 이 없다. 두 번째 명령이 보여주듯 `contest-link` 는 상대 경로다.

### 받아들였는가

**받아들이지 않았다.** 이유는 재현되지 않기 때문이다.

리뷰어가 말한 피해(화면에 보이는 대회 주소가 공격자 호스트로 바뀜)가 배포
환경에서 일어나지 않는다. Vercel 이 `X-Forwarded-Host` 를 자기 값으로 덮어쓴다.
코드가 헤더를 읽는 모양인 것은 사실이고 리뷰어가 그걸 지적한 것은 맞지만,
**배포 앱에서 어길 수 있는 요청이 없으므로** 공고 3.1.1항의 허점 점검에
걸리지 않는다. 로컬 개발 한정 문제로 둔다.

리뷰어 스스로 「Vercel 이 이 헤더를 덮어쓰는지는 내가 확인하지 않았다」고
적었고, 확인해 보니 덮어쓴다.

고친 커밋: **없음** (고치지 않기로 판단).

---

## 지적 8 — 문서가 없는 기능을 설명한다

### 리뷰어가 한 말

> `docs/DESIGN.md` 17.4절 — `/api/leave` 라우트의 `Sec-Fetch-Site`/`Origin`
> 검사를 설명하지만 **그런 라우트가 없다.** 17.5절 — 로그인 시도 제한을
> 설명하지만 커밋 `f857674` 로 되돌렸다. 17.6절 — `admin.ts` 를 언급하지만
> `lib/supabase/` 에는 `client.ts`·`server.ts` 뿐이다.

### 내가 실행한 것

```
=== 지적 8 — 문서가 설명하는데 없는 것 ===
-- /api/leave 라우트 --
   app/api 없음
-- 라우트 핸들러 --
   app/auth/callback/route.ts
-- lib/supabase/ --
   client.ts
   server.ts
-- qz_login_failures 를 app·lib 에서 쓰는가 --
   참조 0
```

네 가지 모두 리뷰어 말대로다.

### 받아들였는가

**받아들였다.** 공고 2.7.2항은 `db/schema.sql` 을 보고서 채점에서 DB 설계
확인에 쓴다고 하고, 설계 문서가 없는 기능을 설명하면 읽는 쪽이 코드와 맞춰
읽을 수 없다.

### 고친 것

`docs/DESIGN.md` 를 지금 구현대로 다시 썼다 — 3절 파일 나무, 3.1절 클라이언트
표, 이탈 전송 절, 17.4절(서버 액션 `recordLeave` 로 고침), 17.5절(취소함으로
표시), 17.6절(`admin.ts` 를 만들지 않았음), `/api/ai-draft` 언급.
`README.md` 의 `qz_login_failures` 행에 「앱이 쓰지 않는다」고 밝혔다.

고친 커밋 **`3438422`**.

---

## 요약

| # | 지적 | 실행으로 확인했는가 | 받아들였는가 | 고친 커밋 |
|---|---|---|---|---|
| 1 | 열린 리디렉트 `/role?next=` | **예** (307 + 외부 `Location`) | 예 | `3438422` |
| 2 | 0행 UPDATE 를 「제출」로 보고 | **예** (result 원문 + DB 본문 대조) | 예 | `3438422` |
| 3 | `qz_sources` DELETE 권한 미회수 | 권한/정책 틈은 예, **「시작 전에도 같다」는 아니오** | 예, **수정 완료** (증거 25) | 마이그레이션 `revoke_unused_grants_where_no_policy` |
| 4 | leave-count 를 덜 셈 | **예** (+1 두 번 측정), 마지막 수정도 **재측정 완료** (증거 24) | 예 | `3438422`, `f595b17` |
| 5 | `result` 반사 | **예** (「제출: 100점」이 찍힘) | 예, **부분만 수정** | `3438422` |
| 6 | 막힘에 DB 원문 노출 | **아니오** (정적 확인만, 트리거 못 찾음) | 예 | `3438422` |
| 7 | `X-Forwarded-Host` 신뢰 | **예 — 재현 안 됨** | **아니오** | 없음 |
| 8 | 문서가 없는 기능 설명 | **예** (파일 목록 + grep) | 예 | `3438422` |

### 이 검토에서 배운 것

리뷰어가 가장 값지게 지적한 것은 내가 **스스로 고친 것이 틀렸다**고 알려준
3번과 4번이다. 둘 다 내가 앞서 「고쳤다」고 적어 둔 자리였다.

- 3번은 증거 18 의 ⑤ 를 무너뜨렸다. `200 []` 가 왔다는 사실만으로 「시작 뒤라
  막혔다」고 읽었는데, 정책이 아예 없으면 그 응답은 시작 여부를 말해 주지
  않는다. **응답이 같아 보여도 막은 이유가 다르면 다른 증거다.**
- 4번은 내 1초 창이 만든 부작용이었고, 그걸 고친 1차 수정도 틀렸다. 고친 뒤
  재측정했기 때문에 알았다. **고치고 재측정하지 않으면 고친 것이 아니다.**

리뷰어가 「요청을 하나도 보내지 않았다」고 스스로 범위를 밝힌 것도 도움이
됐다. 그래서 8건을 그대로 믿지 않고 하나씩 실행했고, 그중 1건(7번)은 재현되지
않아 받아들이지 않았다.
