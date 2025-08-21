'use client';

import React, { useState, useRef, useEffect } from 'react';
import { SortOption, SortDirection } from '@/types/work.types';

interface SortDropdownProps {
  currentSortBy: SortOption;
  currentSortDirection: SortDirection;
  onSortChange: (sortBy: SortOption, sortDirection?: SortDirection) => void;
  className?: string;
}

// 정렬 옵션 설정
const sortOptionConfig = {
  [SortOption.IMPORTANCE]: {
    label: '중요도',
    icon: '⭐',
    description: 'AI가 계산한 중요도 순으로 정렬',
    defaultDirection: SortDirection.DESC,
    allowBothDirections: false // 중요도는 높은 순으로만
  },
  [SortOption.DUE_DATE]: {
    label: '마감일',
    icon: '📅',
    description: '마감일 기준으로 정렬',
    defaultDirection: SortDirection.ASC,
    allowBothDirections: true
  },
  [SortOption.CREATION_DATE]: {
    label: '생성일',
    icon: '📝',
    description: '생성된 날짜 순으로 정렬',
    defaultDirection: SortDirection.DESC,
    allowBothDirections: true
  },
  [SortOption.PRIORITY]: {
    label: '우선순위',
    icon: '🔥',
    description: '우선순위 레벨로 정렬',
    defaultDirection: SortDirection.DESC,
    allowBothDirections: true
  },
  [SortOption.TITLE]: {
    label: '이름',
    icon: '🔤',
    description: '제목의 가나다/알파벳순으로 정렬',
    defaultDirection: SortDirection.ASC,
    allowBothDirections: true
  },
  [SortOption.STATUS]: {
    label: '상태',
    icon: '📊',
    description: '작업 상태별로 정렬',
    defaultDirection: SortDirection.DESC,
    allowBothDirections: true
  },
  [SortOption.ASSIGNEE]: {
    label: '담당자',
    icon: '👤',
    description: '담당자명으로 정렬',
    defaultDirection: SortDirection.ASC,
    allowBothDirections: true
  }
} as const;

// 정렬 방향 설정
const sortDirectionConfig = {
  [SortDirection.ASC]: {
    label: '오름차순',
    icon: '↑',
    shortLabel: '낮은 순'
  },
  [SortDirection.DESC]: {
    label: '내림차순',
    icon: '↓',
    shortLabel: '높은 순'
  }
} as const;

// 정렬 방향 레이블을 정렬 타입에 따라 동적으로 생성
function getSortDirectionLabel(sortBy: SortOption, direction: SortDirection): string {
  const config = sortOptionConfig[sortBy];
  const dirConfig = sortDirectionConfig[direction];
  
  switch (sortBy) {
    case SortOption.DUE_DATE:
      return direction === SortDirection.ASC ? '빠른 순' : '늦은 순';
    case SortOption.CREATION_DATE:
      return direction === SortDirection.ASC ? '오래된 순' : '최신 순';
    case SortOption.TITLE:
      return direction === SortDirection.ASC ? '가나다 순' : '하파타 순';
    case SortOption.PRIORITY:
      return direction === SortDirection.DESC ? '높은 순' : '낮은 순';
    default:
      return dirConfig.shortLabel;
  }
}

export function SortDropdown({
  currentSortBy,
  currentSortDirection,
  onSortChange,
  className = ''
}: SortDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const currentConfig = sortOptionConfig[currentSortBy];

  // 외부 클릭 감지
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isOpen]);

  // 정렬 옵션 변경
  const handleSortOptionChange = (sortBy: SortOption) => {
    const config = sortOptionConfig[sortBy];
    const newDirection = sortBy === currentSortBy ? currentSortDirection : config.defaultDirection;
    onSortChange(sortBy, newDirection);
    setIsOpen(false);
  };

  // 정렬 방향 토글 (현재 선택된 정렬 옵션에서만)
  const handleDirectionToggle = () => {
    if (!currentConfig.allowBothDirections) return;
    
    const newDirection = currentSortDirection === SortDirection.ASC 
      ? SortDirection.DESC 
      : SortDirection.ASC;
    onSortChange(currentSortBy, newDirection);
  };

  return (
    <div className={`sort-dropdown relative ${className}`}>
      {/* 간결한 메인 버튼 */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
        title={`정렬: ${currentConfig.label}${currentConfig.allowBothDirections ? ` (${getSortDirectionLabel(currentSortBy, currentSortDirection)})` : ''}`}
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4h13M3 8h9m-9 4h6m4 0l4-4m0 0l4 4m-4-4v12" />
        </svg>
      </button>

      {/* 드롭다운 메뉴 */}
      {isOpen && (
        <div
          ref={dropdownRef}
          className="absolute top-full right-0 mt-2 w-64 bg-white rounded-lg shadow-lg border border-gray-200 z-50"
        >
          <div className="py-2">
            {/* 정렬 옵션들 */}
            {Object.entries(sortOptionConfig).map(([sortBy, config]) => {
              const isSelected = currentSortBy === sortBy;
              
              return (
                <div key={sortBy} className="group">
                  <button
                    onClick={() => handleSortOptionChange(sortBy as SortOption)}
                    className={`w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-gray-50 transition-colors ${
                      isSelected ? 'bg-blue-50' : ''
                    }`}
                  >
                    <span className="text-base">{config.icon}</span>
                    <div className="flex-1">
                      <div className={`text-sm font-medium ${isSelected ? 'text-blue-700' : 'text-gray-900'}`}>
                        {config.label}
                      </div>
                      <div className="text-xs text-gray-500 mt-0.5">
                        {config.description}
                      </div>
                    </div>
                    {isSelected && (
                      <svg className="w-4 h-4 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    )}
                  </button>

                  {/* 정렬 방향 버튼 (현재 선택된 항목이고 양방향 허용시만 표시) */}
                  {isSelected && config.allowBothDirections && (
                    <div className="px-4 pb-2">
                      <button
                        onClick={handleDirectionToggle}
                        className="flex items-center gap-2 px-3 py-1.5 text-xs text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded transition-colors"
                      >
                        <span>{sortDirectionConfig[currentSortDirection].icon}</span>
                        <span>{getSortDirectionLabel(currentSortBy, currentSortDirection)}</span>
                        <span className="text-gray-400">클릭하여 변경</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// 간단한 버전 (방향 변경 없이)
export function SimpleSortDropdown({
  currentSortBy,
  onSortChange,
  className = ''
}: {
  currentSortBy: SortOption;
  onSortChange: (sortBy: SortOption) => void;
  className?: string;
}) {
  const currentConfig = sortOptionConfig[currentSortBy];

  return (
    <div className={`simple-sort-dropdown ${className}`}>
      <select
        value={currentSortBy}
        onChange={(e) => onSortChange(e.target.value as SortOption)}
        className="appearance-none pl-3 pr-8 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
      >
        {Object.entries(sortOptionConfig).map(([sortBy, config]) => (
          <option key={sortBy} value={sortBy}>
            {config.icon} {config.label}
          </option>
        ))}
      </select>
      
      {/* 드롭다운 화살표 */}
      <div className="absolute inset-y-0 right-0 flex items-center pr-2 pointer-events-none">
        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </div>
    </div>
  );
}

export default SortDropdown;