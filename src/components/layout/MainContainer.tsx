'use client'

import { ReactNode } from 'react'

interface MainContainerProps {
  children: ReactNode
  className?: string
}

/**
 * 메인 컨텐츠 영역 컨테이너
 * - 데스크톱 (lg+): 720px 고정폭, 중앙 정렬, 패딩 없음
 * - 태블릿 (md): 24px 좌우 패딩
 * - 모바일 (sm): 24px 좌우 패딩  
 * - 소형 모바일: 16px 좌우 패딩 (터치 영역 확보)
 */
export default function MainContainer({ children, className = '' }: MainContainerProps) {
  return (
    <main 
      id="main-content"
      className={`
        w-full 
        max-w-[720px] 
        mx-auto 
        px-4 sm:px-6 md:px-6 lg:px-0
        ${className}
      `}
      role="main"
      aria-label="주요 콘텐츠"
    >
      {children}
    </main>
  )
}