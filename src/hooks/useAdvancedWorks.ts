'use client';

import { useState, useEffect, useMemo } from 'react';
import { useWorks } from './useWorks';
import { WorkViewType, SortOption, SortDirection } from '@/types/work.types';

export function useAdvancedWorks() {
  const worksHook = useWorks();
  
  const [filtersAndSort, setFiltersAndSort] = useState<any>({
    view: WorkViewType.ACTIVE,
    filters: [],
    sortBy: SortOption.CREATION_DATE,
    sortDirection: SortDirection.DESC,
    searchQuery: '',
  });

  useEffect(() => {
    worksHook.fetchWorks({});
  }, []);

  const filteredAndSortedWorks = useMemo(() => {
    if (!worksHook.works) return { works: [], totalCount: 0, filteredCount: 0, appliedFilters: [], availableFilters: [] };
    
    let result = worksHook.works;
    
    // 단순 필터
    if (filtersAndSort.view === WorkViewType.ACTIVE) {
      result = result.filter(w => w.status === 'todo');
    } else if (filtersAndSort.view === WorkViewType.ON_HOLD) {
      result = result.filter(w => w.status === 'on-hold');
    } else if (filtersAndSort.view === WorkViewType.COMPLETED) {
      result = result.filter(w => w.status === 'completed');
    }

    return {
      works: result,
      totalCount: worksHook.works.length,
      filteredCount: result.length,
      appliedFilters: [],
      availableFilters: []
    };
  }, [worksHook.works, filtersAndSort.view]);

  return {
    ...worksHook,
    filteredWorks: filteredAndSortedWorks,
    availableFilterOptions: [],
    filtersAndSort,
    setView: (view: any) => setFiltersAndSort({ ...filtersAndSort, view }),
    addFilter: () => {},
    removeFilter: () => {},
    clearAllFilters: () => {},
    setSorting: () => {},
    setSearchQuery: () => {},
    calculateImportanceScore: () => 0,
    isToday: () => false,
    isThisWeek: () => false,
    isOverdue: () => false,
  };
}
