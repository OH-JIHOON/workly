'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import type { Workspace, WorkspaceStatus } from '@/types/workspace.types';
import { useAuth } from '@/lib/stores/auth.store';
import { WorkspaceCard } from './WorkspaceCard';

interface WorkspaceListProps {
  workspaces?: Workspace[];
  loading?: boolean;
  error?: string;
  onStatusChange?: (id: string, status: WorkspaceStatus) => void;
  onDelete?: (id: string) => void;
  updateLoading?: boolean;
  className?: string;
}

export function WorkspaceList({
  workspaces = [],
  loading = false,
  error,
  onStatusChange,
  onDelete,
  updateLoading = false,
  className = ''
}: WorkspaceListProps) {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const router = useRouter();

  const handleStatusChange = (id: string, status: WorkspaceStatus) => {
    onStatusChange?.(id, status);
  };

  const handleDelete = async (id: string) => {
    try {
      await onDelete?.(id);
    } catch (error) {
      console.error('워크스페이스 삭제 중 오류:', error);
    }
  };

  const handleWorkspaceClick = (workspace: Workspace) => {
    // 워크스페이스 상세 페이지로 이동
    router.push(`/workspaces/${workspace.id}`);
  };

  // 인증되지 않음
  if (!isAuthenticated) {
    return (
      <div className="text-center p-8">
        <h3 className="text-lg font-semibold mb-2">로그인이 필요합니다</h3>
        <p className="text-gray-600 mb-4">워크스페이스를 관리하려면 먼저 로그인해주세요.</p>
      </div>
    );
  }

  // 로딩 중
  if (loading) {
    return (
      <div className={`space-y-3 ${className}`}>
        {[...Array(3)].map((_, i) => (
          <div key={i} className="bg-white border border-gray-100 rounded-lg p-4 animate-pulse">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-gray-100 rounded"></div>
              <div className="flex-1">
                <div className="h-4 bg-gray-100 rounded w-1/3 mb-2"></div>
                <div className="h-3 bg-gray-50 rounded w-1/2"></div>
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  // 에러
  if (error) {
    return (
      <div className="text-center p-8">
        <p className="text-gray-600 text-sm mb-4">{error}</p>
        <button
          onClick={() => window.location.reload()}
          className="px-4 py-2 bg-gray-900 text-white rounded-md text-sm hover:bg-gray-800 transition-colors"
        >
          다시 시도
        </button>
      </div>
    );
  }

  // 워크스페이스가 없음
  if (workspaces.length === 0) {
    return (
      <div className="text-center p-12">
        <p className="text-gray-500 text-sm">아직 워크스페이스가 없습니다</p>
      </div>
    );
  }

  // 워크스페이스 목록 렌더링
  return (
    <section 
      role="region" 
      aria-label="워크스페이스 목록"
      className={className}
    >
      <ul 
        role="list"
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-4"
      >
        {workspaces.map((workspace) => (
          <li key={workspace.id} role="listitem">
            <WorkspaceCard
              workspace={workspace}
              onStatusChange={handleStatusChange}
              onDelete={handleDelete}
              onClick={handleWorkspaceClick}
              isUpdating={updateLoading}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}