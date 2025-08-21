'use client'

import React, { useState, useEffect, ReactNode, useRef } from 'react'
import { 
  ChevronLeftIcon, 
  ChevronRightIcon,
  Bars3Icon,
  XMarkIcon 
} from '@heroicons/react/24/outline'
import { WorkspaceType } from '@/types/workspace.types'
import { useSidebar } from '@/lib/stores/sidebar.store'

export interface CollapsibleSidebarProps {
  workspaceType: WorkspaceType
  children: ReactNode
  className?: string
  collapsedWidth?: number
  expandedWidth?: number
  defaultCollapsed?: boolean
  showToggleButton?: boolean
  overlay?: boolean // 모바일에서 오버레이로 표시할지
  position?: 'left' | 'right'
  resizable?: boolean
  minWidth?: number
  maxWidth?: number
}

export default function CollapsibleSidebar({
  workspaceType,
  children,
  className = '',
  collapsedWidth = 60,
  expandedWidth = 250,
  defaultCollapsed = false,
  showToggleButton = true,
  overlay = false,
  position = 'left',
  resizable = false,
  minWidth = 200,
  maxWidth = 400
}: CollapsibleSidebarProps) {
  const {
    isSidebarCollapsed,
    toggleSidebar,
    setSidebarCollapsed,
    isMobile,
    setIsMobile
  } = useSidebar()

  const [isResizing, setIsResizing] = useState(false)
  const [sidebarWidth, setSidebarWidth] = useState(expandedWidth)
  const [showContent, setShowContent] = useState(true)
  const [isAnimating, setIsAnimating] = useState(false)
  const [touchStartX, setTouchStartX] = useState(0)
  const [touchCurrentX, setTouchCurrentX] = useState(0)
  const sidebarRef = useRef<HTMLDivElement>(null)
  const isCollapsed = isSidebarCollapsed(workspaceType)

  // 화면 크기 감지 (개선된 반응형)
  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth < 768
      const tablet = window.innerWidth >= 768 && window.innerWidth < 1024
      setIsMobile(mobile)
      
      // 모바일에서 데스크톱으로 전환될 때 사이드바 복원
      if (!mobile && isMobile) {
        setSidebarCollapsed(workspaceType, defaultCollapsed)
      }
      
      // 태블릿에서는 기본적으로 축소 상태로 시작
      if (tablet && !isMobile) {
        setSidebarCollapsed(workspaceType, true)
      }
    }

    // 디바운스 적용으로 성능 최적화
    let timeoutId: NodeJS.Timeout
    const debouncedCheckMobile = () => {
      clearTimeout(timeoutId)
      timeoutId = setTimeout(checkMobile, 150)
    }

    checkMobile()
    window.addEventListener('resize', debouncedCheckMobile)
    return () => {
      window.removeEventListener('resize', debouncedCheckMobile)
      clearTimeout(timeoutId)
    }
  }, [isMobile, workspaceType, defaultCollapsed, setIsMobile, setSidebarCollapsed])

  // 초기 설정
  useEffect(() => {
    if (defaultCollapsed !== isCollapsed) {
      setSidebarCollapsed(workspaceType, defaultCollapsed)
    }
  }, [workspaceType, defaultCollapsed, isCollapsed, setSidebarCollapsed])

  // 애니메이션을 위한 콘텐츠 표시 제어 (개선된 버전)
  useEffect(() => {
    if (isCollapsed) {
      setIsAnimating(true)
      const timer = setTimeout(() => {
        setShowContent(false)
        setIsAnimating(false)
      }, 250) // 애니메이션 시간 연장
      return () => clearTimeout(timer)
    } else {
      setIsAnimating(true)
      setShowContent(true)
      const timer = setTimeout(() => setIsAnimating(false), 250)
      return () => clearTimeout(timer)
    }
  }, [isCollapsed])

  // 키보드 네비게이션 지원
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl/Cmd + B로 사이드바 토글
      if ((e.ctrlKey || e.metaKey) && e.key === 'b') {
        e.preventDefault()
        handleToggle()
      }
      // Escape로 모바일에서 사이드바 닫기
      if (e.key === 'Escape' && isMobile && !isCollapsed) {
        handleToggle()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isMobile, isCollapsed])

  // 터치/스와이프 제스처 지원
  const handleTouchStart = (e: React.TouchEvent) => {
    if (!isMobile) return
    setTouchStartX(e.touches[0].clientX)
    setTouchCurrentX(e.touches[0].clientX)
  }

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isMobile) return
    setTouchCurrentX(e.touches[0].clientX)
  }

  const handleTouchEnd = () => {
    if (!isMobile) return
    
    const touchDistance = touchCurrentX - touchStartX
    const threshold = 50 // 최소 스와이프 거리

    if (position === 'left') {
      // 왼쪽 사이드바: 오른쪽으로 스와이프하면 열기, 왼쪽으로 스와이프하면 닫기
      if (touchDistance > threshold && isCollapsed) {
        toggleSidebar(workspaceType)
      } else if (touchDistance < -threshold && !isCollapsed) {
        toggleSidebar(workspaceType)
      }
    } else {
      // 오른쪽 사이드바: 왼쪽으로 스와이프하면 열기, 오른쪽으로 스와이프하면 닫기
      if (touchDistance < -threshold && isCollapsed) {
        toggleSidebar(workspaceType)
      } else if (touchDistance > threshold && !isCollapsed) {
        toggleSidebar(workspaceType)
      }
    }

    setTouchStartX(0)
    setTouchCurrentX(0)
  }

  // 리사이즈 핸들러
  const handleMouseDown = (e: React.MouseEvent) => {
    if (!resizable) return
    
    setIsResizing(true)
    const startX = e.clientX
    const startWidth = sidebarWidth

    const handleMouseMove = (e: MouseEvent) => {
      const diff = position === 'left' ? e.clientX - startX : startX - e.clientX
      const newWidth = Math.min(Math.max(startWidth + diff, minWidth), maxWidth)
      setSidebarWidth(newWidth)
    }

    const handleMouseUp = () => {
      setIsResizing(false)
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
  }

  // 사이드바 토글
  const handleToggle = () => {
    toggleSidebar(workspaceType)
  }

  // 오버레이 클릭 시 사이드바 닫기 (모바일)
  const handleOverlayClick = () => {
    if (isMobile && !isCollapsed) {
      toggleSidebar(workspaceType)
    }
  }

  // 현재 사이드바 너비 계산
  const currentWidth = isCollapsed ? collapsedWidth : (resizable ? sidebarWidth : expandedWidth)

  // 개선된 사이드바 스타일
  const sidebarStyle = {
    width: `${currentWidth}px`,
    transform: isMobile && isCollapsed ? 
      (position === 'left' ? 'translateX(-100%)' : 'translateX(100%)') : 
      'translateX(0)',
    transition: isAnimating ? 
      'width 0.4s cubic-bezier(0.4, 0, 0.2, 1), transform 0.4s cubic-bezier(0.4, 0, 0.2, 1)' :
      'width 0.3s cubic-bezier(0.4, 0, 0.2, 1), transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
    willChange: isAnimating ? 'width, transform' : 'auto', // 성능 최적화
    boxShadow: isMobile && !isCollapsed ? 
      '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)' : 
      'none'
  }

  // 워크스페이스 타입별 테마 색상
  const getThemeColors = () => {
    const themes = {
      [WorkspaceType.PROJECT]: {
        bg: 'bg-slate-900 dark:bg-slate-800',
        border: 'border-slate-700 dark:border-slate-600',
        text: 'text-slate-100',
        hover: 'hover:bg-slate-800 dark:hover:bg-slate-700'
      },
      [WorkspaceType.CHAT]: {
        bg: 'bg-blue-900 dark:bg-blue-800',
        border: 'border-blue-700 dark:border-blue-600',
        text: 'text-blue-100',
        hover: 'hover:bg-blue-800 dark:hover:bg-blue-700'
      },
      [WorkspaceType.DOCUMENT]: {
        bg: 'bg-amber-900 dark:bg-amber-800',
        border: 'border-amber-700 dark:border-amber-600',
        text: 'text-amber-100',
        hover: 'hover:bg-amber-800 dark:hover:bg-amber-700'
      },
      [WorkspaceType.KNOWLEDGE_BASE]: {
        bg: 'bg-emerald-900 dark:bg-emerald-800',
        border: 'border-emerald-700 dark:border-emerald-600',
        text: 'text-emerald-100',
        hover: 'hover:bg-emerald-800 dark:hover:bg-emerald-700'
      }
    }
    return themes[workspaceType] || themes[WorkspaceType.PROJECT]
  }

  const theme = getThemeColors()

  return (
    <>
      {/* 개선된 모바일 오버레이 배경 */}
      {isMobile && !isCollapsed && overlay && (
        <div 
          className={`
            fixed inset-0 bg-black/50 z-40 md:hidden
            transition-opacity duration-300
            ${isAnimating ? 'opacity-0' : 'opacity-100'}
          `}
          onClick={handleOverlayClick}
          role="button"
          aria-label="Close sidebar"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              handleOverlayClick()
            }
          }}
        />
      )}

      {/* 개선된 사이드바 */}
      <div
        ref={sidebarRef}
        className={`
          ${overlay ? 'fixed' : 'relative'} 
          ${position === 'left' ? 'left-0' : 'right-0'} 
          top-0 h-screen z-50
          ${theme.bg} ${theme.border}
          ${position === 'left' ? 'border-r' : 'border-l'}
          ${className}
          ${isAnimating ? 'pointer-events-none' : ''}
        `}
        style={sidebarStyle}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        role="complementary"
        aria-label={`${getWorkspaceDisplayName(workspaceType)} sidebar`}
        aria-expanded={!isCollapsed}
      >
        {/* 사이드바 헤더 */}
        <div className={`
          flex items-center justify-between p-4 
          ${theme.border} border-b min-h-[64px]
        `}>
          {/* 워크스페이스 타입 표시 */}
          {!isCollapsed && showContent && (
            <div className="flex items-center gap-3">
              <div className={`w-8 h-8 rounded-lg ${theme.hover} flex items-center justify-center`}>
                <WorkspaceIcon type={workspaceType} className="w-5 h-5" />
              </div>
              <div>
                <h2 className={`text-sm font-semibold ${theme.text}`}>
                  {getWorkspaceDisplayName(workspaceType)}
                </h2>
                <p className={`text-xs ${theme.text} opacity-70`}>
                  Workspace
                </p>
              </div>
            </div>
          )}

          {/* 축소된 상태에서의 아이콘 */}
          {isCollapsed && (
            <div className="w-full flex justify-center">
              <div className={`w-8 h-8 rounded-lg ${theme.hover} flex items-center justify-center`}>
                <WorkspaceIcon type={workspaceType} className="w-5 h-5" />
              </div>
            </div>
          )}

          {/* 토글 버튼 */}
          {showToggleButton && (
            <button
              onClick={handleToggle}
              className={`
                p-2 rounded-lg ${theme.hover} ${theme.text} 
                transition-colors duration-200
                ${isCollapsed ? 'ml-0' : 'ml-auto'}
              `}
              aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {isMobile ? (
                isCollapsed ? <Bars3Icon className="w-4 h-4" /> : <XMarkIcon className="w-4 h-4" />
              ) : (
                position === 'left' ? (
                  isCollapsed ? <ChevronRightIcon className="w-4 h-4" /> : <ChevronLeftIcon className="w-4 h-4" />
                ) : (
                  isCollapsed ? <ChevronLeftIcon className="w-4 h-4" /> : <ChevronRightIcon className="w-4 h-4" />
                )
              )}
            </button>
          )}
        </div>

        {/* 개선된 사이드바 콘텐츠 */}
        <div className="flex-1 overflow-hidden">
          <div className={`
            h-full transition-all duration-300
            ${showContent ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-4'}
            ${isAnimating ? 'will-change-transform' : ''}
          `}>
            {children}
          </div>
        </div>

        {/* 개선된 리사이즈 핸들 */}
        {resizable && !isCollapsed && !isMobile && (
          <div
            className={`
              absolute ${position === 'left' ? 'right-0' : 'left-0'} top-0 
              w-2 h-full cursor-col-resize group
              hover:bg-blue-500/20 transition-all duration-200
              ${isResizing ? 'bg-blue-500/30' : 'bg-transparent'}
            `}
            onMouseDown={handleMouseDown}
            role="separator"
            aria-label="Resize sidebar"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                e.preventDefault()
                const delta = e.key === 'ArrowLeft' ? -10 : 10
                const adjustment = position === 'left' ? delta : -delta
                const newWidth = Math.min(Math.max(sidebarWidth + adjustment, minWidth), maxWidth)
                setSidebarWidth(newWidth)
              }
            }}
          >
            <div className={`
              w-0.5 h-full bg-blue-500 mx-auto transition-opacity duration-200
              ${isResizing ? 'opacity-100' : 'opacity-0 group-hover:opacity-50'}
            `} />
          </div>
        )}
      </div>
    </>
  )
}

