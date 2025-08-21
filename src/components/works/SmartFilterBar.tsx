'use client';

import React, { useState, useRef, useEffect } from 'react';
import type { 
  SmartFilter, 
  FilterGroup, 
  FilterOption
} from '@/types/work.types';
import {
  SmartFilterType,
  DateRangeFilter 
} from '@/types/work.types';

interface SmartFilterBarProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  appliedFilters: SmartFilter[];
  availableFilterGroups: FilterGroup[];
  onAddFilter: (filter: Omit<SmartFilter, 'id'>) => void;
  onRemoveFilter: (filterId: string) => void;
  onClearAllFilters: () => void;
  className?: string;
}

// 필터 타입별 설정
const filterTypeConfig = {
  [SmartFilterType.ASSIGNEE]: {
    label: '담당자',
    icon: '👤',
    color: 'blue'
  },
  [SmartFilterType.TAGS]: {
    label: '태그',
    icon: '🏷️',
    color: 'green'
  },
  [SmartFilterType.DUE_DATE]: {
    label: '마감일',
    icon: '📅',
    color: 'red'
  },
  [SmartFilterType.PRIORITY]: {
    label: '우선순위',
    icon: '🔥',
    color: 'orange'
  },
  [SmartFilterType.TYPE]: {
    label: '타입',
    icon: '📋',
    color: 'purple'
  },
  [SmartFilterType.WORKSPACE]: {
    label: '워크스페이스',
    icon: '📁',
    color: 'indigo'
  }
} as const;

// 색상 매핑
const colorClasses = {
  blue: 'bg-blue-50 text-blue-700 border-blue-200',
  green: 'bg-green-50 text-green-700 border-green-200',
  red: 'bg-red-50 text-red-700 border-red-200',
  orange: 'bg-orange-50 text-orange-700 border-orange-200',
  purple: 'bg-purple-50 text-purple-700 border-purple-200',
  indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200'
};

// 필터 토큰 컴포넌트 - 미니멀 버전
function FilterToken({ filter, onRemove }: { filter: SmartFilter; onRemove: () => void }) {
  return (
    <div className="inline-flex items-center gap-1 px-2 py-1 bg-gray-100 text-gray-700 rounded text-xs">
      <span>{filter.label}</span>
      <button
        onClick={onRemove}
        className="hover:text-gray-900"
        aria-label={`${filter.label} 필터 제거`}
      >
        ×
      </button>
    </div>
  );
}

