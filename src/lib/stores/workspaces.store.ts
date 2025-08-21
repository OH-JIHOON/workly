import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { workspaces, type WorkspaceWithDetails } from '../api/workspaces.api';
import type { 
  CreateWorkspaceDto, 
  UpdateWorkspaceDto, 
  WorkspaceQueryDto, 
  WorkspaceStatus,
  WorkspaceStats 
} from '@/types/workspace.types';

// API 상태 타입 정의
interface ApiState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

interface PaginatedApiState<T> {
  data: T[];
  count: number;
  hasMore: boolean;
  loading: boolean;
  error: string | null;
}

interface WorkspacesState {
  // 워크스페이스 목록
  list: PaginatedApiState<WorkspaceWithDetails>;
  
  // 현재 워크스페이스
  current: ApiState<WorkspaceWithDetails>;
  
  // 활성 워크스페이스들 (간단한 버전)
  active: ApiState<WorkspaceWithDetails[]>;
  
  // 워크스페이스 통계
  stats: ApiState<WorkspaceStats>;
  
  // 검색 결과
  search: PaginatedApiState<WorkspaceWithDetails>;
  
  // 필터링 옵션
  filters: WorkspaceQueryDto;
  
  // 액션들
  fetchWorkspaces: (userId: string, filters?: WorkspaceQueryDto, reset?: boolean) => Promise<void>;
  fetchWorkspace: (id: string) => Promise<void>;
  createWorkspace: (data: CreateWorkspaceDto, ownerId: string) => Promise<WorkspaceWithDetails | null>;
  updateWorkspace: (id: string, updates: UpdateWorkspaceDto) => Promise<WorkspaceWithDetails | null>;
  updateWorkspaceStatus: (id: string, status: WorkspaceStatus) => Promise<void>;
  deleteWorkspace: (id: string) => Promise<void>;
  fetchActiveWorkspaces: (userId: string) => Promise<void>;
  fetchWorkspaceStats: (userId: string) => Promise<void>;
  searchWorkspaces: (userId: string, searchTerm: string, options?: { limit?: number; offset?: number }) => Promise<void>;
  
  // 유틸리티
  setFilters: (filters: Partial<WorkspaceQueryDto>) => void;
  clearError: (key: keyof Pick<WorkspacesState, 'list' | 'current' | 'active' | 'stats' | 'search'>) => void;
  reset: () => void;
}

// 초기 API 상태
const createInitialApiState = <T>(): ApiState<T> => ({
  data: null,
  loading: false,
  error: null,
});

const createInitialPaginatedState = <T>(): PaginatedApiState<T> => ({
  data: [],
  count: 0,
  hasMore: false,
  loading: false,
  error: null,
});

