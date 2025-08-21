import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { 
  contentBlocks, 
  contentComments,
  type ContentBlock,
  type ContentComment,
  type CreateBlockDto,
  type UpdateBlockDto,
  type CreateCommentDto,
  type BlockQueryDto
} from '../api/content-blocks.api';
import { apiClient } from '../api/client';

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

// 블록 트리 구조
interface BlockTree extends ContentBlock {
  children: BlockTree[];
}

// 블록 편집 상태
interface BlockEditingState {
  blockId: string | null;
  isEditing: boolean;
  content?: any;
}

interface ContentBlocksState {
  // 블록 목록 (워크스페이스별로 관리)
  blocks: Record<string, PaginatedApiState<ContentBlock>>;
  
  // 블록 트리 구조 (성능 최적화를 위해 평면화된 트리)
  blockTrees: Record<string, BlockTree[]>;
  
  // 현재 블록
  current: ApiState<ContentBlock>;
  
  // 블록 댓글들
  comments: Record<string, ApiState<ContentComment[]>>; // blockId별 댓글
  
  // 블록 편집 상태
  editing: BlockEditingState;
  
  // 검색 결과
  search: PaginatedApiState<ContentBlock>;
  
  // 블록 저장 상태
  saving: Record<string, boolean>; // 블록 ID별 저장 상태
  
  // 현재 워크스페이스 ID
  currentWorkspaceId: string | null;
  
  // 액션들
  fetchBlocks: (workspaceId: string, filters?: BlockQueryDto, reset?: boolean) => Promise<void>;
  fetchBlock: (blockId: string, includeChildren?: boolean) => Promise<void>;
  createBlock: (workspaceId: string, userId: string, blockData: CreateBlockDto) => Promise<ContentBlock | null>;
  updateBlock: (blockId: string, userId: string, updates: UpdateBlockDto) => Promise<ContentBlock | null>;
  duplicateBlock: (blockId: string, userId: string, newParentId?: string) => Promise<ContentBlock | null>;
  deleteBlock: (blockId: string) => Promise<void>;
  reorderBlock: (blockId: string, newOrderIndex: number, newParentId?: string) => Promise<void>;
  
  // 댓글 관련
  fetchBlockComments: (blockId: string) => Promise<void>;
  addComment: (blockId: string, userId: string, commentData: CreateCommentDto) => Promise<ContentComment | null>;
  updateComment: (commentId: string, updates: { content?: string; contentFormatted?: any }) => Promise<ContentComment | null>;
  deleteComment: (commentId: string) => Promise<void>;
  toggleCommentResolve: (commentId: string, userId: string) => Promise<void>;
  
  // 편집 상태 관리
  startEditing: (blockId: string, content?: any) => void;
  stopEditing: () => void;
  updateEditingContent: (content: any) => void;
  
  // 트리 관리
  buildBlockTree: (workspaceId: string) => void;
  getBlockChildren: (parentId: string | null, workspaceId: string) => ContentBlock[];
  
  // 실시간 업데이트
  subscribeToWorkspace: (workspaceId: string) => void;
  unsubscribeFromWorkspace: (workspaceId: string) => void;
  
  // 유틸리티
  setCurrentWorkspace: (workspaceId: string | null) => void;
  addBlockToStore: (workspaceId: string, block: ContentBlock) => void;
  updateBlockInStore: (block: ContentBlock) => void;
  removeBlockFromStore: (blockId: string) => void;
  clearError: (key: 'blocks' | 'current' | 'search') => void;
  reset: () => void;
  resetWorkspace: (workspaceId: string) => void;
}

// 초기 상태 생성 함수들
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

const createInitialEditingState = (): BlockEditingState => ({
  blockId: null,
  isEditing: false,
});

