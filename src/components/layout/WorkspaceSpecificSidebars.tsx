'use client'

import React, { useState } from 'react'
import { 
  FolderIcon, 
  DocumentIcon, 
  ChatBubbleLeftRightIcon,
  BookOpenIcon,
  PlusIcon,
  MagnifyingGlassIcon,
  HashtagIcon,
  UserGroupIcon,
  ClockIcon,
  StarIcon,
  ArchiveBoxIcon,
  Cog6ToothIcon
} from '@heroicons/react/24/outline'
import { WorkspaceType } from '@/types/workspace.types'

interface SidebarContentProps {
  collapsed: boolean
  workspaceType: WorkspaceType
}

// 공통 컴포넌트들
const SearchInput = ({ collapsed, placeholder }: { collapsed: boolean; placeholder: string }) => {
  if (collapsed) return null
  
  return (
    <div className={`
      relative mb-4 transition-all duration-300 ease-out
      transform ${collapsed ? 'scale-95 opacity-0' : 'scale-100 opacity-100'}
    `}>
      <MagnifyingGlassIcon className={`
        absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-white/60
        transition-colors duration-200
      `} />
      <input
        type="text"
        placeholder={placeholder}
        className={`
          w-full pl-9 pr-4 py-2.5 bg-white/10 border border-white/20 rounded-lg 
          text-sm text-white placeholder-white/60 
          transition-all duration-200 ease-out
          focus:outline-none focus:ring-2 focus:ring-white/40 focus:border-white/30
          focus:bg-white/15 focus:shadow-lg focus:placeholder-white/70
          hover:bg-white/12 hover:border-white/25
        `}
        role="searchbox"
        aria-label={placeholder}
      />
    </div>
  )
}

const SidebarSection = ({ 
  title, 
  collapsed, 
  children,
  icon,
  action
}: { 
  title: string
  collapsed: boolean
  children: React.ReactNode
  icon?: React.ReactNode
  action?: React.ReactNode
}) => {
  if (collapsed) return null

  return (
    <div className={`
      mb-6 transition-all duration-300 ease-out
      transform ${collapsed ? 'scale-95 opacity-0' : 'scale-100 opacity-100'}
    `}>
      <div className="flex items-center justify-between mb-3 group">
        <div className="flex items-center gap-2">
          {icon && (
            <span className={`
              text-white/70 transition-all duration-200
              group-hover:text-white/90 group-hover:scale-110
            `}>
              {icon}
            </span>
          )}
          <h3 className={`
            text-xs font-semibold text-white/70 uppercase tracking-wider
            transition-colors duration-200 group-hover:text-white/90
          `}>
            {title}
          </h3>
        </div>
        {action && (
          <div className="transition-all duration-200 hover:scale-110">
            {action}
          </div>
        )}
      </div>
      <div className={`
        space-y-1.5 transition-all duration-300
        ${collapsed ? 'opacity-0 transform scale-95' : 'opacity-100 transform scale-100'}
      `} role="menu">
        {children}
      </div>
    </div>
  )
}

const NavItem = ({ 
  icon, 
  label, 
  active = false, 
  count,
  onClick,
  collapsed = false 
}: { 
  icon: React.ReactNode
  label: string
  active?: boolean
  count?: number
  onClick?: () => void
  collapsed?: boolean
}) => (
  <button
    onClick={onClick}
    className={`
      w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm 
      transition-all duration-300 ease-out
      transform hover:scale-[1.02] active:scale-[0.98]
      ${active 
        ? 'bg-white/20 text-white font-medium shadow-sm' 
        : 'text-white/80 hover:bg-white/10 hover:text-white hover:shadow-sm'
      }
      ${collapsed ? 'justify-center px-2' : ''}
      focus:outline-none focus:ring-2 focus:ring-white/30 focus:ring-offset-2 
      focus:ring-offset-transparent
    `}
    role="menuitem"
    aria-current={active ? 'page' : undefined}
    title={collapsed ? label : undefined}
  >
    <span className={`flex-shrink-0 transition-transform duration-200 ${active ? 'scale-110' : ''}`}>
      {icon}
    </span>
    {!collapsed && (
      <>
        <span className={`
          flex-1 text-left transition-all duration-200
          ${active ? 'translate-x-0.5' : ''}
        `}>
          {label}
        </span>
        {count !== undefined && (
          <span className={`
            text-xs bg-white/20 px-2 py-0.5 rounded-full
            transition-all duration-200 hover:bg-white/30
            ${active ? 'bg-white/30' : ''}
          `}>
            {count}
          </span>
        )}
      </>
    )}
  </button>
)

