'use client'

import React, { useState, useEffect, ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { WorkspaceType } from '@/types/workspace.types'
import { 
  ChevronLeftIcon, 
  ChevronRightIcon,
  Bars3Icon 
} from '@heroicons/react/24/outline'

// 워크스페이스 타입별 레이아웃 구성
interface WorkspaceLayoutConfig {
  sidebarWidth: {
    collapsed: number
    expanded: number
  }
  showRightPanel?: boolean
  rightPanelWidth?: number
  allowSidebarToggle: boolean
  defaultCollapsed: boolean
}

const WORKSPACE_LAYOUTS: Record<WorkspaceType, WorkspaceLayoutConfig> = {
  [WorkspaceType.PROJECT]: {
    sidebarWidth: { collapsed: 60, expanded: 250 },
    showRightPanel: true,
    rightPanelWidth: 300,
    allowSidebarToggle: true,
    defaultCollapsed: false
  },
  [WorkspaceType.CHAT]: {
    sidebarWidth: { collapsed: 60, expanded: 200 },
    showRightPanel: true,
    rightPanelWidth: 280,
    allowSidebarToggle: true,
    defaultCollapsed: false
  },
  [WorkspaceType.DOCUMENT]: {
    sidebarWidth: { collapsed: 60, expanded: 180 },
    showRightPanel: true,
    rightPanelWidth: 260,
    allowSidebarToggle: true,
    defaultCollapsed: false
  },
  [WorkspaceType.KNOWLEDGE_BASE]: {
    sidebarWidth: { collapsed: 60, expanded: 280 },
    showRightPanel: true,
    rightPanelWidth: 320,
    allowSidebarToggle: true,
    defaultCollapsed: false
  }
}

export interface AdaptiveWorkspaceLayoutProps {
  children: ReactNode
  workspaceType: WorkspaceType
  sidebarContent?: ReactNode
  rightPanelContent?: ReactNode
  className?: string
  onSidebarToggle?: (collapsed: boolean) => void
}

// 사이드바 상태를 로컬 스토리지에 저장하기 위한 키
const getSidebarStorageKey = (workspaceType: WorkspaceType) => 
  `workly-sidebar-${workspaceType}`

export default function AdaptiveWorkspaceLayout({
  children,
  workspaceType,
  sidebarContent,
  rightPanelContent,
  className = '',
  onSidebarToggle
}: AdaptiveWorkspaceLayoutProps) {
  const pathname = usePathname()
  const layoutConfig = WORKSPACE_LAYOUTS[workspaceType]
  
  // 사이드바 접힘 상태 관리
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(
    layoutConfig.defaultCollapsed
  )
  const [isRightPanelOpen, setIsRightPanelOpen] = useState(false)
  const [isMobile, setIsMobile] = useState(false)

  // 로컬 스토리지에서 사이드바 상태 복원
  useEffect(() => {
    const savedState = localStorage.getItem(getSidebarStorageKey(workspaceType))
    if (savedState !== null) {
      setIsSidebarCollapsed(JSON.parse(savedState))
    }
  }, [workspaceType])

  // 화면 크기 감지
  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth < 768
      setIsMobile(mobile)
      // 모바일에서는 기본적으로 사이드바를 접음
      if (mobile && !isSidebarCollapsed) {
        setIsSidebarCollapsed(true)
      }
    }

    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [isSidebarCollapsed])

  // 사이드바 토글 핸들러
  const handleSidebarToggle = () => {
    if (!layoutConfig.allowSidebarToggle) return
    
    const newState = !isSidebarCollapsed
    setIsSidebarCollapsed(newState)
    localStorage.setItem(getSidebarStorageKey(workspaceType), JSON.stringify(newState))
    onSidebarToggle?.(newState)
  }

  // 우측 패널 토글 핸들러
  const handleRightPanelToggle = () => {
    setIsRightPanelOpen(!isRightPanelOpen)
  }

  // 현재 사이드바 너비 계산
  const sidebarWidth = isSidebarCollapsed 
    ? layoutConfig.sidebarWidth.collapsed 
    : layoutConfig.sidebarWidth.expanded

  // 메인 콘텐츠 영역 스타일 계산
  const getMainContentStyle = () => {
    let marginLeft = sidebarWidth
    let marginRight = 0

    if (isRightPanelOpen && layoutConfig.showRightPanel) {
      marginRight = layoutConfig.rightPanelWidth || 0
    }

    // 모바일에서는 사이드바가 오버레이로 표시
    if (isMobile) {
      marginLeft = 0
      marginRight = 0
    }

    return {
      marginLeft: `${marginLeft}px`,
      marginRight: `${marginRight}px`,
      transition: 'margin 0.3s cubic-bezier(0.4, 0, 0.2, 1)'
    }
  }

  // 워크스페이스 타입별 배경색 및 테마
  const getWorkspaceTheme = () => {
    switch (workspaceType) {
      case WorkspaceType.PROJECT:
        return 'bg-slate-50 dark:bg-slate-900'
      case WorkspaceType.CHAT:
        return 'bg-blue-50 dark:bg-blue-900/20'
      case WorkspaceType.DOCUMENT:
        return 'bg-amber-50 dark:bg-amber-900/20'
      case WorkspaceType.KNOWLEDGE_BASE:
        return 'bg-emerald-50 dark:bg-emerald-900/20'
      default:
        return 'bg-gray-50 dark:bg-gray-900'
    }
  }

  return (
    <div className={`min-h-screen ${getWorkspaceTheme()} ${className}`}>
      {/* 좌측 사이드바 */}
      {sidebarContent && (
        <>
          {/* 모바일 오버레이 배경 */}
          {isMobile && !isSidebarCollapsed && (
            <div 
              className="fixed inset-0 bg-black/50 z-40"
              onClick={handleSidebarToggle}
            />
          )}
          
          <aside 
            className={`
              fixed left-0 top-0 h-screen bg-white dark:bg-gray-800 
              border-r border-gray-200 dark:border-gray-700 z-50
              transition-all duration-300 cubic-bezier(0.4, 0, 0.2, 1)
              ${isMobile 
                ? isSidebarCollapsed 
                  ? '-translate-x-full' 
                  : 'translate-x-0 shadow-xl'
                : 'translate-x-0'
              }
            `}
            style={{ 
              width: `${sidebarWidth}px`,
            }}
          >
            {/* 사이드바 헤더 */}
            <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
              {!isSidebarCollapsed && (
                <h2 className="text-sm font-semibold text-gray-900 dark:text-white">
                  {workspaceType.charAt(0).toUpperCase() + workspaceType.slice(1).replace('_', ' ')}
                </h2>
              )}
              
              {/* 사이드바 토글 버튼 */}
              {layoutConfig.allowSidebarToggle && (
                <button
                  onClick={handleSidebarToggle}
                  className={`
                    p-2 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700 
                    text-gray-500 dark:text-gray-400 transition-colors
                    ${isSidebarCollapsed ? 'ml-auto' : ''}
                  `}
                >
                  {isMobile ? (
                    <Bars3Icon className="w-4 h-4" />
                  ) : isSidebarCollapsed ? (
                    <ChevronRightIcon className="w-4 h-4" />
                  ) : (
                    <ChevronLeftIcon className="w-4 h-4" />
                  )}
                </button>
              )}
            </div>

            {/* 사이드바 콘텐츠 */}
            <div className="flex-1 overflow-auto">
              {sidebarContent}
            </div>
          </aside>
        </>
      )}

      {/* 우측 패널 */}
      {layoutConfig.showRightPanel && rightPanelContent && (
        <aside 
          className={`
            fixed right-0 top-0 h-screen bg-white dark:bg-gray-800 
            border-l border-gray-200 dark:border-gray-700 z-40
            transition-transform duration-300 cubic-bezier(0.4, 0, 0.2, 1)
            ${isRightPanelOpen ? 'translate-x-0' : 'translate-x-full'}
          `}
          style={{ width: `${layoutConfig.rightPanelWidth}px` }}
        >
          {/* 우측 패널 헤더 */}
          <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
              Details
            </h3>
            <button
              onClick={handleRightPanelToggle}
              className="p-2 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400"
            >
              <ChevronRightIcon className="w-4 h-4" />
            </button>
          </div>

          {/* 우측 패널 콘텐츠 */}
          <div className="flex-1 overflow-auto">
            {rightPanelContent}
          </div>
        </aside>
      )}

      {/* 메인 콘텐츠 영역 */}
      <main 
        className="min-h-screen transition-all duration-300 cubic-bezier(0.4, 0, 0.2, 1)"
        style={getMainContentStyle()}
      >
        {/* 모바일에서 사이드바 토글 버튼 */}
        {isMobile && sidebarContent && (
          <div className="sticky top-0 z-30 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
            <div className="flex items-center justify-between p-4">
              <button
                onClick={handleSidebarToggle}
                className="p-2 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400"
              >
                <Bars3Icon className="w-5 h-5" />
              </button>
              
              {/* 우측 패널 토글 버튼 (모바일) */}
              {layoutConfig.showRightPanel && rightPanelContent && (
                <button
                  onClick={handleRightPanelToggle}
                  className="p-2 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400"
                >
                  Details
                </button>
              )}
            </div>
          </div>
        )}

        {/* 메인 콘텐츠 */}
        <div className="p-6">
          {children}
        </div>
      </main>
    </div>
  )
}

