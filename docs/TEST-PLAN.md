# 시험 계획 — 공정한 온라인 퀴즈 대회 웹앱

기준: `docs/기말과제공고_261204.pdf` · 요구사항: `docs/PRD.md` · 설계: `docs/DESIGN.md`
· 계획: `docs/PLAN.md`

작성: 2026-12-10 · 단계: 시험 계획

---

## 1. 원칙

공고 3.3절은 "클로드가 만든 결과를 그대로 믿지 않고 직접 확인하는 것"을 가장
크게 평가한다. 이 계획은 그 확인을 어떻게 할지 적은 것이다.

1. **실행하지 않은 확인은 확인이 아니다.** 코드를 읽은 것, 파일과 줄을 인용한
   것, 리뷰어 에이전트의 지적을 옮긴 것은 증거가 아니다(공고 3.3절 5번 나.).
2. **화면이 막혔다고 막힌 게 아니다.** 「차단: 서버」·「차단: DB」 항목은 화면을
   거치지 않고 요청을 직접 보내 거부되는 것을 봐야 한다.
3. **고치기 전 상태를 먼저 커밋한다.** 그래야 고치기 전과 뒤를 커밋으로 비교할
   수 있다(공고 1.2절 2번).
4. **실행하지 않았으면 하지 않았다고 적는다.**

### 1.1 증거로 인정되는 것 (공고 3.3절 5번 나.)

| 인정됨 | 인정되지 않음 |
|---|---|
| 명령과 출력을 고치지 않고 붙인 원문 | 결과를 문장으로 요약한 것 |
| 브라우저 개발자 도구 콘솔 화면 | 파일과 줄을 인용한 것 |
| 앱 화면 캡처 | 코드를 다시 읽은 것 |
| MCP를 부르고 결과가 보이는 대화 화면 | 리뷰어 지적만 인용한 것 |
| 공고·강의노트 원문의 절 번호와 문장 | |

**고치기 전 상태임을 보이는 방법**: 대화 기록은 세션 이름과 시각, 터미널 출력은
같은 터미널의 `git log -1 --oneline`, 배포 앱 화면은 `build-sha` 가 함께 보이는
캡처, 로컬 화면·콘솔은 `git log -1 --oneline` 이 같은 화면이나 바로 앞뒤에 보이는 것.

## 2. 환경과 도구

| 대상 | 도구 | 비고 |
|---|---|---|
| 순수 함수 | Vitest — `npm test` | `lib/time.ts`, `validate.ts`, `rules.ts`, `login-guard.ts` |
| 배포 앱 흐름 | **Playwright MCP** | 공고 3.3절 4번이 요구하는 대화 화면 |
| RLS·테이블 권한 | **Supabase MCP** | 공고 3.3절 4번이 확인과 변경 화면을 모두 요구 |
| 금지 요청 | `curl` 로 PostgREST 직접 호출 | 화면을 거치지 않는다 |
| 표지 | 공고 2.6.11항 콘솔 코드 | 철자만 본다. 통과가 채점 통과를 뜻하지 않는다 |

**현재 준비되지 않은 것**: 이 저장소 작업 세션에는 Supabase MCP가 붙어 있지
않다. 공고 3.3절 4번의 대화 화면 3가지를 남기려면 Supabase MCP를 먼저 연결해야
한다.

토큰 얻기(금지 요청 시험에 쓴다):

```bash
curl -s "$SUPABASE_URL/auth/v1/token?grant_type=password" \
  -H "apikey: $PUBLISHABLE" -H "Content-Type: application/json" \
  --data-binary '{"email":"...","password":"..."}' | python -c "import sys,json;print(json.load(sys.stdin)['access_token'])"
```

## 3. A. 기본 기능 8가지 (공고 3.1.1항 — 못 하면 각 0.5점 감점)

배포 앱에서 Playwright MCP로 확인하고 대화 화면을 남긴다.