// 필터 드롭다운 컴포넌트
function FilterDropdown({ 
  filterGroups, 
  onAddFilter, 
  isOpen, 
  onClose 
}: {
  filterGroups: FilterGroup[];
  onAddFilter: (filter: Omit<SmartFilter, 'id'>) => void;
  isOpen: boolean;
  onClose: () => void;
}) {
  const [selectedGroup, setSelectedGroup] = useState<FilterGroup | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // 외부 클릭 감지
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        onClose();
        setSelectedGroup(null);
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleOptionSelect = (group: FilterGroup, option: FilterOption) => {
    onAddFilter({
      type: group.type,
      label: `${group.label}: ${option.label}`,
      value: option.value,
      operator: 'equals'
    });
    onClose();
    setSelectedGroup(null);
  };

  return (
    <div ref={dropdownRef} className="absolute top-full left-0 mt-2 w-80 bg-white rounded-lg shadow-lg border border-gray-200 z-50">
      <div className="flex h-64">
        {/* 왼쪽: 필터 그룹 목록 */}
        <div className="w-1/2 border-r border-gray-200">
          <div className="p-3 border-b border-gray-200">
            <h3 className="text-sm font-medium text-gray-900">필터 추가</h3>
          </div>
          <div className="py-2">
            {filterGroups.map((group) => {
              const config = filterTypeConfig[group.type];
              const isSelected = selectedGroup?.type === group.type;
              
              return (
                <button
                  key={group.type}
                  onClick={() => setSelectedGroup(group)}
                  className={`w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-gray-50 transition-colors ${
                    isSelected ? 'bg-blue-50 text-blue-700' : 'text-gray-700'
                  }`}
                >
                  <span className="text-sm">{config.icon}</span>
                  <span className="text-sm font-medium">{group.label}</span>
                  <span className="ml-auto text-xs text-gray-500">
                    {group.options.length}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 오른쪽: 선택된 그룹의 옵션 목록 */}
        <div className="w-1/2">
          {selectedGroup ? (
            <>
              <div className="p-3 border-b border-gray-200">
                <h4 className="text-sm font-medium text-gray-900">{selectedGroup.label}</h4>
              </div>
              <div className="py-2 max-h-48 overflow-y-auto">
                {selectedGroup.options.map((option) => (
                  <button
                    key={option.value}
                    onClick={() => handleOptionSelect(selectedGroup, option)}
                    className="w-full flex items-center justify-between px-3 py-2 text-left hover:bg-gray-50 transition-colors"
                  >
                    <span className="text-sm text-gray-700">{option.label}</span>
                    {option.count !== undefined && (
                      <span className="text-xs text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded-full">
                        {option.count}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="flex items-center justify-center h-full text-sm text-gray-500">
              왼쪽에서 필터를 선택하세요
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// 검색 입력 컴포넌트
function SearchInput({ value, onChange, placeholder = "워크 검색..." }: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="relative flex-1 min-w-0">
      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
        <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
      </div>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="block w-full pl-10 pr-10 py-2.5 border border-gray-200 rounded-lg text-sm placeholder-gray-500 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
        placeholder={placeholder}
      />
      {value && (
        <button
          onClick={() => onChange('')}
          className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600"
          aria-label="검색어 지우기"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      )}
    </div>
  );
}

// 메인 스마트 필터 바 컴포넌트
export function SmartFilterBar({
  searchQuery,
  onSearchChange,
  appliedFilters,
  availableFilterGroups,
  onAddFilter,
  onRemoveFilter,
  onClearAllFilters,
  className = ''
}: SmartFilterBarProps) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  return (
    <div className={`smart-filter-bar ${className}`}>
      {/* 간결한 한 줄 검색 및 필터 */}
      <div className="flex items-center gap-2">
        {/* 검색 입력 */}
        <SearchInput 
          value={searchQuery} 
          onChange={onSearchChange} 
        />

        {/* 간단한 필터 버튼 */}
        {availableFilterGroups.length > 0 && (
          <div className="relative">
            <button
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              className={`p-2 rounded-lg transition-colors ${appliedFilters.length > 0 ? 'bg-gray-900 text-white' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100'}`}
              aria-label="필터"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.414A1 1 0 013 6.586V4z" />
              </svg>
              {appliedFilters.length > 0 && (
                <span className="absolute -top-1 -right-1 bg-white text-gray-900 text-xs rounded-full w-5 h-5 flex items-center justify-center font-medium">
                  {appliedFilters.length}
                </span>
              )}
            </button>

            <FilterDropdown
              filterGroups={availableFilterGroups}
              onAddFilter={onAddFilter}
              isOpen={isDropdownOpen}
              onClose={() => setIsDropdownOpen(false)}
            />
          </div>
        )}

        {/* 모든 필터 제거 버튼 (필터 적용시에만) */}
        {appliedFilters.length > 0 && (
          <button
            onClick={onClearAllFilters}
            className="text-xs text-gray-500 hover:text-gray-700 px-2 py-1 rounded hover:bg-gray-100"
            aria-label="모든 필터 제거"
          >
            초기화
          </button>
        )}
      </div>

      {/* 적용된 필터들 - 더 간결하게 */}
      {appliedFilters.length > 0 && (
        <div className="flex items-center flex-wrap gap-1 mt-2">
          {appliedFilters.map((filter) => (
            <FilterToken
              key={filter.id}
              filter={filter}
              onRemove={() => onRemoveFilter(filter.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default SmartFilterBar;