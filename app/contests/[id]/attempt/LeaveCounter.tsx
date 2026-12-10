'use client'

import { useEffect, useRef, useState } from 'react'
import { recordLeave } from './actions'

/**
 * 응시 화면을 벗어난 횟수를 보여준다 (leave-count).
 *
 * 세는 일은 서버의 qz_record_leave 가 한다. 이 컴포넌트가 보낸 숫자를
 * 서버가 믿는 구조가 아니라, 서버가 1 씩 올린 값을 받아 보여줄 뿐이다
 * (CLAUDE.md 4절 — 클라이언트가 보낸 값을 믿지 않는다).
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
  const busy = useRef(false)

  useEffect(() => {
    if (disabled) return

    async function bump() {
      if (busy.current) return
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