export const useWorkspaces = create<WorkspacesState>()(
  immer((set, get) => ({
    // 초기 상태
    list: createInitialPaginatedState<WorkspaceWithDetails>(),
    current: createInitialApiState<WorkspaceWithDetails>(),
    active: createInitialApiState<WorkspaceWithDetails[]>(),
    stats: createInitialApiState<WorkspaceStats>(),
    search: createInitialPaginatedState<WorkspaceWithDetails>(),
    filters: {},
    
    // 워크스페이스 목록 조회
    fetchWorkspaces: async (userId: string, filters?: WorkspaceQueryDto, reset = false) => {
      set((state) => {
        if (reset) {
          state.list = createInitialPaginatedState<WorkspaceWithDetails>();
        }
        state.list.loading = true;
        state.list.error = null;
      });
      
      try {
        const currentData = get().list.data;
        const offset = reset ? 0 : currentData.length;
        
        const queryFilters = {
          ...filters,
          page: Math.floor(offset / (filters?.limit || 20)) + 1,
          limit: filters?.limit || 20,
        };
        
        const result = await workspaces.list(userId, queryFilters);
        
        set((state) => {
          state.list.loading = false;
          if (reset) {
            state.list.data = result.data;
          } else {
            state.list.data.push(...result.data);
          }
          state.list.count = result.count;
          state.list.hasMore = result.hasMore;
          
          if (filters) {
            state.filters = filters;
          }
        });
      } catch (error) {
        set((state) => {
          state.list.loading = false;
          state.list.error = error instanceof Error ? error.message : '워크스페이스 조회에 실패했습니다';
        });
      }
    },
    
    // 단일 워크스페이스 조회
    fetchWorkspace: async (id: string) => {
      set((state) => {
        state.current.loading = true;
        state.current.error = null;
      });
      
      try {
        const result = await workspaces.get(id);
        
        if (result.data) {
          set((state) => {
            state.current.loading = false;
            state.current.data = result.data;
          });
        } else {
          throw new Error(result.error?.message || '워크스페이스를 찾을 수 없습니다');
        }
      } catch (error) {
        set((state) => {
          state.current.loading = false;
          state.current.error = error instanceof Error ? error.message : '워크스페이스 조회에 실패했습니다';
        });
      }
    },
    
    // 워크스페이스 생성
    createWorkspace: async (data: CreateWorkspaceDto, ownerId: string) => {
      try {
        const result = await workspaces.create(data, ownerId);
        
        if (result.data) {
          // 목록에 새로운 워크스페이스 추가
          set((state) => {
            state.list.data.unshift(result.data!);
            state.list.count += 1;
          });
          
          return result.data;
        } else {
          throw new Error(result.error?.message || '워크스페이스 생성에 실패했습니다');
        }
      } catch (error) {
        console.error('워크스페이스 생성 오류:', error);
        throw error;
      }
    },
    
    // 워크스페이스 업데이트
    updateWorkspace: async (id: string, updates: UpdateWorkspaceDto) => {
      try {
        const result = await workspaces.update(id, updates);
        
        if (result.data) {
          // 목록과 현재 워크스페이스 상태 업데이트
          set((state) => {
            const listIndex = state.list.data.findIndex(w => w.id === id);
            if (listIndex !== -1) {
              state.list.data[listIndex] = result.data!;
            }
            
            if (state.current.data?.id === id) {
              state.current.data = result.data!;
            }
          });
          
          return result.data;
        } else {
          throw new Error(result.error?.message || '워크스페이스 업데이트에 실패했습니다');
        }
      } catch (error) {
        console.error('워크스페이스 업데이트 오류:', error);
        throw error;
      }
    },
    
    // 워크스페이스 상태 변경
    updateWorkspaceStatus: async (id: string, status: WorkspaceStatus) => {
      try {
        const result = await workspaces.updateStatus(id, status);
        
        if (result.data) {
          // 상태 업데이트
          set((state) => {
            const listIndex = state.list.data.findIndex(w => w.id === id);
            if (listIndex !== -1) {
              state.list.data[listIndex] = result.data!;
            }
            
            if (state.current.data?.id === id) {
              state.current.data = result.data!;
            }
          });
        } else {
          throw new Error(result.error?.message || '워크스페이스 상태 변경에 실패했습니다');
        }
      } catch (error) {
        console.error('워크스페이스 상태 변경 오류:', error);
        throw error;
      }
    },
    
    // 워크스페이스 삭제
    deleteWorkspace: async (id: string) => {
      try {
        const result = await workspaces.delete(id);
        
        if (result.error) {
          throw new Error(result.error.message || '워크스페이스 삭제에 실패했습니다');
        }
        
        // 목록에서 제거
        set((state) => {
          state.list.data = state.list.data.filter(w => w.id !== id);
          state.list.count -= 1;
          
          if (state.current.data?.id === id) {
            state.current.data = null;
          }
        });
      } catch (error) {
        console.error('워크스페이스 삭제 오류:', error);
        throw error;
      }
    },
    
    // 활성 워크스페이스 조회
    fetchActiveWorkspaces: async (userId: string) => {
      set((state) => {
        state.active.loading = true;
        state.active.error = null;
      });
      
      try {
        const result = await workspaces.getActiveWorkspaces(userId);
        
        set((state) => {
          state.active.loading = false;
          state.active.data = result.data || [];
        });
      } catch (error) {
        set((state) => {
          state.active.loading = false;
          state.active.error = error instanceof Error ? error.message : '활성 워크스페이스 조회에 실패했습니다';
        });
      }
    },
    
    // 워크스페이스 통계 조회
    fetchWorkspaceStats: async (userId: string) => {
      set((state) => {
        state.stats.loading = true;
        state.stats.error = null;
      });
      
      try {
        const result = await workspaces.getStats(userId);
        
        if (result.data) {
          set((state) => {
            state.stats.loading = false;
            state.stats.data = result.data;
          });
        } else {
          throw new Error(result.error?.message || '통계 조회에 실패했습니다');
        }
      } catch (error) {
        set((state) => {
          state.stats.loading = false;
          state.stats.error = error instanceof Error ? error.message : '워크스페이스 통계 조회에 실패했습니다';
        });
      }
    },
    
    // 워크스페이스 검색
    searchWorkspaces: async (userId: string, searchTerm: string, options = {}) => {
      set((state) => {
        state.search.loading = true;
        state.search.error = null;
      });
      
      try {
        const result = await workspaces.search(userId, searchTerm, options);
        
        set((state) => {
          state.search.loading = false;
          state.search.data = result.data;
          state.search.count = result.count;
          state.search.hasMore = result.hasMore;
        });
      } catch (error) {
        set((state) => {
          state.search.loading = false;
          state.search.error = error instanceof Error ? error.message : '워크스페이스 검색에 실패했습니다';
        });
      }
    },
    
    // 필터 설정
    setFilters: (filters: Partial<WorkspaceQueryDto>) => {
      set((state) => {
        state.filters = { ...state.filters, ...filters };
      });
    },
    
    // 에러 클리어
    clearError: (key) => {
      set((state) => {
        state[key].error = null;
      });
    },
    
    // 상태 리셋
    reset: () => {
      set((state) => {
        state.list = createInitialPaginatedState<WorkspaceWithDetails>();
        state.current = createInitialApiState<WorkspaceWithDetails>();
        state.active = createInitialApiState<WorkspaceWithDetails[]>();
        state.stats = createInitialApiState<WorkspaceStats>();
        state.search = createInitialPaginatedState<WorkspaceWithDetails>();
        state.filters = {};
      });
    },
  }))
);

// 선택자 함수들 (성능 최적화용)
export const selectWorkspaces = (state: WorkspacesState) => state.list;
export const selectCurrentWorkspace = (state: WorkspacesState) => state.current;
export const selectActiveWorkspaces = (state: WorkspacesState) => state.active;
export const selectWorkspaceStats = (state: WorkspacesState) => state.stats;
export const selectWorkspaceSearch = (state: WorkspacesState) => state.search;