// 깃허브 OAuth 가 돌아오는 자리. 코드를 세션으로 바꾼 뒤 역할 화면으로 보낸다.
import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  const url = new URL(request.url)
  const code = url.searchParams.get('code')

  if (!code) {
    return NextResponse.redirect(
      new URL('/login?error=' + encodeURIComponent('깃허브 로그인이 취소되었습니다'), url),
    )
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.exchangeCodeForSession(code)
  if (error) {
    return NextResponse.redirect(
      new URL('/login?error=' + encodeURIComponent('깃허브 로그인을 마치지 못했습니다'), url),
    )
  }
  return NextResponse.redirect(new URL('/role?next=/', url))
}