export const useContentBlocks = create<ContentBlocksState>()(
  immer((set, get) => ({
    // 초기 상태
    blocks: {},
    blockTrees: {},
    current: createInitialApiState<ContentBlock>(),
    comments: {},
    editing: createInitialEditingState(),
    search: createInitialPaginatedState<ContentBlock>(),
    saving: {},
    currentWorkspaceId: null,
    
    // 블록 목록 조회
    fetchBlocks: async (workspaceId: string, filters?: BlockQueryDto, reset = false) => {
      set((state) => {
        if (!state.blocks[workspaceId]) {
          state.blocks[workspaceId] = createInitialPaginatedState<ContentBlock>();
        }
        if (reset) {
          state.blocks[workspaceId] = createInitialPaginatedState<ContentBlock>();
        }
        state.blocks[workspaceId].loading = true;
        state.blocks[workspaceId].error = null;
      });
      
      try {
        const currentData = get().blocks[workspaceId]?.data || [];
        const queryFilters = {
          ...filters,
          page: reset ? 1 : Math.floor(currentData.length / (filters?.limit || 100)) + 1,
          limit: filters?.limit || 100,
        };
        
        const result = await contentBlocks.list(workspaceId, queryFilters);
        
        set((state) => {
          if (!state.blocks[workspaceId]) {
            state.blocks[workspaceId] = createInitialPaginatedState<ContentBlock>();
          }
          
          state.blocks[workspaceId].loading = false;
          if (reset) {
            state.blocks[workspaceId].data = result.data;
          } else {
            // 중복 제거하면서 추가
            const existingIds = new Set(state.blocks[workspaceId].data.map(b => b.id));
            const newBlocks = result.data.filter(b => !existingIds.has(b.id));
            state.blocks[workspaceId].data.push(...newBlocks);
          }
          state.blocks[workspaceId].count = result.count;
          state.blocks[workspaceId].hasMore = result.hasMore;
        });
        
        // 트리 구조 재구성
        get().buildBlockTree(workspaceId);
        
      } catch (error) {
        set((state) => {
          if (!state.blocks[workspaceId]) {
            state.blocks[workspaceId] = createInitialPaginatedState<ContentBlock>();
          }
          state.blocks[workspaceId].loading = false;
          state.blocks[workspaceId].error = error instanceof Error ? error.message : '블록 조회에 실패했습니다';
        });
      }
    },
    
    // 단일 블록 조회
    fetchBlock: async (blockId: string, includeChildren = false) => {
      set((state) => {
        state.current.loading = true;
        state.current.error = null;
      });
      
      try {
        const result = await contentBlocks.get(blockId, includeChildren);
        
        if (result.data) {
          set((state) => {
            state.current.loading = false;
            state.current.data = result.data;
          });
        } else {
          throw new Error(result.error?.message || '블록을 찾을 수 없습니다');
        }
      } catch (error) {
        set((state) => {
          state.current.loading = false;
          state.current.error = error instanceof Error ? error.message : '블록 조회에 실패했습니다';
        });
      }
    },
    
    // 블록 생성
    createBlock: async (workspaceId: string, userId: string, blockData: CreateBlockDto) => {
      const tempId = Date.now().toString();
      
      set((state) => {
        state.saving[tempId] = true;
      });
      
      try {
        const result = await contentBlocks.create(workspaceId, userId, blockData);
        
        if (result.data) {
          set((state) => {
            delete state.saving[tempId];
            
            // 블록 목록에 추가
            if (state.blocks[workspaceId]) {
              state.blocks[workspaceId].data.push(result.data!);
              state.blocks[workspaceId].count += 1;
            }
          });
          
          // 트리 구조 재구성
          get().buildBlockTree(workspaceId);
          
          return result.data;
        } else {
          throw new Error(result.error?.message || '블록 생성에 실패했습니다');
        }
      } catch (error) {
        set((state) => {
          delete state.saving[tempId];
        });
        console.error('블록 생성 오류:', error);
        throw error;
      }
    },
    
    // 블록 수정
    updateBlock: async (blockId: string, userId: string, updates: UpdateBlockDto) => {
      set((state) => {
        state.saving[blockId] = true;
      });
      
      try {
        const result = await contentBlocks.update(blockId, userId, updates);
        
        if (result.data) {
          set((state) => {
            delete state.saving[blockId];
            
            // 모든 워크스페이스의 블록 목록에서 업데이트
            Object.keys(state.blocks).forEach(workspaceId => {
              const blockIndex = state.blocks[workspaceId].data.findIndex(b => b.id === blockId);
              if (blockIndex !== -1) {
                state.blocks[workspaceId].data[blockIndex] = result.data!;
              }
            });
            
            // 현재 블록도 업데이트
            if (state.current.data?.id === blockId) {
              state.current.data = result.data!;
            }
          });
          
          // 트리 구조 재구성
          const workspaceId = result.data.workspace_id;
          get().buildBlockTree(workspaceId);
          
          return result.data;
        } else {
          throw new Error(result.error?.message || '블록 수정에 실패했습니다');
        }
      } catch (error) {
        set((state) => {
          delete state.saving[blockId];
        });
        console.error('블록 수정 오류:', error);
        throw error;
      }
    },
    
    // 블록 복사
    duplicateBlock: async (blockId: string, userId: string, newParentId?: string) => {
      try {
        const result = await contentBlocks.duplicate(blockId, userId, newParentId);
        
        if (result.data) {
          set((state) => {
            const workspaceId = result.data!.workspace_id;
            if (state.blocks[workspaceId]) {
              state.blocks[workspaceId].data.push(result.data!);
              state.blocks[workspaceId].count += 1;
            }
          });
          
          // 트리 구조 재구성
          const workspaceId = result.data.workspace_id;
          get().buildBlockTree(workspaceId);
          
          return result.data;
        } else {
          throw new Error(result.error?.message || '블록 복사에 실패했습니다');
        }
      } catch (error) {
        console.error('블록 복사 오류:', error);
        throw error;
      }
    },
    
    // 블록 삭제
    deleteBlock: async (blockId: string) => {
      try {
        const result = await contentBlocks.delete(blockId);
        
        if (result.error) {
          throw new Error(result.error.message || '블록 삭제에 실패했습니다');
        }
        
        let workspaceId: string | null = null;
        
        set((state) => {
          // 모든 워크스페이스에서 블록 제거
          Object.keys(state.blocks).forEach(wId => {
            const blockIndex = state.blocks[wId].data.findIndex(b => b.id === blockId);
            if (blockIndex !== -1) {
              workspaceId = wId;
              state.blocks[wId].data.splice(blockIndex, 1);
              state.blocks[wId].count = Math.max(0, state.blocks[wId].count - 1);
            }
          });
          
          // 현재 블록도 초기화
          if (state.current.data?.id === blockId) {
            state.current.data = null;
          }
          
          // 댓글도 제거
          delete state.comments[blockId];
        });
        
        // 트리 구조 재구성
        if (workspaceId) {
          get().buildBlockTree(workspaceId);
        }
        
      } catch (error) {
        console.error('블록 삭제 오류:', error);
        throw error;
      }
    },
    
    // 블록 순서 변경
    reorderBlock: async (blockId: string, newOrderIndex: number, newParentId?: string) => {
      try {
        const result = await contentBlocks.reorder(blockId, newOrderIndex, newParentId);
        
        if (result.data) {
          set((state) => {
            // 모든 워크스페이스의 블록 목록에서 업데이트
            Object.keys(state.blocks).forEach(workspaceId => {
              const blockIndex = state.blocks[workspaceId].data.findIndex(b => b.id === blockId);
              if (blockIndex !== -1) {
                state.blocks[workspaceId].data[blockIndex] = result.data!;
              }
            });
            
            // 현재 블록도 업데이트
            if (state.current.data?.id === blockId) {
              state.current.data = result.data!;
            }
          });
          
          // 트리 구조 재구성
          const workspaceId = result.data.workspace_id;
          get().buildBlockTree(workspaceId);
          
        } else {
          throw new Error(result.error?.message || '블록 순서 변경에 실패했습니다');
        }
      } catch (error) {
        console.error('블록 순서 변경 오류:', error);
        throw error;
      }
    },
    
    // 블록 댓글 조회
    fetchBlockComments: async (blockId: string) => {
      set((state) => {
        state.comments[blockId] = {
          data: null,
          loading: true,
          error: null
        };
      });
      
      try {
        const result = await contentComments.list(blockId);
        
        set((state) => {
          state.comments[blockId] = {
            data: result.data || [],
            loading: false,
            error: null
          };
        });
      } catch (error) {
        set((state) => {
          state.comments[blockId] = {
            data: null,
            loading: false,
            error: error instanceof Error ? error.message : '댓글 조회에 실패했습니다'
          };
        });
      }
    },
    
    // 댓글 추가
    addComment: async (blockId: string, userId: string, commentData: CreateCommentDto) => {
      try {
        const result = await contentComments.create(blockId, userId, commentData);
        
        if (result.data) {
          set((state) => {
            if (!state.comments[blockId]) {
              state.comments[blockId] = { data: [], loading: false, error: null };
            }
            if (state.comments[blockId].data) {
              state.comments[blockId].data!.push(result.data!);
            }
          });
          
          return result.data;
        } else {
          throw new Error(result.error?.message || '댓글 추가에 실패했습니다');
        }
      } catch (error) {
        console.error('댓글 추가 오류:', error);
        throw error;
      }
    },
    
    // 댓글 수정
    updateComment: async (commentId: string, updates: { content?: string; contentFormatted?: any }) => {
      try {
        const result = await contentComments.update(commentId, updates);
        
        if (result.data) {
          set((state) => {
            // 모든 블록의 댓글에서 업데이트
            Object.keys(state.comments).forEach(blockId => {
              if (state.comments[blockId].data) {
                const commentIndex = state.comments[blockId].data!.findIndex(c => c.id === commentId);
                if (commentIndex !== -1) {
                  state.comments[blockId].data![commentIndex] = result.data!;
                }
              }
            });
          });
          
          return result.data;
        } else {
          throw new Error(result.error?.message || '댓글 수정에 실패했습니다');
        }
      } catch (error) {
        console.error('댓글 수정 오류:', error);
        throw error;
      }
    },
    
    // 댓글 삭제
    deleteComment: async (commentId: string) => {
      try {
        const result = await contentComments.delete(commentId);
        
        if (result.error) {
          throw new Error(result.error.message || '댓글 삭제에 실패했습니다');
        }
        
        set((state) => {
          // 모든 블록의 댓글에서 제거
          Object.keys(state.comments).forEach(blockId => {
            if (state.comments[blockId].data) {
              state.comments[blockId].data = state.comments[blockId].data!.filter(c => c.id !== commentId);
            }
          });
        });
      } catch (error) {
        console.error('댓글 삭제 오류:', error);
        throw error;
      }
    },
    
    // 댓글 해결/미해결 토글
    toggleCommentResolve: async (commentId: string, userId: string) => {
      try {
        const result = await contentComments.toggleResolve(commentId, userId);
        
        if (result.data) {
          set((state) => {
            // 모든 블록의 댓글에서 업데이트
            Object.keys(state.comments).forEach(blockId => {
              if (state.comments[blockId].data) {
                const commentIndex = state.comments[blockId].data!.findIndex(c => c.id === commentId);
                if (commentIndex !== -1) {
                  state.comments[blockId].data![commentIndex] = result.data!;
                }
              }
            });
          });
        } else {
          throw new Error(result.error?.message || '댓글 해결 상태 변경에 실패했습니다');
        }
      } catch (error) {
        console.error('댓글 해결 상태 변경 오류:', error);
        throw error;
      }
    },
    
    // 편집 시작
    startEditing: (blockId: string, content?: any) => {
      set((state) => {
        state.editing.blockId = blockId;
        state.editing.isEditing = true;
        state.editing.content = content;
      });
    },
    
    // 편집 중지
    stopEditing: () => {
      set((state) => {
        state.editing = createInitialEditingState();
      });
    },
    
    // 편집 내용 업데이트
    updateEditingContent: (content: any) => {
      set((state) => {
        state.editing.content = content;
      });
    },
    
    // 블록 트리 구성
    buildBlockTree: (workspaceId: string) => {
      const state = get();
      const blocks = state.blocks[workspaceId]?.data || [];
      
      // 부모-자식 관계 맵 생성
      const childrenMap = new Map<string | null, ContentBlock[]>();
      
      blocks.forEach(block => {
        const parentId = block.parent_id || null;
        if (!childrenMap.has(parentId)) {
          childrenMap.set(parentId, []);
        }
        childrenMap.get(parentId)!.push(block);
      });
      
      // 재귀적으로 트리 생성
      const buildTree = (parentId: string | null): BlockTree[] => {
        const children = childrenMap.get(parentId) || [];
        return children
          .sort((a, b) => a.order_index - b.order_index)
          .map(block => ({
            ...block,
            children: buildTree(block.id)
          }));
      };
      
      set((state) => {
        state.blockTrees[workspaceId] = buildTree(null);
      });
    },
    
    // 자식 블록들 가져오기
    getBlockChildren: (parentId: string | null, workspaceId: string) => {
      const state = get();
      const blocks = state.blocks[workspaceId]?.data || [];
      return blocks
        .filter(block => block.parent_id === parentId)
        .sort((a, b) => a.order_index - b.order_index);
    },
    
    // 워크스페이스 실시간 구독 (플레이스홀더)
    subscribeToWorkspace: (workspaceId: string) => {
      // TODO: Supabase Realtime 구독 구현
    },
    
    // 워크스페이스 구독 해제 (플레이스홀더)
    unsubscribeFromWorkspace: (workspaceId: string) => {
      // TODO: Supabase Realtime 구독 해제 구현
    },
    
    // 현재 워크스페이스 설정
    setCurrentWorkspace: (workspaceId: string | null) => {
      set((state) => {
        state.currentWorkspaceId = workspaceId;
      });
    },
    
    // 블록 추가 (실시간 업데이트용)
    addBlockToStore: (workspaceId: string, block: ContentBlock) => {
      set((state) => {
        if (!state.blocks[workspaceId]) {
          state.blocks[workspaceId] = createInitialPaginatedState<ContentBlock>();
        }
        
        const exists = state.blocks[workspaceId].data.some(b => b.id === block.id);
        if (!exists) {
          state.blocks[workspaceId].data.push(block);
          state.blocks[workspaceId].count += 1;
        }
      });
      
      get().buildBlockTree(workspaceId);
    },
    
    // 블록 업데이트 (실시간 업데이트용)
    updateBlockInStore: (block: ContentBlock) => {
      set((state) => {
        Object.keys(state.blocks).forEach(workspaceId => {
          const blockIndex = state.blocks[workspaceId].data.findIndex(b => b.id === block.id);
          if (blockIndex !== -1) {
            state.blocks[workspaceId].data[blockIndex] = block;
          }
        });
        
        if (state.current.data?.id === block.id) {
          state.current.data = block;
        }
      });
      
      get().buildBlockTree(block.workspace_id);
    },
    
    // 블록 제거 (실시간 업데이트용)
    removeBlockFromStore: (blockId: string) => {
      let workspaceId: string | null = null;
      
      set((state) => {
        Object.keys(state.blocks).forEach(wId => {
          const blockIndex = state.blocks[wId].data.findIndex(b => b.id === blockId);
          if (blockIndex !== -1) {
            workspaceId = wId;
            state.blocks[wId].data.splice(blockIndex, 1);
            state.blocks[wId].count = Math.max(0, state.blocks[wId].count - 1);
          }
        });
        
        if (state.current.data?.id === blockId) {
          state.current.data = null;
        }
        
        delete state.comments[blockId];
      });
      
      if (workspaceId) {
        get().buildBlockTree(workspaceId);
      }
    },
    
    // 에러 클리어
    clearError: (key) => {
      if (key === 'blocks') {
        set((state) => {
          Object.keys(state.blocks).forEach(workspaceId => {
            state.blocks[workspaceId].error = null;
          });
        });
      } else {
        set((state) => {
          state[key].error = null;
        });
      }
    },
    
    // 전체 리셋
    reset: () => {
      set((state) => {
        state.blocks = {};
        state.blockTrees = {};
        state.current = createInitialApiState<ContentBlock>();
        state.comments = {};
        state.editing = createInitialEditingState();
        state.search = createInitialPaginatedState<ContentBlock>();
        state.saving = {};
        state.currentWorkspaceId = null;
      });
    },
    
    // 워크스페이스별 리셋
    resetWorkspace: (workspaceId: string) => {
      set((state) => {
        delete state.blocks[workspaceId];
        delete state.blockTrees[workspaceId];
        if (state.currentWorkspaceId === workspaceId) {
          state.currentWorkspaceId = null;
        }
      });
    },
  }))
);

// 선택자 함수들
export const selectWorkspaceBlocks = (workspaceId: string) => (state: ContentBlocksState) => 
  state.blocks[workspaceId] || createInitialPaginatedState<ContentBlock>();
  
export const selectBlockTree = (workspaceId: string) => (state: ContentBlocksState) => 
  state.blockTrees[workspaceId] || [];
  
export const selectCurrentBlock = (state: ContentBlocksState) => state.current;
export const selectBlockComments = (blockId: string) => (state: ContentBlocksState) => 
  state.comments[blockId] || createInitialApiState<ContentComment[]>();
export const selectEditingState = (state: ContentBlocksState) => state.editing;
export const selectBlockSaving = (blockId: string) => (state: ContentBlocksState) => 
  state.saving[blockId] || false;