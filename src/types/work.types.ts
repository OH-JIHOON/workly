/**
 * Work 관련 타입 정의 - 워클리의 최소 작업 단위
 */

// Work 상태 (단순화된 3단계 상태)
export enum WorkStatus {
  TODO = 'todo', // 디폴트 상태 - 수행해야 할 업무
  ON_HOLD = 'on-hold', // 보류 상태 - 일시정지된 업무
  COMPLETED = 'completed', // 완료 상태 - 완료된 업무

  // 기존 호환성을 위한 alias (실제로는 위 3가지만 사용)
  DEFERRED = 'on-hold', // 기존 deferred -> on-hold로 매핑
  DONE = 'completed', // 기존 done -> completed로 매핑
}

// Work 우선순위
export enum WorkPriority {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  URGENT = 'urgent',
}


// 기본 사용자 정보
export interface WorkUser {
  id: string;
  name: string; // 백엔드 호환성을 위해 추가
  firstName?: string; // 선택적으로 변경
  lastName?: string; // 선택적으로 변경
  email: string;
  avatar?: string;
}

// 워크스페이스 정보
export interface WorkWorkspace {
  id: string;
  name: string;
  description?: string;
  ownerId: string;
}

// 워크 레이블
export interface WorkLabel {
  id: string;
  name: string;
  color: string;
  description?: string;
}

// 시간 기록
export interface TimeEntry {
  id: string;
  duration: number; // 분 단위
  description?: string;
  startTime: string;
  endTime?: string;
  userId: string;
  user: WorkUser;
}

// 워크 댓글
export interface WorkComment {
  id: string;
  content: string;
  authorId: string;
  author: WorkUser;
  createdAt: string;
  updatedAt: string;
}

// 워크 의존성
export interface WorkDependency {
  id: string;
  dependentWorkId: string;
  dependsOnWorkId: string;
  dependentWork: Work;
  dependsOnWork: Work;
}

// 메인 워크 인터페이스 - 워클리의 최소 작업 단위
export interface Work {
  id: string;
  title: string;
  description?: string;
  status: WorkStatus;
  priority: WorkPriority;
  type: WorkType;           // 워크 타입 추가
  dueDate?: string;
  startDate?: string;
  completedAt?: string;
  workspaceId?: string;
  assigneeId?: string;
  reporterId: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;

  // 미래 확장용 필드들 (현재는 기본값)
  goalId?: string;
  parentWorkId?: string;
  estimatedHours?: number;
  actualHours?: number;
  progress?: number;
  workflowStageId?: string;
  customFields?: { [key: string]: string | number | boolean };

  // Relations
  workspace?: WorkWorkspace;
  assignee?: WorkUser;
  reporter?: WorkUser; // 선택적으로 변경
  parentWork?: Work;
  subworks?: Work[]; // 선택적으로 변경
  labels?: WorkLabel[]; // 선택적으로 변경
  comments?: WorkComment[]; // 선택적으로 변경
  dependencies?: WorkDependency[]; // 선택적으로 변경
  dependents?: WorkDependency[]; // 선택적으로 변경
  watchers?: WorkUser[]; // 선택적으로 변경
  timeEntries?: TimeEntry[]; // 선택적으로 변경

  // Computed properties
  isOverdue?: boolean;
  isDueSoon?: boolean;
  hasSubworks?: boolean;
  hasDependencies?: boolean;
  hasBlockingDependencies?: boolean;
}

// 워크 생성 DTO
export interface CreateWorkDto {
  title: string;
  description?: string;
  type?: WorkType;          // 워크 타입 추가
  workspaceId?: string;
  assigneeId?: string;
  parentWorkId?: string;
  priority?: WorkPriority;
  dueDate?: string;
  startDate?: string;
  estimatedHours?: number;
  tags?: string[];
  labelIds?: string[];
  customFields?: Record<string, any>;
}

// 워크 업데이트 DTO
export interface UpdateWorkDto {
  title?: string;
  description?: string;
  status?: WorkStatus;
  priority?: WorkPriority;
  type?: WorkType;          // 워크 타입 추가
  assigneeId?: string; // 담당자 변경 지원
  workspaceId?: string; // 워크스페이스(프로젝트) 변경 지원
  dueDate?: string;
  startDate?: string;
  estimatedHours?: number;
  progress?: number;
  tags?: string[];
  labelIds?: string[];
  customFields?: Record<string, any>;
}

// 워크 쿼리 DTO
export interface WorkQueryDto {
  page?: number;
  limit?: number;
  status?: WorkStatus;
  priority?: WorkPriority;
  type?: WorkType;          // 워크 타입 추가
  workspaceId?: string;
  assigneeId?: string;
  reporterId?: string;
  dueDate?: string;
  search?: string;
  sortBy?: string;
  sortOrder?: 'ASC' | 'DESC';
  includeSubworks?: boolean;
  labelIds?: string[];
  tags?: string[];
}

