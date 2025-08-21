'use client';

import React from 'react';
import { WorkViewType } from '@/types/work.types';

interface WorkViewTabsProps {
  currentView: WorkViewType;
  onViewChange: (view: WorkViewType) => void;
  counts?: {
    active: number;
    onHold: number;
    completed: number;
  };
  className?: string;
}

const viewConfig = {
  [WorkViewType.ACTIVE]: {
    label: '활성',
    icon: '⚡',
    description: '진행 중인 작업'
  },
  [WorkViewType.ON_HOLD]: {
    label: '보류',
    icon: '⏸️',
    description: '일시 정지된 작업'
  },
  [WorkViewType.COMPLETED]: {
    label: '완료',
    icon: '✅',
    description: '완료된 작업'
  }
} as const;

export function WorkViewTabs({ currentView, onViewChange, counts, className = '' }: WorkViewTabsProps) {
  const tabs = [
    {
      view: WorkViewType.ACTIVE,
      count: counts?.active || 0
    },
    {
      view: WorkViewType.ON_HOLD,
      count: counts?.onHold || 0
    },
    {
      view: WorkViewType.COMPLETED,
      count: counts?.completed || 0
    }
  ];

  return (
    <div className={`work-view-tabs ${className}`}>
      <div className="flex gap-1">
        {tabs.map(({ view, count }) => {
          const config = viewConfig[view];
          const isActive = currentView === view;
          
          return (
            <button
              key={view}
              onClick={() => onViewChange(view)}
              className={`
                inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium transition-colors
                ${isActive
                  ? 'bg-gray-900 text-white'
                  : 'text-gray-600 hover:bg-gray-100'
                }
              `}
              title={config.description}
            >
              <span>{config.label}</span>
              {count > 0 && (
                <span className={`
                  min-w-[16px] h-4 px-1 rounded-full text-xs leading-4 text-center
                  ${isActive ? 'bg-white/20 text-white' : 'bg-gray-200 text-gray-600'}
                `}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// 간단한 버전 (카운트 없이)
export function SimpleWorkViewTabs({ currentView, onViewChange, className = '' }: Omit<WorkViewTabsProps, 'counts'>) {
  return <WorkViewTabs currentView={currentView} onViewChange={onViewChange} className={className} />;
}

// 모바일 최적화된 드롭다운 버전
export function WorkViewDropdown({ currentView, onViewChange, counts, className = '' }: WorkViewTabsProps) {
  const currentConfig = viewConfig[currentView];
  
  return (
    <div className={`work-view-dropdown relative ${className}`}>
      <select
        value={currentView}
        onChange={(e) => onViewChange(e.target.value as WorkViewType)}
        className="appearance-none w-full px-4 py-2.5 pr-10 bg-white border border-gray-200 rounded-lg text-sm font-medium text-gray-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
      >
        {Object.entries(viewConfig).map(([view, config]) => {
          const count = view === WorkViewType.ACTIVE ? counts?.active :
                       view === WorkViewType.ON_HOLD ? counts?.onHold :
                       counts?.completed;
          
          return (
            <option key={view} value={view}>
              {config.icon} {config.label} {count ? `(${count})` : ''}
            </option>
          );
        })}
      </select>
      
      {/* 드롭다운 화살표 */}
      <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </div>
    </div>
  );
}

// 세그먼트 컨트롤 스타일 버전 (iOS 스타일)
export function WorkViewSegmentedControl({ currentView, onViewChange, counts, className = '' }: WorkViewTabsProps) {
  const tabs = [
    { view: WorkViewType.ACTIVE, count: counts?.active || 0 },
    { view: WorkViewType.ON_HOLD, count: counts?.onHold || 0 },
    { view: WorkViewType.COMPLETED, count: counts?.completed || 0 }
  ];

  return (
    <div className={`work-view-segmented ${className}`}>
      <div className="relative flex bg-gray-100 rounded-lg p-1">
        {/* 배경 슬라이더 */}
        <div 
          className="absolute top-1 bottom-1 bg-white rounded-md shadow-sm transition-all duration-200 ease-out"
          style={{
            left: `${(tabs.findIndex(tab => tab.view === currentView) * 100) / tabs.length}%`,
            width: `${100 / tabs.length}%`
          }}
        />
        
        {tabs.map(({ view, count }) => {
          const config = viewConfig[view];
          const isActive = currentView === view;
          
          return (
            <button
              key={view}
              onClick={() => onViewChange(view)}
              className={`
                relative flex-1 flex items-center justify-center gap-1.5 py-2 px-3 text-sm font-medium transition-colors duration-200
                ${isActive ? 'text-gray-900' : 'text-gray-500 hover:text-gray-700'}
              `}
              title={config.description}
            >
              <span className="text-sm">{config.icon}</span>
              <span>{config.label}</span>
              {count > 0 && (
                <span className={`
                  px-1.5 py-0.5 rounded-full text-xs font-semibold min-w-[18px] text-center
                  ${isActive ? 'bg-blue-100 text-blue-700' : 'bg-gray-200 text-gray-600'}
                `}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default WorkViewTabs;