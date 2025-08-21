'use client';

import React, { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import type { Work, WorkStatus, WorkViewType } from '@/types/work.types';
import { useAdvancedWorks } from '@/hooks/useAdvancedWorks';
import { useWorks } from '@/hooks/useWorks';
import { useAuth } from '@/lib/stores/auth.store';
import { WorkCard } from './WorkCard';
import { WorkViewTabs } from './WorkViewTabs';
import { SmartFilterBar } from './SmartFilterBar';
import { SortDropdown } from './SortDropdown';

// 기존 props는 호환성을 위해 유지하면서 새로운 props도 지원
interface WorkListProps {
  worksState?: ReturnType<typeof useWorks>; // 기존 호환성용
  className?: string;
}

export function WorkList({ worksState, className = '' }: WorkListProps) {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const router = useRouter();
  
  // 새로운 고급 워크 관리 훅 사용
  const advancedWorks = useAdvancedWorks();
  
  // 기존 worksState가 제공된 경우 호환성 모드, 아니면 새로운 시스템 사용
  const workSystem = worksState || advancedWorks;
  
  const {
    loading,
    error,
    updateWorkStatus,
    deleteWork,
    updateLoading
  } = workSystem;

  // 새 시스템인지 확인하는 타입 가드
  const isAdvancedSystem = (system: any): system is ReturnType<typeof useAdvancedWorks> => {
    return 'filteredWorks' in system;
  };

  // 새로운 시스템의 추가 기능들
  const filteredWorks = isAdvancedSystem(workSystem) ? workSystem.filteredWorks : { works: [], totalCount: 0, filteredCount: 0, appliedFilters: [], availableFilters: [] };
  const availableFilterOptions = isAdvancedSystem(workSystem) ? workSystem.availableFilterOptions : [];
  const filtersAndSort = isAdvancedSystem(workSystem) ? workSystem.filtersAndSort : null;
  const setView = isAdvancedSystem(workSystem) ? workSystem.setView : () => {};
  const addFilter = isAdvancedSystem(workSystem) ? workSystem.addFilter : () => {};
  const removeFilter = isAdvancedSystem(workSystem) ? workSystem.removeFilter : () => {};
  const clearAllFilters = isAdvancedSystem(workSystem) ? workSystem.clearAllFilters : () => {};
  const setSorting = isAdvancedSystem(workSystem) ? workSystem.setSorting : () => {};
  const setSearchQuery = isAdvancedSystem(workSystem) ? workSystem.setSearchQuery : () => {};

  // 표시할 워크 목록 (새 시스템이면 필터링된 워크, 기존 시스템이면 정렬된 워크)
  const displayWorks = filteredWorks.works;
  
  // 탭별 워크 개수 계산
  const workCounts = useMemo(() => {
    const allWorks = 'works' in workSystem ? workSystem.works || [] : [];
    return {
      active: allWorks.filter(w => w.status === 'todo').length,
      onHold: allWorks.filter(w => w.status === 'on-hold').length,
      completed: allWorks.filter(w => w.status === 'completed').length,
    };
  }, ['works' in workSystem ? workSystem.works : []]);

  const handleStatusChange = (id: string, status: WorkStatus) => {
    updateWorkStatus(id, status);
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteWork(id);
    } catch (error) {
      // 에러는 useWorks 훅에서 처리됨
      console.error('워크 삭제 중 오류:', error);
    }
  };

  // 새 시스템인지 확인
  const isNewSystem = isAdvancedSystem(workSystem);

  // 인증되지 않음
  if (!isAuthenticated) {
    return (
      <div className="text-center p-8">
        <h3 className="text-lg font-semibold mb-2">로그인이 필요합니다</h3>
        <p className="text-gray-600 mb-4">워크를 관리하려면 먼저 로그인해주세요.</p>
      </div>
    );
  }

  // 로딩 중
  if (loading) {
    return (
      <div className={`space-y-6 ${className}`}>
        {/* 새 시스템의 로딩 스켈레톤 */}
        {isNewSystem && (
          <>
            {/* 탭 스켈레톤 */}
            <div className="flex space-x-1 bg-gray-50 p-1 rounded-lg animate-pulse">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex-1 h-10 bg-gray-200 rounded-md"></div>
              ))}
            </div>
            
            {/* 필터 바 스켈레톤 */}
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="flex-1 max-w-md h-10 bg-gray-200 rounded-lg animate-pulse"></div>
                <div className="h-10 w-24 bg-gray-200 rounded-lg animate-pulse"></div>
                <div className="h-10 w-32 bg-gray-200 rounded-lg animate-pulse"></div>
              </div>
            </div>
          </>
        )}
        
        {/* 워크 목록 스켈레톤 */}
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="bg-white border rounded-lg p-4 animate-pulse">
              <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
              <div className="h-3 bg-gray-200 rounded w-1/2"></div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 에러
  if (error) {
    return (
      <div className="text-center p-8">
        <h3 className="text-red-800 font-medium mb-2">오류가 발생했습니다</h3>
        <p className="text-red-600 text-sm mb-3">{error}</p>
        <button
          onClick={() => 'fetchWorks' in workSystem && workSystem.fetchWorks({})}
          className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
        >
          다시 시도
        </button>
      </div>
    );
  }

  // 워크가 없음
  if (displayWorks.length === 0 && filteredWorks.totalCount === 0) {
    return (
      <div className="text-center p-8">
        <h3 className="text-lg font-semibold mb-2">워크가 없습니다</h3>
        <p className="text-gray-600">아래 입력창에서 첫 번째 워크를 생성해보세요!</p>
      </div>
    );
  }

  // 필터링 결과 워크가 없음
  if (displayWorks.length === 0 && filteredWorks.totalCount > 0) {
    return (
      <div className={`advanced-work-list ${className}`}>
        {/* 새 시스템 UI */}
        {isNewSystem && filtersAndSort && (
          <div className="space-y-6">
            {/* 기본 보기 탭 */}
            <WorkViewTabs
              currentView={filtersAndSort.view}
              onViewChange={setView}
              counts={workCounts}
            />

            {/* 필터 및 정렬 바 */}
            <div className="flex flex-col lg:flex-row gap-4 items-start lg:items-center justify-between">
              <div className="flex-1 min-w-0">
                <SmartFilterBar
                  searchQuery={filtersAndSort.searchQuery || ''}
                  onSearchChange={setSearchQuery}
                  appliedFilters={filtersAndSort.filters}
                  availableFilterGroups={availableFilterOptions}
                  onAddFilter={addFilter}
                  onRemoveFilter={removeFilter}
                  onClearAllFilters={clearAllFilters}
                />
              </div>
              
              <SortDropdown
                currentSortBy={filtersAndSort.sortBy}
                currentSortDirection={filtersAndSort.sortDirection}
                onSortChange={setSorting}
              />
            </div>
            
            {/* 간결한 빈 결과 메시지 */}
            <div className="text-center py-8">
              <p className="text-gray-500 text-sm mb-3">조건에 맞는 워크가 없습니다</p>
              {filtersAndSort.filters.length > 0 && (
                <button
                  onClick={clearAllFilters}
                  className="text-xs text-gray-400 hover:text-gray-600 underline"
                >
                  필터 초기화
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // 워크 목록 렌더링 (새로운 고급 시스템)
  return (
    <div className={`advanced-work-list ${className}`}>
      {/* 간결한 새 시스템 UI */}
      {isNewSystem && filtersAndSort && (
        <div className="space-y-4">
          {/* 상단: 탭과 검색/필터가 한 줄에 */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <WorkViewTabs
              currentView={filtersAndSort.view}
              onViewChange={setView}
              counts={workCounts}
            />
            
            <div className="flex items-center gap-2">
              <SmartFilterBar
                searchQuery={filtersAndSort.searchQuery || ''}
                onSearchChange={setSearchQuery}
                appliedFilters={filtersAndSort.filters}
                availableFilterGroups={availableFilterOptions}
                onAddFilter={addFilter}
                onRemoveFilter={removeFilter}
                onClearAllFilters={clearAllFilters}
                className="flex-1 sm:flex-initial"
              />
              
              <SortDropdown
                currentSortBy={filtersAndSort.sortBy}
                currentSortDirection={filtersAndSort.sortDirection}
                onSortChange={setSorting}
              />
            </div>
          </div>

        </div>
      )}

      {/* 워크 목록 */}
      <div className={`work-list-container ${isNewSystem ? 'mt-4' : ''}`}>
        {displayWorks.map((work, index) => (
          <div
            key={work.id}
            className="work-item-wrapper"
            style={{ 
              animationDelay: `${index * 50}ms`,
              '--animation-order': index 
            } as React.CSSProperties}
          >
            <WorkCard
              work={work}
              onStatusChange={handleStatusChange}
              onDelete={handleDelete}
              onClick={(work) => {
                // 워크 상세페이지로 이동
                router.push(`/works/${work.id}`);
              }}
              isUpdating={updateLoading}
            />
          </div>
        ))}
      </div>
      
      <style jsx>{`
        .work-list-container {
          display: flex;
          flex-direction: column;
          gap: 0;
          border-radius: 0.5rem;
          overflow: visible;
        }
        
        .work-list-container .work-card:first-child {
          border-top-left-radius: 0.5rem;
          border-top-right-radius: 0.5rem;
        }
        
        .work-list-container .work-card:last-child {
          border-bottom: none;
          border-bottom-left-radius: 0.5rem;
          border-bottom-right-radius: 0.5rem;
        }
        
        .work-list-container .work-card:last-child .h-px {
          display: none;
        }
        
        .work-item-wrapper {
          animation: slideInFromTop 0.4s ease-out both;
          will-change: transform, opacity;
        }
        
        @keyframes slideInFromTop {
          from {
            opacity: 0;
            transform: translateY(-20px) scale(0.95);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
        
        /* 새로 추가된 아이템 애니메이션 */
        .work-item-wrapper:first-child {
          animation: slideInFromTop 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) both;
        }
        
        /* 상태 변경 시 애니메이션 */
        .work-card-updating {
          transform: scale(0.98);
          transition: transform 0.2s ease;
        }
        
        .work-card-updated {
          transform: scale(1.02);
          transition: transform 0.15s ease;
          animation: pulse 0.3s ease;
        }
        
        @keyframes pulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.02); }
        }
        
        /* 반응형 조정 */
        @media (prefers-reduced-motion: reduce) {
          .work-item-wrapper {
            animation: none;
          }
        }
        
        /* 모바일 반응형 */
        @media (max-width: 1024px) {
          .advanced-work-list .flex.lg\\:flex-row {
            flex-direction: column;
            align-items: stretch;
          }
        }
      `}</style>
    </div>
  );
}