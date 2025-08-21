'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import type { 
  Work, 
  SmartFilter,
  WorkFiltersAndSort,
  FilteredWorksResult,
  FilterGroup,
  FilterOption
} from '@/types/work.types';
import {
  WorkViewType,
  SmartFilterType,
  SortOption,
  SortDirection,
  DateRangeFilter,
  WorkType
} from '@/types/work.types';
import { useWorks } from './useWorks';
import { useAuth } from '@/lib/stores/auth.store';
import { getWorkImportanceScore } from './useSortedWorks';

/**
 * 고급 워크 필터링 및 정렬을 위한 커스텀 훅
 * 
 * 기능:
 * - 기본 보기 탭 (Active/On-Hold/Completed)
 * - 스마트 필터 (담당자, 태그, 마감일, 우선순위 등)
 * - 다양한 정렬 옵션
 * - 실시간 필터 옵션 업데이트
 */
export function useAdvancedWorks() {
  const worksHook = useWorks();
  const { user } = useAuth();
  
  // 필터링 및 정렬 상태
  const [filtersAndSort, setFiltersAndSort] = useState<WorkFiltersAndSort>({
    view: WorkViewType.ACTIVE,
    filters: [],
    sortBy: SortOption.IMPORTANCE,
    sortDirection: SortDirection.DESC,
    searchQuery: '',
  });
  
  // 새 워크 생성 감지를 위한 이전 works 배열 길이 추적
  const [previousWorksCount, setPreviousWorksCount] = useState(0);

  // 워크 데이터 가져오기 (초기 로드)
  useEffect(() => {
    if (user?.id) {
      worksHook.fetchWorks({}).catch(() => {
        // 에러는 useWorks 훅에서 처리됨
      });
    }
  }, [user?.id]);

  // 새 워크 생성 감지 및 최신순 정렬 적용
  useEffect(() => {
    const currentWorksCount = worksHook.works?.length || 0;
    
    // 워크가 추가된 경우 (새 워크 생성)
    if (currentWorksCount > previousWorksCount && previousWorksCount > 0) {
      console.log('새 워크 생성 감지 - 최신순 정렬 적용');
      
      // 일시적으로 최신순 정렬로 변경하여 새 워크가 맨 위에 보이도록 함
      setFiltersAndSort(prev => ({
        ...prev,
        sortBy: SortOption.CREATION_DATE,
        sortDirection: SortDirection.DESC
      }));
      
      // 3초 후 원래 정렬로 되돌리기 (선택사항)
      setTimeout(() => {
        setFiltersAndSort(prev => ({
          ...prev,
          sortBy: SortOption.IMPORTANCE,
          sortDirection: SortDirection.DESC
        }));
      }, 3000);
    }
    
    setPreviousWorksCount(currentWorksCount);
  }, [worksHook.works?.length, previousWorksCount]);

  // 날짜 비교 유틸리티 함수들
  const isToday = useCallback((dateString: string): boolean => {
    const today = new Date();
    const date = new Date(dateString);
    return date.toDateString() === today.toDateString();
  }, []);

  const isThisWeek = useCallback((dateString: string): boolean => {
    const today = new Date();
    const date = new Date(dateString);
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - today.getDay());
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);
    return date >= startOfWeek && date <= endOfWeek;
  }, []);

  const isOverdue = useCallback((dateString: string): boolean => {
    const today = new Date();
    const date = new Date(dateString);
    return date < today;
  }, []);

  // 중요도 점수 계산 (useSortedWorks의 getWorkImportanceScore 사용)
  const calculateImportanceScore = useCallback((work: Work): number => {
    return getWorkImportanceScore(work, user?.id);
  }, [user?.id]);

  // 기본 보기에 따른 워크 필터링
  const getWorksByView = useCallback((works: Work[], view: WorkViewType): Work[] => {
    switch (view) {
      case WorkViewType.ACTIVE:
        return works.filter(work => work.status === 'todo');
      case WorkViewType.ON_HOLD:
        return works.filter(work => work.status === 'on-hold');
      case WorkViewType.COMPLETED:
        return works.filter(work => work.status === 'completed');
      default:
        return works;
    }
  }, []);

  // 스마트 필터 적용
  const applySmartFilters = useCallback((works: Work[], filters: SmartFilter[]): Work[] => {
    if (filters.length === 0) return works;

    return works.filter(work => {
      return filters.every(filter => {
        switch (filter.type) {
          case SmartFilterType.ASSIGNEE:
            if (filter.value === 'unassigned') return !work.assigneeId;
            if (filter.value === 'me') return work.assigneeId === user?.id;
            return work.assigneeId === filter.value;
            
          case SmartFilterType.TAGS:
            if (Array.isArray(filter.value)) {
              return filter.value.some(tag => work.tags.includes(tag));
            }
            return work.tags.includes(filter.value as string);
            
          case SmartFilterType.PRIORITY:
            return work.priority === filter.value;
            
          case SmartFilterType.TYPE:
            return work.type === filter.value;
            
          case SmartFilterType.WORKSPACE:
            if (filter.value === 'no-workspace') return !work.workspaceId;
            return work.workspaceId === filter.value;
            
          case SmartFilterType.DUE_DATE:
            if (!work.dueDate) return filter.value === DateRangeFilter.NO_DATE;
            switch (filter.value) {
              case DateRangeFilter.TODAY:
                return isToday(work.dueDate);
              case DateRangeFilter.THIS_WEEK:
                return isThisWeek(work.dueDate);
              case DateRangeFilter.OVERDUE:
                return isOverdue(work.dueDate);
              case DateRangeFilter.NO_DATE:
                return false; // 이미 dueDate가 있으므로
              default:
                return true;
            }
            
          default:
            return true;
        }
      });
    });
  }, [user?.id, isToday, isThisWeek, isOverdue]);

  // 검색어 필터 적용
  const applySearchFilter = useCallback((works: Work[], searchQuery: string): Work[] => {
    if (!searchQuery.trim()) return works;
    
    const query = searchQuery.toLowerCase().trim();
    return works.filter(work => 
      work.title.toLowerCase().includes(query) ||
      work.description?.toLowerCase().includes(query) ||
      work.tags.some(tag => tag.toLowerCase().includes(query))
    );
  }, []);

  // 정렬 적용
  const applySorting = useCallback((works: Work[], sortBy: SortOption, sortDirection: SortDirection): Work[] => {
    const sorted = [...works].sort((a, b) => {
      let comparison = 0;
      
      switch (sortBy) {
        case SortOption.IMPORTANCE:
          comparison = calculateImportanceScore(b) - calculateImportanceScore(a);
          break;
        case SortOption.DUE_DATE:
          const aDate = a.dueDate ? new Date(a.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
          const bDate = b.dueDate ? new Date(b.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
          comparison = aDate - bDate;
          break;
        case SortOption.CREATION_DATE:
          comparison = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
          break;
        case SortOption.PRIORITY:
          const priorityOrder = { urgent: 4, high: 3, medium: 2, low: 1 };
          comparison = priorityOrder[b.priority] - priorityOrder[a.priority];
          break;
        case SortOption.TITLE:
          comparison = a.title.localeCompare(b.title, 'ko');
          break;
        case SortOption.STATUS:
          const statusOrder = { todo: 3, 'on-hold': 2, completed: 1 };
          comparison = statusOrder[b.status] - statusOrder[a.status];
          break;
        default:
          comparison = 0;
      }
      
      return sortDirection === SortDirection.DESC ? -comparison : comparison;
    });

    return sorted;
  }, [calculateImportanceScore]);

  // 필터된 및 정렬된 워크 목록
  const filteredAndSortedWorks = useMemo((): FilteredWorksResult => {
    const { works } = worksHook;
    if (!works) {
      return {
        works: [],
        totalCount: 0,
        filteredCount: 0,
        appliedFilters: [],
        availableFilters: []
      };
    }

    // 1단계: 기본 보기 적용
    let filteredWorks = getWorksByView(works, filtersAndSort.view);
    
    // 2단계: 스마트 필터 적용
    filteredWorks = applySmartFilters(filteredWorks, filtersAndSort.filters);
    
    // 3단계: 검색어 필터 적용
    filteredWorks = applySearchFilter(filteredWorks, filtersAndSort.searchQuery || '');
    
    // 4단계: 정렬 적용
    filteredWorks = applySorting(filteredWorks, filtersAndSort.sortBy, filtersAndSort.sortDirection);

    return {
      works: filteredWorks,
      totalCount: works.length,
      filteredCount: filteredWorks.length,
      appliedFilters: filtersAndSort.filters,
      availableFilters: [] // TODO: 동적으로 생성
    };
  }, [worksHook.works, filtersAndSort, getWorksByView, applySmartFilters, applySearchFilter, applySorting]);

  // 사용 가능한 필터 옵션들 생성
  const availableFilterOptions = useMemo((): FilterGroup[] => {
    const { works } = worksHook;
    if (!works) return [];

    const currentViewWorks = getWorksByView(works, filtersAndSort.view);
    
    const filterGroups: FilterGroup[] = [
      // 담당자 필터
      {
        type: SmartFilterType.ASSIGNEE,
        label: '담당자',
        icon: '👤',
        allowMultiple: false,
        options: [
          { value: 'me', label: '내 작업', count: currentViewWorks.filter(w => w.assigneeId === user?.id).length },
          { value: 'unassigned', label: '미지정', count: currentViewWorks.filter(w => !w.assigneeId).length },
          // TODO: 다른 팀원들 옵션도 추가
        ].filter(option => option.count > 0)
      },
      
      // 우선순위 필터
      {
        type: SmartFilterType.PRIORITY,
        label: '우선순위',
        icon: '🔥',
        allowMultiple: true,
        options: [
          { value: 'urgent', label: '긴급', count: currentViewWorks.filter(w => w.priority === 'urgent').length },
          { value: 'high', label: '높음', count: currentViewWorks.filter(w => w.priority === 'high').length },
          { value: 'medium', label: '보통', count: currentViewWorks.filter(w => w.priority === 'medium').length },
          { value: 'low', label: '낮음', count: currentViewWorks.filter(w => w.priority === 'low').length },
        ].filter(option => option.count > 0)
      },
      
      // 마감일 필터
      {
        type: SmartFilterType.DUE_DATE,
        label: '마감일',
        icon: '📅',
        allowMultiple: false,
        options: [
          { value: DateRangeFilter.OVERDUE, label: '기한 초과', count: currentViewWorks.filter(w => w.dueDate && isOverdue(w.dueDate)).length },
          { value: DateRangeFilter.TODAY, label: '오늘', count: currentViewWorks.filter(w => w.dueDate && isToday(w.dueDate)).length },
          { value: DateRangeFilter.THIS_WEEK, label: '이번 주', count: currentViewWorks.filter(w => w.dueDate && isThisWeek(w.dueDate)).length },
          { value: DateRangeFilter.NO_DATE, label: '날짜 없음', count: currentViewWorks.filter(w => !w.dueDate).length },
        ].filter(option => option.count > 0)
      },
      
      // 태그 필터 (동적으로 생성)
      {
        type: SmartFilterType.TAGS,
        label: '태그',
        icon: '🏷️',
        allowMultiple: true,
        options: (() => {
          const tagCounts = new Map<string, number>();
          currentViewWorks.forEach(work => {
            work.tags.forEach(tag => {
              tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
            });
          });
          
          return Array.from(tagCounts.entries())
            .map(([tag, count]) => ({ value: tag, label: tag, count }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 10); // 최대 10개 태그만 표시
        })()
      }
    ];

    return filterGroups.filter(group => group.options.length > 0);
  }, [worksHook.works, filtersAndSort.view, user?.id, getWorksByView, isOverdue, isToday, isThisWeek]);

  // 필터/정렬 상태 업데이트 함수들
  const setView = useCallback((view: WorkViewType) => {
    setFiltersAndSort(prev => ({ ...prev, view }));
  }, []);

  const addFilter = useCallback((filter: Omit<SmartFilter, 'id'>) => {
    const newFilter: SmartFilter = {
      ...filter,
      id: `${filter.type}-${Date.now()}`
    };
    setFiltersAndSort(prev => ({
      ...prev,
      filters: [...prev.filters, newFilter]
    }));
  }, []);

  const removeFilter = useCallback((filterId: string) => {
    setFiltersAndSort(prev => ({
      ...prev,
      filters: prev.filters.filter(filter => filter.id !== filterId)
    }));
  }, []);

  const clearAllFilters = useCallback(() => {
    setFiltersAndSort(prev => ({
      ...prev,
      filters: []
    }));
  }, []);

  const setSorting = useCallback((sortBy: SortOption, sortDirection?: SortDirection) => {
    setFiltersAndSort(prev => ({
      ...prev,
      sortBy,
      sortDirection: sortDirection || prev.sortDirection
    }));
  }, []);

  const setSearchQuery = useCallback((searchQuery: string) => {
    setFiltersAndSort(prev => ({ ...prev, searchQuery }));
  }, []);

  return {
    // 데이터
    ...worksHook, // 기본 useWorks 훅의 모든 기능
    filteredWorks: filteredAndSortedWorks,
    availableFilterOptions,
    
    // 필터/정렬 상태
    filtersAndSort,
    
    // 상태 업데이트 함수들
    setView,
    addFilter,
    removeFilter,
    clearAllFilters,
    setSorting,
    setSearchQuery,
    
    // 유틸리티 함수들
    calculateImportanceScore,
    isToday,
    isThisWeek,
    isOverdue,
  };
}