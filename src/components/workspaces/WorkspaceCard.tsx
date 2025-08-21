'use client';

import React, { useState } from 'react';
import { FolderIcon, CalendarIcon, UsersIcon, ChartBarIcon } from '@heroicons/react/24/outline';
import type { Workspace, WorkspaceStatus } from '@/types/workspace.types';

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

  // 원형 진행률 컴포넌트
  const CircularProgress = ({ percentage }: { percentage: number }) => {
    const strokeWidth = 2;
    const radius = 12;
    const circumference = 2 * Math.PI * radius;
    const strokeDasharray = circumference;
    const strokeDashoffset = circumference - (percentage / 100) * circumference;

    return (
      <div className="relative w-8 h-8 flex-shrink-0">
        <svg
          className="w-8 h-8 transform -rotate-90"
          width="32"
          height="32"
          viewBox="0 0 32 32"
        >
          {/* 배경 원 */}
          <circle
            cx="16"
            cy="16"
            r={radius}
            stroke="#f3f4f6"
            strokeWidth={strokeWidth}
            fill="none"
          />
          {/* 진행률 원 */}
          <circle
            cx="16"
            cy="16"
            r={radius}
            stroke="#374151"
            strokeWidth={strokeWidth}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={strokeDasharray}
            strokeDashoffset={strokeDashoffset}
            className="transition-all duration-300"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-[10px] font-medium text-gray-600">
            {percentage}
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

  return (
    <div
      className={`
        bg-white border border-gray-100 rounded-lg transition-all duration-200
        ${onClick ? 'cursor-pointer hover:border-gray-200 hover:shadow-sm' : ''}
        ${workspace.status === 'completed' ? 'opacity-60' : ''}
        ${isUpdating ? 'opacity-75' : ''}
      `}
      onClick={() => onClick?.(workspace)}
    >
      <div className="p-4">
        <div className="flex items-start gap-3">
          {/* 워크스페이스 아이콘 */}
          <div className="flex-shrink-0">
            <div className="w-8 h-8 rounded bg-gray-100 flex items-center justify-center">
              <FolderIcon className="w-4 h-4 text-gray-600" />
            </div>
          </div>

          {/* 메인 콘텐츠 */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-sm font-medium text-gray-900 truncate">
                {workspace.title}
              </h3>
              
              {/* 원형 진행률 */}
              <CircularProgress percentage={progress} />
            </div>
            
            <div className="flex items-center text-xs text-gray-500">
              <div className="flex items-center gap-3">
                {workspace.workCount !== undefined && (
                  <span>{workspace.workCount}개 워크</span>
                )}
                
                {dueDateInfo && (
                  <span>{dueDateInfo.label}</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}