// PROJECT 워크스페이스 사이드바
export const ProjectSidebar = ({ collapsed }: SidebarContentProps) => {
  const [activeProject, setActiveProject] = useState('current-project')

  return (
    <div className="p-4 h-full overflow-auto">
      <SearchInput collapsed={collapsed} placeholder="프로젝트 검색..." />
      
      <SidebarSection 
        title="Projects" 
        collapsed={collapsed}
        icon={<FolderIcon className="w-4 h-4" />}
        action={
          <button className="p-1 hover:bg-white/10 rounded">
            <PlusIcon className="w-4 h-4 text-white/70" />
          </button>
        }
      >
        <NavItem 
          icon={<FolderIcon className="w-4 h-4" />}
          label="모든 프로젝트"
          active={activeProject === 'all'}
          count={12}
          onClick={() => setActiveProject('all')}
          collapsed={collapsed}
        />
        <NavItem 
          icon={<ClockIcon className="w-4 h-4" />}
          label="진행 중"
          active={activeProject === 'active'}
          count={5}
          onClick={() => setActiveProject('active')}
          collapsed={collapsed}
        />
        <NavItem 
          icon={<StarIcon className="w-4 h-4" />}
          label="즐겨찾기"
          active={activeProject === 'starred'}
          count={3}
          onClick={() => setActiveProject('starred')}
          collapsed={collapsed}
        />
        <NavItem 
          icon={<ArchiveBoxIcon className="w-4 h-4" />}
          label="완료됨"
          count={7}
          onClick={() => setActiveProject('completed')}
          collapsed={collapsed}
        />
      </SidebarSection>

      <SidebarSection title="빠른 액세스" collapsed={collapsed}>
        <NavItem 
          icon={<Cog6ToothIcon className="w-4 h-4" />}
          label="프로젝트 설정"
          onClick={() => {}}
          collapsed={collapsed}
        />
        <NavItem 
          icon={<UserGroupIcon className="w-4 h-4" />}
          label="팀 멤버"
          count={8}
          onClick={() => {}}
          collapsed={collapsed}
        />
      </SidebarSection>
    </div>
  )
}

// CHAT 워크스페이스 사이드바
export const ChatSidebar = ({ collapsed }: SidebarContentProps) => {
  const [activeChannel, setActiveChannel] = useState('general')

  return (
    <div className="p-4 h-full overflow-auto">
      <SearchInput collapsed={collapsed} placeholder="채널, 메시지 검색..." />
      
      <SidebarSection 
        title="Channels" 
        collapsed={collapsed}
        icon={<HashtagIcon className="w-4 h-4" />}
        action={
          <button className="p-1 hover:bg-white/10 rounded">
            <PlusIcon className="w-4 h-4 text-white/70" />
          </button>
        }
      >
        <NavItem 
          icon={<HashtagIcon className="w-4 h-4" />}
          label="general"
          active={activeChannel === 'general'}
          onClick={() => setActiveChannel('general')}
          collapsed={collapsed}
        />
        <NavItem 
          icon={<HashtagIcon className="w-4 h-4" />}
          label="development"
          active={activeChannel === 'development'}
          count={5}
          onClick={() => setActiveChannel('development')}
          collapsed={collapsed}
        />
        <NavItem 
          icon={<HashtagIcon className="w-4 h-4" />}
          label="design"
          count={2}
          onClick={() => setActiveChannel('design')}
          collapsed={collapsed}
        />
      </SidebarSection>

      <SidebarSection 
        title="Direct Messages" 
        collapsed={collapsed}
        icon={<ChatBubbleLeftRightIcon className="w-4 h-4" />}
      >
        <NavItem 
          icon={<div className="w-6 h-6 bg-green-500 rounded-full flex items-center justify-center text-xs font-semibold">김</div>}
          label="김개발"
          count={3}
          onClick={() => {}}
          collapsed={collapsed}
        />
        <NavItem 
          icon={<div className="w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center text-xs font-semibold">이</div>}
          label="이디자인"
          onClick={() => {}}
          collapsed={collapsed}
        />
      </SidebarSection>

      <SidebarSection title="팀" collapsed={collapsed}>
        <NavItem 
          icon={<UserGroupIcon className="w-4 h-4" />}
          label="온라인 멤버"
          count={5}
          onClick={() => {}}
          collapsed={collapsed}
        />
      </SidebarSection>
    </div>
  )
}