// 워크스페이스 타입별 사이드바 콘텐츠 컴포넌트들
export const ProjectSidebar = ({ collapsed }: { collapsed: boolean }) => (
  <div className="p-4">
    {!collapsed && (
      <div className="space-y-4">
        <div>
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
            Projects
          </h3>
          <nav className="space-y-1">
            <a href="#" className="block px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-md">
              All Projects
            </a>
            <a href="#" className="block px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-md">
              Active
            </a>
            <a href="#" className="block px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-md">
              Archived
            </a>
          </nav>
        </div>
      </div>
    )}
  </div>
)

export const ChatSidebar = ({ collapsed }: { collapsed: boolean }) => (
  <div className="p-4">
    {!collapsed && (
      <div className="space-y-4">
        <div>
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
            Channels
          </h3>
          <nav className="space-y-1">
            <a href="#" className="block px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-md">
              # general
            </a>
            <a href="#" className="block px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-md">
              # development
            </a>
          </nav>
        </div>
      </div>
    )}
  </div>
)

export const DocumentSidebar = ({ collapsed }: { collapsed: boolean }) => (
  <div className="p-4">
    {!collapsed && (
      <div className="space-y-4">
        <div>
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
            Pages
          </h3>
          <nav className="space-y-1">
            <a href="#" className="block px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-md">
              Getting Started
            </a>
            <a href="#" className="block px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-md">
              Documentation
            </a>
          </nav>
        </div>
      </div>
    )}
  </div>
)

export const KnowledgeBaseSidebar = ({ collapsed }: { collapsed: boolean }) => (
  <div className="p-4">
    {!collapsed && (
      <div className="space-y-4">
        <div>
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
            Categories
          </h3>
          <nav className="space-y-1">
            <a href="#" className="block px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-md">
              Getting Started
            </a>
            <a href="#" className="block px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-md">
              Tutorials
            </a>
            <a href="#" className="block px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-md">
              API Reference
            </a>
          </nav>
        </div>
      </div>
    )}
  </div>
)