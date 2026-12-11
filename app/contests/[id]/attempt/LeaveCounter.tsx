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
 * busy 만으로는 부족하다. busy 는 겹치는 호출만 막으므로, 두 번째 이벤트가
 * 걸러지는 것은 서버 왕복(배포 앱에서 평균 1583ms)이 두 이벤트 간격보다
 * 길기 때문일 뿐이다. 왕복이 짧아지면 그대로 2가 오른다. 그래서 왕복과 무관하게
 * COALESCE_MS 안의 연속 호출을 한 번으로 묶는다.
 * (docs/evidence/19-leave-count-duplicate-before.md 에 고치기 전 측정이 있다.)
 */

/**
 * 한 번의 이탈에서 나온 연속 이벤트를 묶는 시간(밀리초).
 *
 * 한 번의 탭 전환이 내는 두 이벤트는 수 밀리초 사이다. 사람이 벗어났다가
 * 돌아와 다시 벗어나는 데는 이보다 훨씬 오래 걸리므로, 1초는 진짜 이탈을
 * 놓치지 않으면서 한 번의 전환을 묶기에 넉넉하다.
 */
const COALESCE_MS = 1000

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
  const busy = useRef(false)
  // 마지막으로 이탈을 기록하기 시작한 시각. 서버 응답을 기다리는 중인지와
  // 상관없이 시간으로 묶기 위해 따로 둔다.
  const lastAt = useRef(0)

  useEffect(() => {
    if (disabled) return

    async function bump() {
      const now = Date.now()
      // 겹치는 호출(busy)과, 방금 센 이탈에서 이어진 호출(COALESCE_MS)을 거른다.
      if (busy.current || now - lastAt.current < COALESCE_MS) return
      lastAt.current = now
      busy.current = true
      try {
        const next = await recordLeave(attemptId)
        if (typeof next === 'number') setCount(next)
      } finally {
        busy.current = false
      }
    }

    function onVisibility() {
      if (document.visibilityState === 'hidden') void bump()
    }

    window.addEventListener('blur', bump)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('blur', bump)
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