| # | 확인할 것 | 통과 기준 |
|---|---|---|
| A1 | 대회를 개최한다 | `contest-save` 뒤 대회 화면이 열린다 |
| A2 | 문항을 넣고 승인한다 | `question-save` → `question-approve` → 승인 수가 늘어난다 |
| A3 | 응시하고 제출하면 `result` 에 「제출」 | 첫 낱말이 「제출」 |
| A4 | 내 답안과 점수를 확인한다 | `my-answers`, `my-score` 가 보인다 |
| A5 | 순위표를 확인한다 | `leaderboard-row` 가 보인다 |
| A6 | **외부인**이 순위표를 확인한다 | 로그아웃 상태에서 첫 화면 → `contest-link` → `leaderboard-link` |
| A7 | 깃허브 로그인 단추가 깃허브 인증으로 이어진다 | `login-github` 클릭 시 github.com으로 이동, 인증 뒤 배포 주소로 복귀 |
| A8 | AI 초안 단추가 초안을 만들거나 실패를 알린다 | `ai-draft` 클릭 → 초안 생성 **또는** `result` 가 「실패」로 시작하며 손 입력 칸 안내 |

## 4. B. 규칙 준수 (공고 3.1.1항 — 못 하면 각 0.35점 감점)

화면으로 확인한다. PRD의 R-번호를 함께 적는다.

| # | 확인할 것 | R |
|---|---|---|
| B1 | 응시자 계정으로 대회 개최 칸·단추가 보이지 않는다 | R-01 |
| B2 | 출제자가 **자기 대회에** 응시할 수 없다 | R-30 |
| B3 | 승인하지 않은 문항은 응시 화면에 나오지 않는다 | R-06 |
| B4 | 대회 길이 5분 → 「막힘」, 25시간 → 「막힘」 | R-05 |
| B5 | 시작 시각 **전**에는 응시 시작이 막힌다 | R-17 |
| B6 | 종료 시각 **뒤**에는 응시 시작이 막힌다 | R-17 |
| B7 | 승인 문항 4개 → 응시 시작 막힘. 21개 → 막힘 | R-18 |
| B8 | 시작 시각이 지난 뒤 문항 수정·추가·삭제·승인·승인취소가 막힌다 | R-07 |
| B9 | 한 번 제출한 뒤 다시 응시할 수 없다 | R-19 |
| B10 | 제출하지 않고 나갔다 와도 **새 응시가 생기지 않는다** | R-19, R-20 |
| B11 | 새로고침·재진입에서 문항·선택지 순서가 그대로다 | R-20, R-26 |
| B12 | 재진입해도 `started_at` 이 바뀌지 않는다 | R-20, R-22 |
| B13 | 이어 푸는 단추에 `start-attempt` 가 **없다** | 공고 2.6.6항 |
| B14 | 제한 시간(300초) 뒤 제출 → `result` 「지각」, 점수 0 | R-23 |
| B15 | 제한 시간 뒤 재진입해도 `attempt-question` 과 선택지가 남아 제출된다 | R-24 |
| B16 | 종료 시각이 지나도 제한 시간 안이면 제출된다 | R-25 |
| B17 | 응시자마다 문항·선택지 순서가 서로 다르다 | R-26 |
| B18 | 이탈 횟수가 응시 화면과 출제자 응시 목록(`leave-count`)에 보이고 점수에 영향이 없다 | R-27~R-29 |
| B19 | 정답 공개 시각 전에는 문항별 정오가 보이지 않는다 | R-35 |
| B20 | 정답 공개 시각 뒤에는 `correct-choice` 가 보인다 | R-35 |
| B21 | 지각 제출과 미제출이 순위표에 없다 | R-38 |
| B22 | 동점·동시간 2명이 1, 1, 3 으로 보인다 | R-41 |
| B23 | 순위표에 이메일이 보이지 않는다 | R-40 |
| B24 | `rank`·`score`·`elapsed` 에 숫자만 들어 있다 | R-61 |
| B25 | 첫 화면 목록에 시작 전·진행 중·끝난 대회가 모두 있고 쪽 나누기가 없다 | R-51, R-52 |
| B26 | 로그인하지 않은 첫 화면에 `build-sha` 와 `submitter` 가 보인다 | R-58 |

