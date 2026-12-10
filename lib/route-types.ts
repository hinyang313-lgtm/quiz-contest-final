// Next 16 의 PageProps<'/경로'> 는 next build/dev 가 만든 라우트 타입에
// 의존한다. 아직 만들어지지 않은 경로에서도 타입 검사가 통하도록
// 쓰는 모양만 직접 적는다.
export type SearchParams = Promise<Record<string, string | string[] | undefined>>
export type RouteParams<K extends string> = Promise<Record<K, string>>

export function one(v: string | string[] | undefined): string | null {
  if (Array.isArray(v)) return v[0] ?? null
  return v ?? null
}
