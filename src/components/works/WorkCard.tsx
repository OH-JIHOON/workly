'use client';

import React, { useState } from 'react';
import type { Work } from '@/types/work.types';
import { WorkStatus } from '@/types/work.types';

interface WorkCardProps {
  work: Work;
  onStatusChange?: (id: string, status: WorkStatus) => void;
  onDelete?: (id: string) => void;
  onClick?: (work: Work) => void;
  isUpdating?: boolean;
}

export function WorkCard({ work, onStatusChange, onDelete, onClick, isUpdating }: WorkCardProps) {
  const [isCheckboxHovered, setIsCheckboxHovered] = useState(false);

  // 완료 체크박스 클릭 핸들러
  const handleCompleteToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onStatusChange) {
      const newStatus = work.status === WorkStatus.COMPLETED ? WorkStatus.TODO : WorkStatus.COMPLETED;
      onStatusChange(work.id, newStatus);
    }
  };

  // 마감일 관련 유틸리티 함수 (현재 시간 기준)
  const getDueDateInfo = (dueDate?: string) => {
    if (!dueDate) return null;

    const due = new Date(dueDate);
    const now = new Date();
    const diffTime = due.getTime() - now.getTime();
    const diffHours = Math.floor(diffTime / (1000 * 60 * 60));
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

    // 현재 시간 기준으로 더 정확한 표기
    if (diffDays < 0) {
      return {
        status: 'overdue',
        label: `${Math.abs(diffDays)}일 지남`,
        isUrgent: true
      };
    } else if (diffDays === 0) {
      if (diffHours < 0) {
        return {
          status: 'overdue', 
          label: `${Math.abs(diffHours)}시간 지남`,
          isUrgent: true
        };
      } else if (diffHours < 3) {
        return {
          status: 'today',
          label: `${diffHours}시간 남음`,
          isUrgent: true
        };
      } else {
        return {
          status: 'today',
          label: '오늘',
          isUrgent: true
        };
      }
    } else if (diffDays === 1) {
      return {
        status: 'tomorrow',
        label: '내일',
        isUrgent: true
      };
    } else if (diffDays <= 3) {
      return {
        status: 'soon',
        label: `${diffDays}일 남음`,
        isUrgent: false
      };
    } else if (diffDays <= 7) {
      return {
        status: 'week',
        label: `${diffDays}일 남음`,
        isUrgent: false
      };
    } else {
      return {
        status: 'future',
        label: due.toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' }),
        isUrgent: false
      };
    }
  };

  // 날짜 표시 (간결하게)
  const formatDueDate = (dueDate?: string) => {
    if (!dueDate) return null;
    const due = new Date(dueDate);
    return {
      day: due.getDate(),
      month: due.toLocaleDateString('ko-KR', { month: 'short' })
    };
  };

  const dueDateInfo = getDueDateInfo(work.dueDate);
  const dateFormat = formatDueDate(work.dueDate);

  return (
    <div
      className={`
        work-card group relative transition-all duration-300
        ${onClick ? 'cursor-pointer hover:bg-gray-50' : ''}
        ${work.status === 'completed' ? 'bg-gray-50/50' : 'bg-white hover:bg-gray-50/50'}
        ${work.status === 'on-hold' ? 'border-l-4 border-l-amber-200' : ''}
        ${isUpdating ? 'scale-[0.98]' : ''}
        ${work.id.startsWith('temp-') ? 'bg-blue-50/30' : ''}
      `}
      onClick={() => onClick?.(work)}
    >
      <div className="p-4">
        <div className="flex items-start gap-3">
          {/* 완료 체크박스 */}
          <div className="flex-shrink-0 mt-1">
            <button
              onClick={handleCompleteToggle}
              onMouseEnter={() => setIsCheckboxHovered(true)}
              onMouseLeave={() => setIsCheckboxHovered(false)}
              className={`
                relative w-5 h-5 rounded-full border-2 transition-all duration-300 
                flex items-center justify-center group/checkbox
                ${work.status === 'completed' 
                  ? 'bg-emerald-500 border-emerald-500 scale-110' 
                  : 'border-gray-300 hover:border-emerald-400 hover:bg-emerald-50'
                }
              `}
            >
              {/* 체크 아이콘 */}
              <svg
                className={`
                  w-3 h-3 text-white transition-all duration-300
                  ${work.status === 'completed' 
                    ? 'opacity-100 scale-100' 
                    : 'opacity-0 scale-75'
                  }
                `}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={3}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
              
              {/* 호버 효과 */}
              {work.status !== 'completed' && isCheckboxHovered && (
                <div className="absolute inset-0 rounded-full bg-emerald-500/20 animate-pulse" />
              )}
              
              {/* 완료 시 확산 애니메이션 */}
              {work.status === 'completed' && (
                <div className="absolute inset-0 rounded-full bg-emerald-500/30 animate-ping" 
                     style={{ animationDuration: '1s', animationIterationCount: '1' }} />
              )}
            </button>
          </div>

          {/* 메인 콘텐츠 */}
          <div className="flex-1 min-w-0">
            {/* 제목 */}
            <div className="flex-1 min-w-0 mb-2">
              {/* 워크스페이스 정보 */}
              {work.workspace && (
                <div className="text-xs text-gray-500 mb-1 font-medium">
                  {work.workspace.name}
                </div>
              )}
              
              {/* 제목 */}
              <h3 className={`
                text-base font-semibold leading-snug
                ${work.status === 'completed' 
                  ? 'text-gray-500 line-through' 
                  : 'text-gray-900'
                }
              `}>
                {work.title}
              </h3>
            </div>
            
            {/* 설명 */}
            {work.description && (
              <p className={`
                text-sm leading-relaxed mb-3 line-clamp-2
                ${work.status === 'completed' ? 'text-gray-400' : 'text-gray-600'}
              `}>
                {work.description}
              </p>
            )}
            
            {/* 태그와 마감일 */}
            {(work.tags && work.tags.length > 0) || dueDateInfo ? (
              <div className="flex items-center justify-between mb-3">
                {/* 태그 */}
                <div className="flex flex-wrap gap-1.5">
                  {work.tags && work.tags.slice(0, 3).map((tag, index) => (
                    <span
                      key={index}
                      className={`
                        inline-flex items-center px-2 py-1 text-xs font-medium rounded-md
                        ${work.status === 'completed' 
                          ? 'bg-gray-100 text-gray-400' 
                          : 'bg-gray-100 text-gray-700'
                        }
                      `}
                    >
                      {tag}
                    </span>
                  ))}
                  {work.tags && work.tags.length > 3 && (
                    <span className="text-xs text-gray-400 px-1">
                      +{work.tags.length - 3}
                    </span>
                  )}
                </div>
                
                {/* 마감일 정보 */}
                {dueDateInfo && (
                  <div className={`
                    text-xs font-medium px-2 py-1 rounded-full
                    ${dueDateInfo.isUrgent 
                      ? dueDateInfo.status === 'overdue'
                        ? 'bg-red-100 text-red-700'
                        : 'bg-orange-100 text-orange-700'
                      : 'bg-gray-100 text-gray-600'
                    }
                  `}>
                    {dueDateInfo.label}
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>
      </div>
      
      {/* 카드 구분선 */}
      <div className="h-px bg-gray-200 w-full block" style={{ minHeight: '1px', backgroundColor: '#e5e7eb' }}></div>
      
      {/* 완료 애니메이션 오버레이 */}
      {work.status === 'completed' && (
        <div className="absolute inset-0 bg-gradient-to-r from-emerald-500/5 to-emerald-600/5 pointer-events-none" />
      )}
    </div>
  );
}