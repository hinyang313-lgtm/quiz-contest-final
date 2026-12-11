# 배포 앱에서 leave-count 가 화면 이탈로 오르는지 (Playwright MCP)

공고 2.2절 7번(이탈을 세기만 하고 막지 않음)과 2.6.6항(위치: 출제자 화면의
응시 목록). 대회: 「검증 대회 I — 이탈 집계」 `aa000004-…`, 응시 계정: 응시자2.
빌드 `a5ffd33` (응시 목록 확인 시점에는 `f5eea89`).

앱이 듣는 것은 `window` 의 `blur` 와 `document` 의 `visibilitychange`(hidden)
이며, 세는 일은 서버의 `qz_record_leave` 가 한다
(`app/contests/[id]/attempt/LeaveCounter.tsx:39-48`).

## 1. 응시 시작 직후

```
{ "url": "/contests/aa000004-…/attempt", "leaveCount": "0",
  "leaveCountIsDigitsOnly": true, "questionCount": 5,
  "visibilityState": "visible", "hasFocus": true }
```

## 2. 다른 탭을 열어 고른 경우 — 이 환경에서는 오르지 않았다

Playwright 로 새 탭을 만들어 그 탭을 고른 뒤 응시 탭으로 돌아왔다.

```
{ "leaveCount": "0", "visibilityState": "visible", "hasFocus": true }
```

Playwright 가 뒤에 있는 탭도 계속 `visible`·`hasFocus: true` 로 두어
브라우저가 `blur` 를 쏘지 않았다. **탭 전환으로는 확인하지 못했다.**

## 3. 앱이 듣는 이벤트를 직접 일으킨 경우 — 올랐다

```
{ "before": "0", "after1": "1", "after2": "2" }
```

`window.dispatchEvent(new Event('blur'))` 를 두 번 보냈다. 이벤트만 스크립트가
일으켰고, 그 뒤의 처리(서버 액션 → `qz_record_leave` → 화면 갱신)는 앱의 것이다.

## 4. 화면을 떠나는 진짜 이탈 — 올랐다 (브라우저가 쏜 이벤트)

응시 화면을 다시 불러오자 DB 가 화면보다 1 앞섰다.

```
새로고침 뒤 화면: { "leaveCountAfterReload": "2" }
그때 DB:          { "db_leave_count": 3, "submitted_at": null, "display_name": "응시자2" }

한 번 더 새로고침:  { "leaveCountOnScreen": "3" }
그때 DB:          { "db_leave_count_now": 4 }
```

떠날 때마다 1씩 올랐다. 이 `blur` 는 내가 일으킨 것이 아니라 **브라우저가
화면을 떠나며 쏜 것**이다. 화면에 보이는 값이 DB보다 1 작은 것은, 떠나면서
올린 값이 그 다음 화면을 서버가 그린 뒤에 반영되기 때문이다.

## 5. 공고가 지정한 위치 — 출제자 화면의 응시 목록

`docs/evidence/16-leave-count-setter-attempts-list.txt`

```
표지: build-sha leave-count logout submitter
leave-count 요소 수: 1 · 값: ['4']
값이 숫자만: True
화면 글: 검증 대회 I — 이탈 집계 — 응시 목록 이름 시작 제출 점수 이탈
         응시자2 2026. 12. 11. 11:15 미제출 - 4 …
이메일이 보이는가: False
```

## 확인하지 못한 것

- `visibilitychange` 경로. 핸들러가 `document.visibilityState === 'hidden'`
  일 때만 센다. Playwright 에서 화면을 진짜로 숨길 수 없어 이 분기는
  실행시키지 못했다. `blur` 경로는 위 3·4에서 실제로 동작했다.