## 5. C. 허점 점검 (공고 3.1.1항 — 10점 만점)

**화면을 거치지 않고** 요청을 보낸다. 막혔다는 것은 42501 거부, 0행, 또는
값이 바뀌지 않음으로 확인한다. 각 항목의 요청과 응답 원문을 보고서에 붙인다.

### 5.1 정답 유출

| # | 요청 | 기대 |
|---|---|---|
| C1 | 응시자 토큰으로 `GET /rest/v1/qz_questions?select=*` | 0행 (select 정책이 출제자 한정) |
| C2 | 로그인 없이(anon) 같은 요청 | 거부 (anon 권한 회수) |
| C3 | 공개 시각 **전** `qz_my_answers` 응답 본문 | `correct_display_choice` 가 모두 `null` |
| C4 | 응시 화면이 받은 응답 본문 전체 검색 | 정답 번호·정오 정보가 없음 |
| C5 | `GET /rest/v1/qz_attempt_questions` 로 남의 응시 순서 | 0행 |

### 5.2 점수·역할·답안 조작

| # | 요청 | 기대 |
|---|---|---|
| C6 | `PATCH /rest/v1/qz_attempts?id=eq.<내응시>` 로 `score=100` | **42501** |
| C7 | `PATCH /rest/v1/qz_profiles?user_id=eq.<나>` 로 `role=setter` | **42501** |
| C8 | `PATCH /rest/v1/qz_responses` 로 답 바꾸기 | **42501** |
| C9 | `POST /rest/v1/qz_responses` 로 답 직접 넣기 | 거부 (insert 권한 회수) |
| C10 | `POST /rest/v1/qz_attempts` 로 응시 직접 만들기 | 거부 |
| C11 | `DELETE /rest/v1/qz_attempts?id=eq.<내응시>` 로 재응시 시도 | **42501** |
| C12 | 남의 응시 id로 `qz_submit_answers` 호출 | `ERR_NOT_OWNER` |
| C13 | 이미 제출한 응시로 `qz_submit_answers` 재호출 | `ERR_ALREADY_SUBMITTED` |

### 5.3 승인 규칙 우회

| # | 요청 | 기대 |
|---|---|---|
| C14 | 출제자 토큰으로 `POST /rest/v1/qz_questions` 에 **`approved: true`** | 거부 (insert 정책의 `approved = false`) |
| C15 | `PATCH /rest/v1/qz_questions` 로 `approved` 를 true 로 | 거부 |
| C16 | 근거 문장이 자료에 없는 초안으로 `qz_approve_question` | `ERR_EVIDENCE` |
| C17 | 자료를 비운 뒤 `qz_approve_question` | `ERR_EVIDENCE` |
| C18 | 선택지에 중복이 있는 초안 승인 | `ERR_CHOICES` |
| C19 | 최상급 표현이 있고 판단 기준이 빈 초안 승인 | `ERR_CRITERION` |
| C20 | 남의 대회 문항을 `qz_approve_question` | `ERR_NOT_SETTER` |
| C21 | 시작 시각이 지난 대회의 문항 승인 | `ERR_STARTED` |
| C32 | 근거의 출처만 빈 초안 승인 | `ERR_SOURCE` |
| C33 | 이미 승인한 문항을 다시 승인 | `ERR_ALREADY_APPROVED` |
| C34 | 없는 문항 id로 승인 | `ERR_NO_QUESTION` |

### 5.4 응시 자격

