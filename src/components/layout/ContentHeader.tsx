'use client'

import { ArrowLeftIcon } from '@heroicons/react/24/outline'

interface ContentHeaderProps {
  title: string
  className?: string
  showBackButton?: boolean
  onBack?: () => void
}

/**
 * 콘텐츠 헤더 컴포넌트
 * 페이지 제목만 담당하는 단순한 헤더
 * 네비게이션 요소들은 UnifiedLayout에서 처리
 */
export default function ContentHeader({ title, className = '', showBackButton = false, onBack }: ContentHeaderProps) {
  return (
    <header 
      className={`sticky top-0 h-[60px] bg-background z-50 w-full ${className}`}
      role="banner"
    >
      <div className="w-full max-w-[720px] mx-auto h-full flex items-center px-6 md:px-0">
        {showBackButton && (
          <button
            onClick={onBack}
            className="p-2 -ml-2 mr-2 text-gray-600 hover:text-gray-900 transition-colors rounded-lg hover:bg-gray-100"
            aria-label="이전으로"
          >
            <ArrowLeftIcon className="w-5 h-5" />
          </button>
        )}
        <h1 className={`workly-page-title ${showBackButton ? '' : 'flex-1 text-center'}`}>
          {title}
        </h1>
      </div>
    </header>
  )
}