// 페이지네이션 응답
export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// GTD 컨텍스트
export type GTDContext = 'inbox' | 'next' | 'waiting' | 'someday';

// 기본 스마트 필터 (기존 호환성)
export type BasicSmartFilter = 'today' | 'completed' | 'all';

// 워크 통계 (새로운 3단계 상태 시스템)
export interface WorkStats {
  total: number;
  todo: number; // 디폴트 상태
  on_hold: number; // 보류 상태
  completed: number; // 완료 상태
  overdue: number; // 마감일 지난 항목

  // 기존 호환성을 위한 필드 (deprecated)
  pending?: number; // = todo
  deferred?: number; // = on_hold
}

// 워크 활동
export interface WorkActivity {
  id: string;
  type: 'created' | 'updated' | 'commented' | 'status_changed' | 'assigned';
  description: string;
  userId: string;
  user: WorkUser;
  workId: string;
  createdAt: string;
  metadata?: { [key: string]: any };
}

// 워크 배치 작업
export interface WorkBatchOperation {
  workIds: string[];
  operation: 'update_status' | 'update_priority' | 'assign' | 'add_labels' | 'delete';
  data: any;
}

// TaskFilterSettings 제거됨 - 더 간단한 필터링 시스템으로 통합

// 워크 보드 컬럼
export interface WorkBoardColumn {
  id: string;
  title: string;
  status: WorkStatus;
  limit?: number;
  works: Work[];
}

// 워크 보드
export interface WorkBoard {
  id: string;
  name: string;
  description?: string;
  workspaceId?: string;
  columns: WorkBoardColumn[];
  settings?: {
    swimlanes?: 'none' | 'assignee' | 'priority' | 'type';
    grouping?: 'none' | 'workspace' | 'assignee';
  };
}

// 모멘텀 점수 (RICE 모델)
export interface MomentumScore {
  reach: number;      // 프로젝트 중요도 (0-10)
  impact: number;     // 긴급성/중요성 (0-10)
  confidence: number; // 명확성 (0-10)
  effort: number;     // 예상 소요 시간 역가중치 (0-10)
  total: number;      // 계산된 총점
}

// GTD 기반 업무 확장
export interface GTDWork extends Work {
  momentumScore: MomentumScore;
  gtdContext: GTDContext;
  isActionable: boolean;
  canComplete2Minutes: boolean;
  nextAction?: string;
  clarified: boolean;
}

// 업무 생성 위자드 관련 타입 제거됨

// 홈 대시보드 필터 (GTD 방법론 기반)
export type HomeDashboardFilter = 'today' | 'inbox' | 'someday' | 'completed' | 'all';

// 체크리스트 아이템
export interface ChecklistItem {
  id: string;
  text: string;
  completed: boolean;
  order: number;
}

// 업무 관계 타입
export type WorkRelationshipType = 'blocks' | 'blocked_by' | 'related' | 'parent' | 'child';

// 업무 관계
export interface WorkRelationship {
  id: string;
  targetWorkId: string;
  type: WorkRelationshipType;
  targetWork?: Work;
}

// 위키 레퍼런스
export interface WikiReference {
  id: string;
  title: string;
  url: string;
  description?: string;
}

// 확장된 업무 상세 정보
export interface WorkDetail extends Work {
  descriptionMarkdown?: string;
  checklist: ChecklistItem[];
  relationships: WorkRelationship[];
  wikiReferences: WikiReference[];
  estimatedTimeMinutes?: number;
  loggedTimeMinutes?: number;
}

// 업무 상세 업데이트 DTO
export interface UpdateWorkDetailDto extends UpdateWorkDto {
  descriptionMarkdown?: string;
  checklist?: ChecklistItem[];
  relationships?: WorkRelationship[];
  wikiReferences?: WikiReference[];
  estimatedTimeMinutes?: number;
  loggedTimeMinutes?: number;
}

// ========================
// 호환성을 위한 기존 타입 alias
// ========================
export type TaskStatus = WorkStatus;
export type TaskPriority = WorkPriority;
export type Task = Work;
export type TaskUser = WorkUser;
export type TaskWorkspace = WorkWorkspace;
export type TaskLabel = WorkLabel;
export type TaskComment = WorkComment;
export type TaskDependency = WorkDependency;
export type CreateTaskDto = CreateWorkDto;
export type UpdateTaskDto = UpdateWorkDto;
export type TaskQueryDto = WorkQueryDto;
export type TaskStats = WorkStats;
export type TaskActivity = WorkActivity;
export type TaskBatchOperation = WorkBatchOperation;
export type TaskBoardColumn = WorkBoardColumn;
export type TaskBoard = WorkBoard;
export type GTDTask = GTDWork;
// TaskWizard 타입 alias 제거됨
export type TaskRelationshipType = WorkRelationshipType;
export type TaskRelationship = WorkRelationship;
export type TaskDetail = WorkDetail;
export type UpdateTaskDetailDto = UpdateWorkDetailDto;

