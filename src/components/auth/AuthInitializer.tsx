'use client'

import { useEffect } from 'react'
import { useAuth } from '@/lib/stores/auth.store'

/**
 * Auth 초기화 전용 클라이언트 컴포넌트
 * layout.tsx를 서버 컴포넌트로 유지하기 위해 분리
 */
export function AuthInitializer() {
  useEffect(() => {
    useAuth.getState().init()
  }, [])

  return null
}
