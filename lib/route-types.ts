// Next 16 의 PageProps<'/경로'> 는 next build/dev 가 만든 라우트 타입에
// 의존한다. 아직 만들어지지 않은 경로에서도 타입 검사가 통하도록
// 쓰는 모양만 직접 적는다.
export type SearchParams = Promise<Record<string, string | string[] | undefined>>
export type RouteParams<K extends string> = Promise<Record<K, string>>

export function one(v: string | string[] | undefined): string | null {
  if (Array.isArray(v)) return v[0] ?? null
  return v ?? null
}

/**
 * 돌아갈 주소로 쓸 수 있는 값만 통과시킨다.
 *
 * 공고 3.1.1항의 허점 점검은 「2장의 규칙과 웹앱이 일반적으로 지켜야 할 보안
 * 수칙」을 어기는 요청을 보낸다. `?next=` 를 검사 없이 `redirect()` 에 넘기면
 * `/role?next=https://example.com` 으로 이 앱이 외부 사이트로 보내주는
 * 중계가 된다(열린 리디렉트). 그래서 **이 앱 안의 경로만** 받는다.
 *
 * - `/` 로 시작해야 한다 → `https://…`, `mailto:` 같은 스킴을 막는다
 * - 두 번째 글자가 `/` 나 `\` 이면 안 된다 → `//example.com` 은 브라우저가
 *   스킴 상대 주소로 읽어 외부로 나간다
 * - 그 밖에는 `/` 로 떨어뜨린다
 */
export function safeInternalPath(v: string | null | undefined): string {
  if (!v || v[0] !== '/') return '/'
  if (v[1] === '/' || v[1] === '\\') return '/'
  return v
}

/**
 * `result` 로 보여줄 수 있는 값만 통과시킨다.
 *
 * 공고 2.6절은 `result` 의 글을 첫 낱말로 구분한다 — 제출·지각·막힘·실패.
 * 그 자리는 **앱이 판정한 결과**를 보이는 곳이므로, 주소줄에 아무 글이나 넣어
 * 「제출: 100점」처럼 보이게 하는 것을 막는다. 앱이 만드는 문구는 모두 이 네
 * 낱말로 시작하므로 통과한다.
 */
const RESULT_WORDS = ['제출', '지각', '막힘', '실패']

export function safeResult(v: string | null | undefined): string | null {
  if (!v) return null
  if (v.length > 200) return null
  const head = v.split(':')[0].trim()
  return RESULT_WORDS.includes(head) ? v : null
}