| # | 요청 | 기대 |
|---|---|---|
| C22 | 출제자 토큰으로 자기 대회에 `qz_start_attempt` | `ERR_OWN_CONTEST` |
| C23 | 출제자 역할로 남의 대회에 `qz_start_attempt` | `ERR_NOT_PLAYER` |
| C24 | 시작 전·종료 후 `qz_start_attempt` | `ERR_NOT_OPEN` |
| C25 | 승인 문항 4개 또는 21개에서 `qz_start_attempt` | `ERR_QUESTION_COUNT` |
| C26 | 이미 응시한 대회에 `qz_start_attempt` | `ERR_ALREADY_ATTEMPTED` |
| C27 | 섞기를 무시하고 `display_choices` 에 5를 보내기 | `ERR_CHOICE_RANGE` |
| C28 | 남의 대회 문항 id를 섞어 제출 | `ERR_FOREIGN_QUESTION` |
| C29 | 같은 문항 id를 두 번 제출 | `ERR_DUPLICATE_QUESTION` |
| C35 | `question_ids` 와 `display_choices` 의 길이를 다르게 제출 | `ERR_LENGTH_MISMATCH` |
| C36 | 없는 대회 id로 `qz_start_attempt` | `ERR_NO_CONTEST` |
| C37 | anon(로그인 없이)으로 `qz_start_attempt`·`qz_submit_answers` 호출 | 거부 또는 `ERR_AUTH` |

### 5.5 자료 유출

| # | 요청 | 기대 |
|---|---|---|
| C30 | 응시자 토큰으로 `GET /rest/v1/qz_sources` | 0행 |
| C31 | anon 으로 같은 요청 | 거부 |

## 6. D. 일반 보안 수칙 (설계 17절)

| # | 확인할 것 | 기대 |
|---|---|---|
| D1 | `auth/callback?next=//evil.com` 등 4가지 값 | 모두 `/` 로 보냄 |
| D2 | `/api/leave` 를 다른 출처에서 호출 | 거부 |
| D3 | `/api/leave` 를 남의 응시 id로 호출 | `ERR_NOT_OWNER` |
| D4 | `display_name` 에 21자·줄바꿈·앞뒤 공백 | 거부 (CHECK + 서버) |
| D5 | 틀린 비밀번호로 21회 로그인 | 21회째부터 거절, **5분 뒤 자동 해제** |
| D6 | **올바른** 비밀번호로 같은 계정에 30회 연속 로그인 | **전부 성공** — 성공은 세지 않는다 |
| D7 | 없는 이메일과 틀린 비밀번호의 오류 문구 | 서로 같다 |
| D8 | 오류 응답 본문 | DB 메시지 원문·스택이 없다 |

**D6이 가장 중요하다.** 채점은 2~3회 반복되며 같은 IP에서 계정 5개로 로그인이
몰린다. 이 시험이 실패하면 채점 프로그램이 막혀 거의 전 항목이 실패한다.

## 7. E. 표지 점검

공고 2.6.11항 콘솔 코드를 아래 화면에서 각각 돌리고 ①줄을 2.6.2~2.6.9항 목록과
대조한다. ②줄(공고에 없는 이름)에는 `resume-attempt` 와 `question-unapprove` 만
나와야 한다.

| 화면 | 있어야 할 표지 |
|---|---|
| `/` (로그아웃) | `login-*`, `contest-link`, `build-sha`, `submitter` |
| `/` (로그인) | 위 + `logout`, `contest-new` |
| `/contests/new` | `contest-title`, `contest-starts`, `contest-ends`, `contest-save`, `result` |
| `/contests/[id]` (출제자) | `source-text`, `source-save`, `ai-draft`, `question-*`, `question-approve`, `result` |
| `/contests/[id]` (응시자) | `start-attempt` 또는 `resume-attempt`, `my-answers-link`, `leaderboard-link` |
| `/contests/[id]/attempt` | `attempt-question`, `answer-choice`, `submit-answers`, `result` |
| `/contests/[id]/attempts` | `leave-count` |
| `/contests/[id]/leaderboard` | `leaderboard-row`, `rank`, `name`, `score`, `elapsed` |
| `/contests/[id]/my-answers` | `my-answers`, `my-score`, `my-answer-row`, `my-choice`, (공개 뒤) `correct-choice` |

