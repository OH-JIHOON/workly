'use client';

import React, { useState } from 'react';
import { FolderIcon, CalendarIcon, UsersIcon, ChartBarIcon } from '@heroicons/react/24/outline';
import type { Workspace, WorkspaceStatus } from '@/types/workspace.types';
import { getWorkspaceTypeTheme, getWorkspaceTypeIcon } from './WorkspaceTypeSelector';

interface WorkspaceCardProps {
  workspace: Workspace;
  onStatusChange?: (id: string, status: WorkspaceStatus) => void;
  onDelete?: (id: string) => void;
  onClick?: (workspace: Workspace) => void;
  isUpdating?: boolean;
}

export function WorkspaceCard({ workspace, onStatusChange, onDelete, onClick, isUpdating }: WorkspaceCardProps) {
  const [isHovered, setIsHovered] = useState(false);

  // 진행률 계산 (완료된 워크 수 / 전체 워크 수)
  const getProgress = () => {
    if (!workspace.workCount || workspace.workCount === 0) return 0;
    const completedCount = workspace.completedWorkCount || 0;
    return Math.round((completedCount / workspace.workCount) * 100);
  };

  const progress = getProgress();

  // 워크스페이스 타입별 원형 진행률 컴포넌트
  const CircularProgress = ({ percentage }: { percentage: number }) => {
    const strokeWidth = 2;
    const radius = 14; // 약간 크게
    const circumference = 2 * Math.PI * radius;
    const strokeDasharray = circumference;
    const strokeDashoffset = circumference - (percentage / 100) * circumference;

    // 타입별 진행률 색상
    const getProgressColor = () => {
      if (percentage === 100) return '#10b981' // 완료시 초록색
      if (percentage >= 75) return typeTheme.color.includes('slate') ? '#475569' : 
                             typeTheme.color.includes('blue') ? '#2563eb' :
                             typeTheme.color.includes('amber') ? '#d97706' : '#059669'
      if (percentage >= 50) return '#6b7280'
      return '#9ca3af'
    }

    return (
      <div 
        className="relative w-12 h-12 flex-shrink-0"
        role="img"
        aria-label={`진행률 ${percentage}%`}
      >
        <svg
          className="w-12 h-12 transform -rotate-90"
          width="48"
          height="48"
          viewBox="0 0 48 48"
          aria-hidden="true"
        >
          {/* 배경 원 */}
          <circle
            cx="24"
            cy="24"
            r={radius}
            stroke="#f3f4f6"
            strokeWidth={strokeWidth}
            fill="none"
          />
          {/* 진행률 원 */}
          <circle
            cx="24"
            cy="24"
            r={radius}
            stroke={getProgressColor()}
            strokeWidth={strokeWidth}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={strokeDasharray}
            strokeDashoffset={strokeDashoffset}
            className="transition-all duration-500 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className={`
            text-xs font-semibold transition-colors duration-200
            ${percentage === 100 ? 'text-emerald-600' : typeTheme.color}
          `}>
            {percentage}%
          </span>
        </div>
      </div>
    );
  };

  // 마감일 정보
  const getDueDateInfo = (endDate?: string) => {
    if (!endDate) return null;

    const end = new Date(endDate);
    const now = new Date();
    const diffTime = end.getTime() - now.getTime();
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      return {
        status: 'overdue',
        label: `${Math.abs(diffDays)}일 지남`,
        isUrgent: true
      };
    } else if (diffDays === 0) {
      return {
        status: 'today',
        label: '오늘',
        isUrgent: true
      };
    } else if (diffDays === 1) {
      return {
        status: 'tomorrow',
        label: '내일',
        isUrgent: true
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
        label: end.toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' }),
        isUrgent: false
      };
    }
  };

  const dueDateInfo = getDueDateInfo(workspace.endDate);
  const typeTheme = getWorkspaceTypeTheme(workspace.type);

  return (
    <div
      role="button" 
      tabIndex={0}
      aria-label={`워크스페이스: ${workspace.title}, ${progress}% 완료, ${typeTheme.title} 타입`}
      aria-describedby={`workspace-${workspace.id}-details`}
      className={`
        bg-white border-2 rounded-xl transition-all duration-300 ease-out
        transform hover:scale-[1.02] active:scale-[0.98] focus:scale-[1.02]
        ${onClick ? 'cursor-pointer hover:shadow-lg focus:shadow-lg' : ''}
        ${workspace.status === 'completed' ? 'opacity-60' : ''}
        ${isUpdating ? 'opacity-75' : ''}
        ${isHovered ? `${typeTheme.borderColor.replace('hover:', '')} shadow-lg` : 'border-gray-100 hover:border-gray-200 focus:border-blue-500'}
        focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2
      `}
      onClick={() => onClick?.(workspace)}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick?.(workspace);
        }
      }}
    >
      {/* 워크스페이스 타입 색상 스트라이프 */}
      <div className={`h-1 ${typeTheme.bgColor} rounded-t-xl`} />
      
      <div className="p-5 sm:p-4">
        <div className="flex items-start gap-3">
          {/* 워크스페이스 타입별 아이콘 */}
          <div className="flex-shrink-0">
            <div className={`
              w-12 h-12 rounded-lg flex items-center justify-center
              transition-all duration-200
              ${isHovered ? typeTheme.bgColor : 'bg-gray-50'}
              ${isHovered ? typeTheme.color : 'text-gray-600'}
            `}>
              {getWorkspaceTypeIcon(workspace.type, 'w-5 h-5')}
            </div>
          </div>

          {/* 메인 콘텐츠 */}
          <div className="flex-1 min-w-0">
            <header className="flex items-center justify-between mb-2">
              <div className="flex-1 min-w-0">
                <h2 
                  className="text-base font-semibold text-gray-900 truncate mb-1"
                  id={`workspace-${workspace.id}-title`}
                >
                  {workspace.title}
                </h2>
                {/* 워크스페이스 타입 뱃지 */}
                <div className="flex items-center gap-2">
                  <span 
                    className={`
                      inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium
                      ${typeTheme.bgColor} ${typeTheme.color}
                    `}
                    role="status"
                    aria-label={`워크스페이스 유형: ${typeTheme.title}`}
                  >
                    <span aria-hidden="true">
                      {getWorkspaceTypeIcon(workspace.type, 'w-3 h-3')}
                    </span>
                    {typeTheme.title}
                  </span>
                </div>
              </div>
              
              {/* 원형 진행률 */}
              <CircularProgress percentage={progress} />
            </header>
            
            <div 
              id={`workspace-${workspace.id}-details`}
              className="flex items-center justify-between text-xs text-gray-500"
              aria-label="워크스페이스 세부 정보"
            >
              <div className="flex items-center gap-3">
                {workspace.workCount !== undefined && (
                  <span 
                    className="flex items-center gap-1"
                    aria-label={`총 ${workspace.workCount}개 워크`}
                  >
                    <ChartBarIcon className="w-3 h-3" aria-hidden="true" />
                    <span>{workspace.workCount}개 워크</span>
                  </span>
                )}
                
                {workspace.memberCount !== undefined && (
                  <span 
                    className="flex items-center gap-1"
                    aria-label={`${workspace.memberCount}명 참여`}
                  >
                    <UsersIcon className="w-3 h-3" aria-hidden="true" />
                    <span>{workspace.memberCount}명</span>
                  </span>
                )}
              </div>
              
              {dueDateInfo && (
                <span 
                  className={`
                    flex items-center gap-1 px-2 py-1 rounded-md
                    ${dueDateInfo.isUrgent ? 'bg-red-50 text-red-600' : 'bg-gray-50 text-gray-600'}
                  `}
                  role="status"
                  aria-label={`마감일: ${dueDateInfo.label}${dueDateInfo.isUrgent ? ' (긴급)' : ''}`}
                >
                  <CalendarIcon className="w-3 h-3" aria-hidden="true" />
                  <span>{dueDateInfo.label}</span>
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}