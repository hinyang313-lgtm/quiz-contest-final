'use client'

import { useEffect, useRef, useState } from 'react'
import { recordLeave } from './actions'

/**
 * 응시 화면을 벗어난 횟수를 보여준다 (leave-count).
 *
 * 세는 일은 서버의 qz_record_leave 가 한다. 이 컴포넌트가 보낸 숫자를
 * 서버가 믿는 구조가 아니라, 서버가 1 씩 올린 값을 받아 보여줄 뿐이다
 * (CLAUDE.md 4절 — 클라이언트가 보낸 값을 믿지 않는다).
 *
 * 공고 2.2절 8번은 「응시 화면을 벗어난 횟수(다른 탭이나 창으로 옮겨 감)」를
 * 세라고 한다. 세는 단위는 벗어난 횟수이므로 탭 전환 1번은 1이어야 한다.
 * 그런데 실제 탭 전환에서는 window 의 blur 와 document 의 visibilitychange 가
 * 둘 다 발생한다. 한 번 벗어난 것을 2로 세면 출제자가 보는 수가 부풀려진다.
 *
 * 세 번 고쳤고, 두 번은 내가 틀렸다. 기록해 둔다.
 *
 * 1) 처음에는 겹치는 호출만 막는 `busy` 참조뿐이었다. 두 번째 이벤트가 걸러진
 *    것은 서버 왕복(배포 앱에서 평균 1583ms)이 두 이벤트 간격보다 길기
 *    때문일 뿐이어서, 왕복이 짧아지면 그대로 2가 오를 구조였다.
 * 2) 그래서 1초 창(COALESCE_MS)으로 묶었다. 그러자 1초 안에 일어난 **서로 다른
 *    두 번의 이탈**까지 1로 합쳐져 덜 셌다(배포 ef04ce4 에서 300ms 간격 이탈
 *    2회가 +1).
 * 3) 시간을 버리고 아래 `away` 상태로 묶었다. 그런데 `busy` 를 함께 두는 바람에
 *    왕복 동안의 진짜 두 번째 이탈이 여전히 걸러졌다(배포 3438422 에서
 *    「벗어남 → 돌아옴 → 벗어남」이 +1). `busy` 를 빼서 고쳤다.
 *
 * 지금은 임계값도 왕복 의존도 없다. 측정은
 * docs/evidence/19-·20-·22-leave-count-*.md 에 있다.
 */

export function LeaveCounter({
  attemptId,
  initial,
  disabled,
}: {
  attemptId: string
  initial: number
  disabled: boolean
}) {
  const [count, setCount] = useState(initial)
  /**
   * 지금 벗어나 있는 상태인가.
   *
   * 공고 2.2절 8번은 「응시 화면을 벗어난 횟수」를 센다. 한 번의 탭 전환은
   * `blur` 와 `visibilitychange(hidden)` 를 둘 다 내므로 그대로 세면 1회에 2가
   * 오른다. 전에는 1초 안의 연속 호출을 묶어 막았는데, 그러면 1초 안에 일어난
   * **서로 다른 두 번의 이탈**도 1로 합쳐져 덜 세는 문제가 생긴다.
   *
   * 그래서 시간이 아니라 상태로 묶는다. 한 번 세면 `돌아옴`(`focus` 또는
   * `visibilitychange → visible`) 을 받기 전까지 다시 세지 않는다. 한 번의
   * 전환이 내는 두 이벤트는 그 사이에 `돌아옴`이 없으므로 1로 묶이고, 돌아왔다가
   * 다시 나간 경우는 간격이 아무리 짧아도 2로 센다. 시간 임계값이 사라진다.
   */
  const away = useRef(false)

  useEffect(() => {
    if (disabled) return

    async function bump() {
      // 이미 벗어나 있다고 센 상태면(한 번의 전환이 낸 두 번째 이벤트) 거른다.
      //
      // 겹치는 호출을 막는 busy 참조는 **뺐다.** away 가 이미 한 번의 전환을
      // 묶으므로 중복 방지에는 필요 없는데, 서버 왕복(배포 앱에서 평균 1583ms)
      // 동안 일어난 **진짜 두 번째 이탈**까지 걸러 덜 세게 만들었다
      // (배포 3438422 에서 「벗어남 → 돌아옴 → 벗어남」이 +1 로 측정됨).
      if (away.current) return
      away.current = true
      const next = await recordLeave(attemptId)
      // 응답이 보낸 순서와 다르게 올 수 있으므로 더 큰 값만 받는다. 세는 주체는
      // DB 함수이고 이 숫자는 그 결과를 보여 줄 뿐이다.
      if (typeof next === 'number') setCount((c) => Math.max(c, next))
    }

    // 돌아오면 다음 이탈을 다시 셀 수 있게 푼다.
    function back() {
      away.current = false
    }

    function onVisibility() {
      if (document.visibilityState === 'hidden') void bump()
      else back()
    }

    window.addEventListener('blur', bump)
    window.addEventListener('focus', back)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('blur', bump)
      window.removeEventListener('focus', back)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [attemptId, disabled])

  // 숫자만 넣는다 (CLAUDE.md 1절).
  return (
    <span>
      화면을 벗어난 횟수: <span data-testid="leave-count">{count}</span>
    </span>
  )
}