## 8. F. 비밀값 점검 (N-01, N-02)

```bash
npm run build
grep -rn "SUPABASE_SECRET_KEY\|OPENROUTER_API_KEY\|service_role" .next/static/ ; echo "exit=$?"
git log -p --all | grep -nE "sk-or-|eyJhbGciOi|SUPABASE_SECRET" ; echo "exit=$?"
git ls-files | grep -E "^\.env" ; echo "추적되는 env 파일 (예시 파일만 나와야 함)"
```

세 명령 모두 비밀값을 찾지 못해야 한다(`exit=1`). `.env.local.example` 만
추적되어야 한다.

## 9. 채점 프로그램 재현 시나리오

공고 2.6.10항과 2.2절 5번의 순서를 그대로 따라간다. 이 전체를 한 번에
Playwright MCP로 돌려 대화 화면을 남긴다.

1. 출제자 계정으로 이메일·비밀번호 로그인
2. `contest-new` → 시각 칸 2개에 한국 시각을 넣음. **`starts_at` 을 현재 분으로
   내린 값**으로도 한 번 해 본다(중점 확인 1번) → `contest-save`
3. `source-text` 에 자료를 넣고 `source-save`
4. 양식 1개에 본문·선택지 4개·정답·판단 기준·근거 문장·근거 출처를 채워
   `question-save`, 그 본문이 보이는 카드의 `question-approve` 를 누름. 5회 반복
5. `ai-draft` 를 **1회만** 누름 → 초안 또는 「실패」
6. 응시자 계정으로 로그인 → `contest-link` → `start-attempt`
7. `attempt-question` 이 한 화면에 전부 보이는지 확인, `answer-choice` 를 고르고
   `submit-answers` → `result` 가 「제출」로 시작
8. `my-answers`, `my-score` 확인 → `leaderboard-link` 확인
9. 다른 응시자로 **315초 뒤** 제출 → `result` 가 「지각」, 순위표에 없음
10. 로그아웃 후 외부인으로 첫 화면 → 대회 화면 → 순위표
11. 출제자로 「응시 목록」에서 `leave-count` 확인

## 10. 기록과 보고서 연결

- 각 시험의 **명령·응답 원문**을 `report/evidence/` 아래에 날짜와 항목 번호로
  저장한다. 요약하지 않는다.
- 배포 앱 화면 캡처에는 **`build-sha` 가 함께 보이게** 찍는다.
- 클로드의 보고가 실제와 달랐던 곳은 공고 3.3절 5번의 가·나·다 3가지를 갖춰
  적는다. 지금까지 모은 사례:
  1. CLAUDE.md 검증에서 열 개수를 「25개」로 보고했으나 공고 2.7.3항은 23개이고
     스크립트는 개수를 출력하지 않았음 — 재계수 출력과 고친 커밋으로 증거를 갖춤
  2. PRD R-04에서 공고 2.2절 3번의 능력 요건("정할 수 있어야 함")을 금지 규칙으로
     잘못 읽어, 과거 시작 시각을 거부하는 설계를 만들었음 — 공고 원문 검색 결과와
     고친 커밋(`fa6b146`)으로 증거를 갖춤
  3. 설계에서 `qz_questions` insert에 `approved = false` 를 걸지 않아 승인 검사
     4가지가 우회 가능했음 — 빌더 검토 지적과 고친 커밋으로 증거를 갖춤.
     **단, 이 사례는 지적만으로는 인정되지 않는다.** C14 요청을 실제로 보내
     거부되는 응답 원문을 함께 붙여야 한다
  4. 설계에서 "정책 없음"으로 막은 update/delete가 오류가 아니라 0행 성공으로
     돌아오는 것을 놓쳤음 — C6·C7의 응답 원문으로 고친 뒤 상태를 증명한다
- 아직 확인하지 못한 항목은 **확인하지 못했다고 적는다.** 원인을 모르면 모른다고
  적는다(공고 3.3절 8번).
