'use client'
// 브라우저용 Supabase 클라이언트. publishable 키만 쓴다 (공고 2.7.1항).
import { createBrowserClient } from '@supabase/ssr'
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../env'

export function createClient() {
  return createBrowserClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)
}
