'use server'

import { redirect } from 'next/navigation'
import { safeInternalPath } from '@/lib/route-types'
import { createClient } from '@/lib/supabase/server'
import { blockedMessage } from '@/lib/errors'

/**
 * 첫 로그인 뒤 역할을 한 번 정한다 (공고 2.1절).
 *
 * 한 번 정한 역할은 바꿀 수 없다. 이 액션은 insert 만 한다. DB 쪽에서도
 * qz_profiles 에 update 정책이 없고 update 권한도 회수되어 있어
 * 어떤 경로로도 바꿀 수 없다 (db/schema.sql 4절·5절).
 */
export async function chooseRole(formData: FormData) {
  const role = String(formData.get('role') ?? '')
  const displayName = String(formData.get('display_name') ?? '').trim()
  // 폼의 hidden next 도 보내는 쪽이 고칠 수 있으므로 여기서도 검사한다.
  const next = safeInternalPath(String(formData.get('next') ?? '/'))

  const fail = (msg: string) =>
    redirect('/role?next=' + encodeURIComponent(next) + '&error=' + encodeURIComponent(msg))

  if (role !== 'setter' && role !== 'player') fail('역할을 고르세요')
  if (displayName.length < 1 || displayName.length > 20) fail('이름은 1~20자여야 합니다')
  if (/[\n\r\t]/.test(displayName)) fail('이름에 줄바꿈을 넣을 수 없습니다')

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // 이미 정했으면 다시 정하지 않는다.
  const { data: existing } = await supabase
    .from('qz_profiles')
    .select('role')
    .eq('user_id', user.id)
    .maybeSingle()
  if (existing) redirect(next)

  // user_id 는 클라이언트가 보낸 값이 아니라 서버 세션에서 가져온다.
  const { error } = await supabase
    .from('qz_profiles')
    .insert({ user_id: user.id, display_name: displayName, role })

  if (error) fail(blockedMessage(error))
  redirect(next)
}
