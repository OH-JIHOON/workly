'use client'

import React, { useState, useRef, useEffect, KeyboardEvent } from 'react'
import { WorkspaceType } from '@/types/workspace.types'
import { getWorkspaceTheme, WORKSPACE_TYPE_LABELS } from '@/lib/themes/workspace-themes'
import { 
  FolderIcon,
  ChatBubbleLeftRightIcon,
  DocumentTextIcon,
  BookOpenIcon
} from '@heroicons/react/24/outline'

interface WorkspaceTypeOption {
  type: WorkspaceType
  title: string
  description: string
  icon: React.ReactNode
  color: string
  bgColor: string
  borderColor: string
  hoverColor: string
  features: string[]
}

interface WorkspaceTypeSelectorProps {
  selectedType?: WorkspaceType
  onTypeSelect: (type: WorkspaceType) => void
  className?: string
  size?: 'sm' | 'md' | 'lg'
  layout?: 'grid' | 'list'
  showDescription?: boolean
  showFeatures?: boolean
}

// 워크스페이스 타입별 아이콘 매핑
const WORKSPACE_ICONS = {
  [WorkspaceType.PROJECT]: FolderIcon,
  [WorkspaceType.CHAT]: ChatBubbleLeftRightIcon,
  [WorkspaceType.DOCUMENT]: DocumentTextIcon,
  [WorkspaceType.KNOWLEDGE_BASE]: BookOpenIcon
}

// 워크스페이스 타입별 설명과 기능
const WORKSPACE_DESCRIPTIONS = {
  [WorkspaceType.PROJECT]: {
    description: '작업과 태스크를 체계적으로 관리하는 프로젝트 워크스페이스',
    features: ['태스크 관리', '진행률 추적', '팀 협업', '일정 관리', '리소스 할당']
  },
  [WorkspaceType.CHAT]: {
    description: '실시간 메시지와 소통을 위한 채팅 워크스페이스',
    features: ['실시간 채팅', '파일 공유', '채널 관리', '알림 설정', '음성/영상 통화']
  },
  [WorkspaceType.DOCUMENT]: {
    description: '공동 문서 작성과 편집을 위한 문서 워크스페이스',
    features: ['리치 에디터', '실시간 편집', '버전 관리', '댓글 시스템', '템플릿 기능']
  },
  [WorkspaceType.KNOWLEDGE_BASE]: {
    description: '팀의 지식과 정보를 체계적으로 관리하는 워크스페이스',
    features: ['지식 정리', '카테고리 관리', '검색 최적화', 'FAQ 시스템', '태그 시스템']
  }
}

// 동적 워크스페이스 타입 옵션 생성
const createWorkspaceTypeOptions = (): WorkspaceTypeOption[] => {
  return Object.values(WorkspaceType).map(type => {
    const theme = getWorkspaceTheme(type)
    const IconComponent = WORKSPACE_ICONS[type]
    const description = WORKSPACE_DESCRIPTIONS[type]
    
    return {
      type,
      title: WORKSPACE_TYPE_LABELS[type],
      description: description.description,
      icon: <IconComponent className="w-6 h-6" />,
      color: theme.text.primary,
      bgColor: theme.background.primary,
      borderColor: `${theme.border.default} ${theme.border.hover}`,
      hoverColor: theme.background.hover,
      features: description.features
    }
  })
}

const WORKSPACE_TYPE_OPTIONS = createWorkspaceTypeOptions()

