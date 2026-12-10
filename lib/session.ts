// 현재 로그인한 사용자와 그 프로필(역할)을 서버에서 가져온다.
import { createClient } from './supabase/server'

export type Role = 'setter' | 'player'

export type Me = {
  userId: string
  email: string | null
  displayName: string | null
  role: Role | null
}

export async function getMe(): Promise<Me | null> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null

  // qz_profiles 의 select 정책은 본인 행 한정이다 (db/schema.sql 5절).
  const { data: profile } = await supabase
    .from('qz_profiles')
    .select('display_name, role')
    .eq('user_id', user.id)
    .maybeSingle()

  return {
    userId: user.id,
    email: user.email ?? null,
    displayName: profile?.display_name ?? null,
    role: (profile?.role as Role | undefined) ?? null,
  }
}
