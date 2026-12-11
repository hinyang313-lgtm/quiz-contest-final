# leave-count 중복 계산 점검 — 고치기 전 (빌드 `a5ffd33`, 코드 커밋 `ae52449`)

## 공고가 세라고 한 것

- 4쪽 2.2절 8번: 「응시 중 응시 화면을 **벗어난 횟수**(다른 탭이나 창으로
  옮겨 감)를 응시마다 기록함」
- 4쪽: 「앱은 화면 이탈을 막지 않고 기록만 함」
- 4쪽: 「응시자에게는 응시 화면에 자신이 화면을 벗어난 횟수를 보여 줌」

세는 단위는 **벗어난 횟수**다. 탭 전환 1번은 1이어야 한다. 한 번 벗어난 것을
2로 세면 출제자가 보는 수가 부풀려지므로 공고 2.2절 8번에 어긋난다.

## 구조

`app/contests/[id]/attempt/LeaveCounter.tsx:43-44` 가 두 이벤트를 **모두** 듣는다.

```tsx
window.addEventListener('blur', bump)
document.addEventListener('visibilitychange', onVisibility)
```

실제 탭 전환에서는 둘 다 발생한다. 막는 장치는 `busy` 참조 하나뿐이다.

```tsx
const busy = useRef(false)
async function bump() {
  if (busy.current) return
  busy.current = true
  try { const next = await recordLeave(attemptId); ... }
  finally { busy.current = false }
}
```

서버 쪽 `qz_record_leave` 에는 중복을 거르는 장치가 **없다**. 부를 때마다 1 올린다.

```sql
update qz_attempts
   set leave_count = least(leave_count + 1, 9999)
 where id = p_attempt_id and player_id = auth.uid() and submitted_at is null
returning leave_count into v_count;
```

## 실측 (배포 앱, Playwright MCP, 대회 I 의 미제출 응시)

`document.visibilityState` 를 `'hidden'` 으로 덮어써서 `onVisibility` 가 실제
탭 전환과 같은 분기를 타게 했다. 덮어쓰기가 먹혔음을 함께 확인했다.

```
{ "덮어쓰기 전 visibilityState": "hidden",
  "덮어쓰기 뒤 visibilityState": "hidden",
  "덮어쓰기 성공": true,
  "visibilitychange 만 쏨: 전→후": "6 → 7",  "visibilitychange 단독 증가량": 1,
  "blur 만 쏨: 전→후":            "7 → 8",  "blur 단독 증가량": 1 }
```

두 경로가 각각 1씩 올린다. 그러면 함께 발생할 때는?

```
{ "base": "4",
  "T1 같은 틱 두 이벤트": "5",      "T1 증가량": 1,
  "T2 1.5초 간격 두 이벤트": "6",   "T2 증가량": 1 }
```

**지금은 1만 오른다.** 어디서 막히는지 단계마다 찍어 보았다.

```
    0ms  시작 = 8
    1ms  blur 쏜 직후 = 8
 1503ms  1500ms 기다린 뒤 = 8        ← 1.5초 뒤에도 아직 안 끝났다
 1503ms  visibilitychange 쏜 직후 = 8
 4528ms  3000ms 더 기다린 뒤 = 9     ← 결국 1만 올랐다
```

막는 곳은 `busy` 다. 첫 `bump()` 가 `busy.current = true` 로 둔 채 서버 응답을
기다리는 동안 두 번째 `bump()` 가 `if (busy.current) return` 으로 빠져나간다.

왕복 시간을 3번 쟀다.

```
{ "왕복1 blur":            { "ms": 1811, "before": "9",  "after": "10" },
  "왕복2 visibilitychange": { "ms": 1373, "before": "10", "after": "11" },
  "왕복3 blur":            { "ms": 1564, "before": "11", "after": "12" },
  "평균 왕복(ms)": 1583 }
```

## 판정

**지금은 중복이 오르지 않는다. 그러나 막는 근거가 구조가 아니라 시간이다.**

`busy` 는 **겹치는 호출**만 막는다. 두 이벤트가 한 번의 탭 전환에서 수 밀리초
간격으로 발생하고 왕복이 약 1.6초이므로 두 번째가 걸러질 뿐이다. 시간 창으로
묶는 장치가 없어서, 왕복이 두 이벤트 간격보다 짧아지면(로컬 개발, 더 빠른 배포,
캐시된 응답) 그대로 2가 오른다. 위 측정에서 **간격을 벌리면 각각 1씩 올랐다**는
것이 그 증거다.

그래서 시간 창으로 묶도록 고친다.