export default function WorkspaceTypeSelector({
  selectedType,
  onTypeSelect,
  className = '',
  size = 'md',
  layout = 'grid',
  showDescription = true,
  showFeatures = false
}: WorkspaceTypeSelectorProps) {
  const [hoveredType, setHoveredType] = useState<WorkspaceType | null>(null)
  const [focusedIndex, setFocusedIndex] = useState<number>(-1)
  const containerRef = useRef<HTMLDivElement>(null)
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([])

  // 키보드 네비게이션을 위한 포커스 관리
  useEffect(() => {
    if (focusedIndex >= 0 && buttonRefs.current[focusedIndex]) {
      buttonRefs.current[focusedIndex]?.focus()
    }
  }, [focusedIndex])

  // 선택된 타입이 변경될 때 해당 버튼에 포커스 설정
  useEffect(() => {
    if (selectedType) {
      const selectedIndex = WORKSPACE_TYPE_OPTIONS.findIndex(opt => opt.type === selectedType)
      if (selectedIndex >= 0) {
        setFocusedIndex(selectedIndex)
      }
    }
  }, [selectedType])

  // 키보드 이벤트 핸들러
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const { key } = event
    const maxIndex = WORKSPACE_TYPE_OPTIONS.length - 1

    switch (key) {
      case 'ArrowRight':
      case 'ArrowDown':
        event.preventDefault()
        setFocusedIndex(prev => prev >= maxIndex ? 0 : prev + 1)
        break
      case 'ArrowLeft':
      case 'ArrowUp':
        event.preventDefault()
        setFocusedIndex(prev => prev <= 0 ? maxIndex : prev - 1)
        break
      case 'Home':
        event.preventDefault()
        setFocusedIndex(0)
        break
      case 'End':
        event.preventDefault()
        setFocusedIndex(maxIndex)
        break
      case 'Enter':
      case ' ':
        event.preventDefault()
        if (focusedIndex >= 0) {
          onTypeSelect(WORKSPACE_TYPE_OPTIONS[focusedIndex].type)
        }
        break
    }
  }

  const getSizeClasses = () => {
    if (layout === 'list') {
      switch (size) {
        case 'sm': return 'space-y-2'
        case 'lg': return 'space-y-4'
        default: return 'space-y-3'
      }
    }
    
    // 그리드 레이아웃 - 모바일 우선 반응형
    switch (size) {
      case 'sm':
        return 'grid grid-cols-1 sm:grid-cols-2 gap-3'
      case 'lg':
        return 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6'
      default:
        return 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4'
    }
  }

  const getCardPadding = () => {
    // 터치 영역 최적화 - 최소 44px 보장
    switch (size) {
      case 'sm': return 'p-4 min-h-[48px]' // 44px + 패딩 여유
      case 'lg': return 'p-6 min-h-[56px]'
      default: return 'p-5 min-h-[52px]'
    }
  }

  const getMinTouchTarget = () => {
    // WCAG 2.1 AA 기준 최소 터치 타겟 사이즈
    return 'min-h-[44px] min-w-[44px]'
  }

  return (
    <div className={`${className}`}>
      {/* 헤더 */}
      <div className="mb-4">
        <h3 id="workspace-type-selector-title" className="text-lg font-semibold text-gray-900 dark:text-white mb-1">
          워크스페이스 타입 선택
        </h3>
        <p id="workspace-type-selector-description" className="text-sm text-gray-600 dark:text-gray-300">
          목적에 맞는 워크스페이스 타입을 선택해주세요. 방향키로 탐색하고 Enter 또는 Space로 선택하세요.
        </p>
      </div>

      {/* 타입 선택 카드들 */}
      <div 
        ref={containerRef}
        className={getSizeClasses()}
        role="radiogroup"
        aria-labelledby="workspace-type-selector-title"
        aria-describedby="workspace-type-selector-description"
        onKeyDown={handleKeyDown}
        tabIndex={-1}
      >
        {WORKSPACE_TYPE_OPTIONS.map((option, index) => {
          const isSelected = selectedType === option.type
          const isHovered = hoveredType === option.type
          const isFocused = focusedIndex === index

          return (
            <button
              key={option.type}
              ref={(el) => { buttonRefs.current[index] = el }}
              onClick={() => onTypeSelect(option.type)}
              onMouseEnter={() => setHoveredType(option.type)}
              onMouseLeave={() => setHoveredType(null)}
              onFocus={() => setFocusedIndex(index)}
              onBlur={() => setFocusedIndex(-1)}
              className={`
                ${getCardPadding()} ${getMinTouchTarget()}
                border-2 rounded-xl text-left w-full
                transition-all duration-300 ease-out
                transform hover:scale-[1.02] active:scale-[0.98]
                focus:outline-none focus:ring-2 focus:ring-offset-2
                ${isSelected 
                  ? `${option.bgColor} ${option.borderColor.replace('hover:', '')} ring-2 ring-offset-2 ring-${option.color.split('-')[1]}-300 shadow-lg` 
                  : `bg-white ${option.borderColor} ${option.hoverColor} shadow-sm hover:shadow-md`
                }
                ${isFocused ? `ring-2 ring-offset-2 ring-${option.color.split('-')[1]}-300` : ''}
                ${option.color.replace('text-', 'focus:ring-')}
                contrast-more:border-4 contrast-more:border-gray-800
                dark:contrast-more:border-white
                dark:bg-gray-800 dark:border-gray-600
                dark:hover:bg-gray-700 dark:text-white
              `}
              role="radio"
              aria-checked={isSelected}
              aria-describedby={`${option.type}-description`}
              aria-label={`${option.title} 워크스페이스 타입 선택`}
              tabIndex={isSelected ? 0 : -1}
            >
              {/* 아이콘과 제목 */}
              <div className="flex items-center gap-3 mb-2">
                <div className={`
                  p-2 rounded-lg transition-all duration-200 flex-shrink-0
                  ${isSelected || isHovered || isFocused ? option.bgColor : 'bg-gray-100 dark:bg-gray-700'}
                  ${option.color}
                  ${size === 'sm' ? 'p-1.5' : size === 'lg' ? 'p-3' : 'p-2'}
                `}>
                  {React.cloneElement(option.icon as React.ReactElement, {
                    className: `${size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-7 h-7' : 'w-5 h-5'}`
                  })}
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className={`
                    font-semibold transition-colors duration-200 truncate
                    ${isSelected ? option.color : 'text-gray-900 dark:text-white'}
                    ${size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-lg' : 'text-base'}
                  `}>
                    {option.title}
                  </h4>
                  {isSelected && (
                    <div className="text-xs text-gray-600 dark:text-gray-300 mt-1">
                      선택됨
                    </div>
                  )}
                </div>
              </div>

              {/* 설명 */}
              {showDescription && (
                <p id={`${option.type}-description`} className={`
                  text-gray-600 dark:text-gray-300 leading-relaxed
                  ${size === 'sm' ? 'text-xs' : 'text-sm'}
                  ${isSelected ? 'text-gray-700 dark:text-gray-200' : ''}
                `}>
                  {option.description}
                </p>
              )}

              {/* 주요 기능 (옵션) */}
              {showFeatures && (
                <div className="mt-3 pt-3 border-t border-gray-200 dark:border-gray-600">
                  <div className="flex flex-wrap gap-1">
                    {option.features.slice(0, 3).map((feature) => (
                      <span 
                        key={feature}
                        className={`
                          px-2 py-1 rounded-md text-xs transition-colors duration-200
                          ${isSelected 
                            ? `${option.bgColor} ${option.color}` 
                            : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300'
                          }
                        `}
                      >
                        {feature}
                      </span>
                    ))}
                    {option.features.length > 3 && (
                      <span className="text-xs text-gray-400 dark:text-gray-500">
                        +{option.features.length - 3}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </button>
          )
        })}
      </div>

      {/* 선택된 타입의 전체 기능 표시 (옵션) */}
      {selectedType && showFeatures && (
        <div className="mt-6 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-600">
          <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-2">
            {WORKSPACE_TYPE_OPTIONS.find(opt => opt.type === selectedType)?.title} 주요 기능
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {WORKSPACE_TYPE_OPTIONS
              .find(opt => opt.type === selectedType)?.features
              .map((feature) => (
                <div key={feature} className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                  <div className="w-1.5 h-1.5 bg-gray-400 dark:bg-gray-500 rounded-full flex-shrink-0"></div>
                  <span className="break-words">{feature}</span>
                </div>
              ))
            }
          </div>
        </div>
      )}
    </div>
  )
}

// 워크스페이스 타입별 테마 유틸리티 함수들
export const getWorkspaceTypeTheme = (type: WorkspaceType) => {
  return WORKSPACE_TYPE_OPTIONS.find(option => option.type === type) || WORKSPACE_TYPE_OPTIONS[0]
}

export const getWorkspaceTypeIcon = (type: WorkspaceType, className = 'w-5 h-5') => {
  const option = WORKSPACE_TYPE_OPTIONS.find(opt => opt.type === type)
  if (!option) return <FolderIcon className={className} />
  
  return React.cloneElement(option.icon as React.ReactElement, { className })
}

export const getWorkspaceTypeColors = (type: WorkspaceType) => {
  const option = getWorkspaceTypeTheme(type)
  return {
    color: option.color,
    bgColor: option.bgColor,
    borderColor: option.borderColor,
    hoverColor: option.hoverColor
  }
}