// ========================
// 고급 필터링 및 정렬 시스템
// ========================

// 기본 보기 탭 종류
export enum WorkViewType {
  ACTIVE = 'active',      // todo 상태의 모든 작업
  ON_HOLD = 'on-hold',    // on-hold 상태의 작업
  COMPLETED = 'completed' // completed 상태의 작업
}

// 워크 타입 (업무 종류)
export enum WorkType {
  TASK = 'task',           // 일반 작업
  BUG = 'bug',             // 버그
  FEATURE = 'feature',     // 기능
  IMPROVEMENT = 'improvement', // 개선
  RESEARCH = 'research'    // 연구/조사
}

// 스마트 필터 종류
export enum SmartFilterType {
  ASSIGNEE = 'assignee',     // 담당자 필터
  TAGS = 'tags',             // 태그 필터
  DUE_DATE = 'dueDate',      // 마감일 필터
  PRIORITY = 'priority',     // 우선순위 필터
  TYPE = 'type',             // 워크 타입 필터
  WORKSPACE = 'workspace'    // 워크스페이스 필터
}

// 날짜 범위 필터 옵션
export enum DateRangeFilter {
  TODAY = 'today',           // 오늘
  THIS_WEEK = 'thisWeek',    // 이번 주
  NEXT_WEEK = 'nextWeek',    // 다음 주
  THIS_MONTH = 'thisMonth',  // 이번 달
  NEXT_MONTH = 'nextMonth',  // 다음 달
  NO_DATE = 'noDate',        // 날짜 없음
  OVERDUE = 'overdue',       // 기한 초과
  CUSTOM = 'custom'          // 사용자 정의 범위
}

// 개별 스마트 필터 객체
export interface SmartFilter {
  id: string;
  type: SmartFilterType;
  label: string;              // 화면에 표시될 레이블 (e.g., "담당자: 오지훈")
  value: string | string[];   // 필터 값
  operator?: 'equals' | 'contains' | 'in' | 'not_in' | 'range'; // 필터 연산자
}

// 정렬 옵션
export enum SortOption {
  IMPORTANCE = 'importance',     // 중요도 순 (기본)
  DUE_DATE = 'dueDate',          // 마감일 순
  CREATION_DATE = 'createdAt',   // 생성일 순
  PRIORITY = 'priority',         // 우선순위 순
  TITLE = 'title',               // 이름 순
  STATUS = 'status',             // 상태 순
  ASSIGNEE = 'assignee'          // 담당자 순
}

// 정렬 방향
export enum SortDirection {
  ASC = 'asc',   // 오름차순
  DESC = 'desc'  // 내림차순
}

// 전체 필터링 및 정렬 상태
export interface WorkFiltersAndSort {
  // 기본 보기
  view: WorkViewType;
  
  // 스마트 필터들
  filters: SmartFilter[];
  
  // 정렬 옵션
  sortBy: SortOption;
  sortDirection: SortDirection;
  
  // 검색어 (선택적)
  searchQuery?: string;
  
  // 커스텀 날짜 범위 (DateRangeFilter.CUSTOM 사용시)
  customDateRange?: {
    startDate: string;
    endDate: string;
  };
}

// 필터 가능한 값들의 옵션
export interface FilterOption {
  value: string;
  label: string;
  count?: number; // 해당 필터값을 가진 워크의 개수
}

// 필터 그룹 (UI 표시용)
export interface FilterGroup {
  type: SmartFilterType;
  label: string;
  icon?: string;
  options: FilterOption[];
  allowMultiple: boolean; // 다중 선택 허용 여부
}

// 워크 필터링 결과
export interface FilteredWorksResult {
  works: Work[];
  totalCount: number;
  filteredCount: number;
  appliedFilters: SmartFilter[];
  availableFilters: FilterGroup[];
}

// 프리셋 필터 (자주 사용하는 필터 조합)
export interface FilterPreset {
  id: string;
  name: string;
  description?: string;
  filters: WorkFiltersAndSort;
  isDefault?: boolean;
  userId?: string; // 사용자별 프리셋
}

// 필터 히스토리 (최근 사용한 필터 추적)
export interface FilterHistory {
  id: string;
  filters: WorkFiltersAndSort;
  usedAt: string;
  userId: string;
}