// DOCUMENT 워크스페이스 사이드바
export const DocumentSidebar = ({ collapsed }: SidebarContentProps) => {
  const [activeDoc, setActiveDoc] = useState('getting-started')

  return (
    <div className="p-4 h-full overflow-auto">
      <SearchInput collapsed={collapsed} placeholder="문서 검색..." />
      
      <SidebarSection 
        title="Pages" 
        collapsed={collapsed}
        icon={<DocumentIcon className="w-4 h-4" />}
        action={
          <button className="p-1 hover:bg-white/10 rounded">
            <PlusIcon className="w-4 h-4 text-white/70" />
          </button>
        }
      >
        <NavItem 
          icon={<DocumentIcon className="w-4 h-4" />}
          label="시작하기"
          active={activeDoc === 'getting-started'}
          onClick={() => setActiveDoc('getting-started')}
          collapsed={collapsed}
        />
        <NavItem 
          icon={<DocumentIcon className="w-4 h-4" />}
          label="사용자 가이드"
          active={activeDoc === 'user-guide'}
          onClick={() => setActiveDoc('user-guide')}
          collapsed={collapsed}
        />
        <NavItem 
          icon={<DocumentIcon className="w-4 h-4" />}
          label="API 문서"
          onClick={() => setActiveDoc('api-docs')}
          collapsed={collapsed}
        />
        <NavItem 
          icon={<FolderIcon className="w-4 h-4" />}
          label="회의록"
          count={8}
          onClick={() => {}}
          collapsed={collapsed}
        />
      </SidebarSection>

      <SidebarSection title="템플릿" collapsed={collapsed}>
        <NavItem 
          icon={<DocumentIcon className="w-4 h-4" />}
          label="회의록 템플릿"
          onClick={() => {}}
          collapsed={collapsed}
        />
        <NavItem 
          icon={<DocumentIcon className="w-4 h-4" />}
          label="프로젝트 계획"
          onClick={() => {}}
          collapsed={collapsed}
        />
      </SidebarSection>

      <SidebarSection title="최근 문서" collapsed={collapsed}>
        <NavItem 
          icon={<ClockIcon className="w-4 h-4" />}
          label="최근 편집됨"
          count={5}
          onClick={() => {}}
          collapsed={collapsed}
        />
      </SidebarSection>
    </div>
  )
}

// KNOWLEDGE_BASE 워크스페이스 사이드바
export const KnowledgeBaseSidebar = ({ collapsed }: SidebarContentProps) => {
  const [activeCategory, setActiveCategory] = useState('getting-started')

  return (
    <div className="p-4 h-full overflow-auto">
      <SearchInput collapsed={collapsed} placeholder="지식베이스 검색..." />
      
      <SidebarSection 
        title="Categories" 
        collapsed={collapsed}
        icon={<BookOpenIcon className="w-4 h-4" />}
        action={
          <button className="p-1 hover:bg-white/10 rounded">
            <PlusIcon className="w-4 h-4 text-white/70" />
          </button>
        }
      >
        <NavItem 
          icon={<BookOpenIcon className="w-4 h-4" />}
          label="시작하기"
          active={activeCategory === 'getting-started'}
          onClick={() => setActiveCategory('getting-started')}
          collapsed={collapsed}
        />
        <NavItem 
          icon={<BookOpenIcon className="w-4 h-4" />}
          label="튜토리얼"
          count={12}
          onClick={() => setActiveCategory('tutorials')}
          collapsed={collapsed}
        />
        <NavItem 
          icon={<BookOpenIcon className="w-4 h-4" />}
          label="API 레퍼런스"
          count={45}
          onClick={() => setActiveCategory('api-reference')}
          collapsed={collapsed}
        />
        <NavItem 
          icon={<BookOpenIcon className="w-4 h-4" />}
          label="FAQ"
          count={28}
          onClick={() => setActiveCategory('faq')}
          collapsed={collapsed}
        />
      </SidebarSection>

      <SidebarSection title="인기 글" collapsed={collapsed}>
        <NavItem 
          icon={<StarIcon className="w-4 h-4" />}
          label="자주 찾는 내용"
          onClick={() => {}}
          collapsed={collapsed}
        />
        <NavItem 
          icon={<ClockIcon className="w-4 h-4" />}
          label="최근 업데이트"
          count={3}
          onClick={() => {}}
          collapsed={collapsed}
        />
      </SidebarSection>

      <SidebarSection title="관리" collapsed={collapsed}>
        <NavItem 
          icon={<Cog6ToothIcon className="w-4 h-4" />}
          label="카테고리 관리"
          onClick={() => {}}
          collapsed={collapsed}
        />
        <NavItem 
          icon={<UserGroupIcon className="w-4 h-4" />}
          label="기여자"
          count={12}
          onClick={() => {}}
          collapsed={collapsed}
        />
      </SidebarSection>
    </div>
  )
}

// 메인 export 함수
export function getWorkspaceSidebar(workspaceType: WorkspaceType) {
  switch (workspaceType) {
    case WorkspaceType.PROJECT:
      return ProjectSidebar
    case WorkspaceType.CHAT:
      return ChatSidebar
    case WorkspaceType.DOCUMENT:
      return DocumentSidebar
    case WorkspaceType.KNOWLEDGE_BASE:
      return KnowledgeBaseSidebar
    default:
      return ProjectSidebar
  }
}