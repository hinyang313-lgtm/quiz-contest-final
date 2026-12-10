// 브라우저에 내려가도 되는 값만 여기서 읽는다 (공고 2.7.1항).
// SUPABASE_SECRET_KEY 와 OPENROUTER_API_KEY 는 이 파일에서 읽지 않는다.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
export const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? ''

// 공고 2.6.9항: build-sha 는 커밋 번호 앞 7자리.
export function buildSha(): string {
  const sha = process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA ?? ''
  return sha ? sha.slice(0, 7) : 'local'
}

// 공고 2.6.10항: submitter 는 학번 끝 4자리와 이름.
export const SUBMITTER = '1957 양해인'
