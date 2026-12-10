// 화면에 보여줄 시각 표시. 판정은 모두 서버(DB)가 하므로 여기 값은
// 보여주기 전용이다 (공고 2.4절, CLAUDE.md 4절).

const FMT = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

export function fmt(iso: string | null | undefined): string {
  if (!iso) return '-'
  return FMT.format(new Date(iso))
}

/** <input type="datetime-local"> 의 값(한국 시각)을 UTC ISO 로 바꾼다. */
export function localInputToIso(value: string): string | null {
  // value 예: "2026-12-11T09:30"
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value.trim())
  if (!m) return null
  const [, y, mo, d, h, mi] = m
  // 한국은 UTC+9, 서머타임이 없다.
  const utcMs = Date.UTC(+y, +mo - 1, +d, +h - 9, +mi)
  if (Number.isNaN(utcMs)) return null
  return new Date(utcMs).toISOString()
}

export function elapsedSeconds(fromIso: string, toIso?: string): number {
  const to = toIso ? new Date(toIso).getTime() : Date.now()
  return Math.max(0, Math.floor((to - new Date(fromIso).getTime()) / 1000))
}

export const TIME_LIMIT_SECONDS = 300
