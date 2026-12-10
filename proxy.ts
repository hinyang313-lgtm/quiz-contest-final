// Next 16 에서 middleware.ts 는 proxy.ts 로 이름이 바뀌었다
// (node_modules/next/dist/docs/app/api-reference/file-conventions/middleware.md).
// 하는 일은 같다: 요청마다 Supabase 세션 쿠키를 갱신한다.
//
// 접근 제한은 여기서 하지 않는다. 공고 2.4절대로 각 서버 액션과 DB 정책이
// 다시 검사한다 — proxy 는 세션 유지 편의일 뿐이다.
import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '',
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(list) {
          for (const { name, value } of list) request.cookies.set(name, value)
          response = NextResponse.next({ request })
          for (const { name, value, options } of list) {
            response.cookies.set(name, value, options)
          }
        },
      },
    },
  )

  await supabase.auth.getUser()
  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.svg).*)'],
}