// 워크스페이스 아이콘 컴포넌트
interface WorkspaceIconProps {
  type: WorkspaceType
  className?: string
}

function WorkspaceIcon({ type, className = 'w-5 h-5' }: WorkspaceIconProps) {
  const icons = {
    [WorkspaceType.PROJECT]: (
      <svg className={className} fill="currentColor" viewBox="0 0 24 24">
        <path d="M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z"/>
      </svg>
    ),
    [WorkspaceType.CHAT]: (
      <svg className={className} fill="currentColor" viewBox="0 0 24 24">
        <path d="M20 2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h4l4 4 4-4h4c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"/>
      </svg>
    ),
    [WorkspaceType.DOCUMENT]: (
      <svg className={className} fill="currentColor" viewBox="0 0 24 24">
        <path d="M14,2H6A2,2 0 0,0 4,4V20A2,2 0 0,0 6,22H18A2,2 0 0,0 20,20V8L14,2M18,20H6V4H13V9H18V20Z"/>
      </svg>
    ),
    [WorkspaceType.KNOWLEDGE_BASE]: (
      <svg className={className} fill="currentColor" viewBox="0 0 24 24">
        <path d="M12,3L1,9L12,15L21,9V17H23V9M5,13.18V17.18L12,21L19,17.18V13.18L12,17L5,13.18Z"/>
      </svg>
    )
  }
  return icons[type] || icons[WorkspaceType.PROJECT]
}

// 워크스페이스 타입 표시명
function getWorkspaceDisplayName(type: WorkspaceType): string {
  const names = {
    [WorkspaceType.PROJECT]: 'Projects',
    [WorkspaceType.CHAT]: 'Chat',
    [WorkspaceType.DOCUMENT]: 'Documents', 
    [WorkspaceType.KNOWLEDGE_BASE]: 'Knowledge'
  }
  return names[type] || 'Workspace'
}