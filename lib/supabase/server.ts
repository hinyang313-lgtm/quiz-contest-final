// 서버 컴포넌트 · 서버 액션 · 라우트 핸들러용 Supabase 클라이언트.
// 신원은 언제나 이 세션에서 가져온다. 클라이언트가 보낸 user_id 는 믿지 않는다
// (공고 2.4절, CLAUDE.md 4절).
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../env'

export async function createClient() {
  // Next 16 에서 cookies() 는 비동기다 (node_modules/next/dist/docs/app/
  // api-reference/functions/cookies.md).
  const cookieStore = await cookies()

  return createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(list) {
        // 서버 컴포넌트 렌더 중에는 쿠키를 쓸 수 없다. 그때는 조용히 넘긴다
        // — 세션 갱신은 proxy.ts 가 한다.
        try {
          for (const { name, value, options } of list) {
            cookieStore.set(name, value, options)
          }
        } catch {
          /* 서버 컴포넌트에서 호출된 경우 */
        }
      },
    },
  })
}
