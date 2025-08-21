// Work 컴포넌트들 - 워클리의 최소 작업 단위
export { WorkList } from './WorkList';
export { WorkComposer } from './WorkComposer';
export { WorkCard } from './WorkCard';
export { WorkDetailPage } from './WorkDetailPage';
export { WorkMarkdownEditor } from './WorkMarkdownEditor';

// 고급 필터링 및 정렬 시스템 컴포넌트들
export { WorkViewTabs, SimpleWorkViewTabs, WorkViewDropdown, WorkViewSegmentedControl } from './WorkViewTabs';
export { SmartFilterBar } from './SmartFilterBar';
export { SortDropdown, SimpleSortDropdown } from './SortDropdown';

// 타입들도 re-export
export type { 
  Work, 
  WorkStatus, 
  WorkPriority, 
  CreateWorkDto, 
  UpdateWorkDto, 
  WorkQueryDto,
  // 새로운 필터링/정렬 타입들
  WorkViewType,
  SmartFilter,
  SmartFilterType,
  SortOption,
  SortDirection,
  WorkFiltersAndSort,
  FilteredWorksResult,
  FilterGroup,
  FilterOption,
  DateRangeFilter
} from '@/types/work.types';