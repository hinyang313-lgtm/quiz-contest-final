import { redirect } from 'next/navigation'
import { one, safeResult, type RouteParams, type SearchParams } from '@/lib/route-types'

// 공고 2.6.1항: 「문항 넣기 칸, 승인 단추, 응시 시작 단추는 대회 링크로 연
// 대회 화면에 둠」. 그래서 문항·자료·AI 초안·승인은 대회 화면 안에서 그린다
// (app/contests/[id]/_SetterPanel.tsx).
//
// 이 주소는 예전 링크와 즐겨찾기를 위해 남겨 두고 대회 화면으로 돌려보낸다.
// 표지를 두 화면에 두지 않으려고 여기서는 아무것도 그리지 않는다.
export default async function ManagePage({
  params,
  searchParams,
}: {
  params: RouteParams<'id'>
  searchParams: SearchParams
}) {
  const { id } = await params
  const sp = await searchParams
  // 공고 2.6절: result 는 앱이 판정한 결과만 보인다. 주소줄로 임의의
  // 글을 넣어 「제출: …」처럼 보이게 하는 것을 막는다.
  const result = safeResult(one(sp.result))

  redirect(result ? `/contests/${id}?result=${encodeURIComponent(result)}` : `/contests/${id}`)
}
