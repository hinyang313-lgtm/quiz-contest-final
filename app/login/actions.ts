'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getOrigin } from '@/lib/origin'

/** 채점용 이메일·비밀번호 로그인 (공고 4.2절 1번). */
export async function signInWithPassword(formData: FormData) {
  const email = String(formData.get('email') ?? '').trim()
  const password = String(formData.get('password') ?? '')

  if (!email || !password) {
    redirect('/login?error=' + encodeURIComponent('이메일과 비밀번호를 모두 넣으세요'))
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) {
    redirect('/login?error=' + encodeURIComponent('로그인에 실패했습니다'))
  }
  redirect('/role?next=/')
}

/** 깃허브 로그인 (공고 2.1절). */
export async function signInWithGithub() {
  const supabase = await createClient()
  const origin = await getOrigin()
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'github',
    options: { redirectTo: `${origin}/auth/callback` },
  })
  if (error || !data?.url) {
    redirect('/login?error=' + encodeURIComponent('깃허브 로그인을 시작할 수 없습니다'))
  }
  redirect(data.url)
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/')
}
