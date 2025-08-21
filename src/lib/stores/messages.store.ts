import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { 
  messages, 
  messageReactions, 
  type WorkspaceMessage,
  type CreateMessageDto,
  type UpdateMessageDto,
  type MessageQueryDto
} from '../api/messages.api';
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

// 실시간 상태
interface RealtimeState {
  connected: boolean;
  typing: Record<string, { userId: string; userName: string; timestamp: number }>;
  subscriptions: Record<string, any>; // 워크스페이스별 구독
}

interface MessagesState {
  // 메시지 목록 (워크스페이스별로 관리)
  messages: Record<string, PaginatedApiState<WorkspaceMessage>>;
  
  // 현재 메시지
  current: ApiState<WorkspaceMessage>;
  
  // 검색 결과
  search: PaginatedApiState<WorkspaceMessage>;
  
  // 메시지 전송 상태
  sending: Record<string, boolean>; // 메시지 ID별 전송 상태
  
  // 실시간 상태
  realtime: RealtimeState;
  
  // 현재 워크스페이스 ID
  currentWorkspaceId: string | null;
  
  // 액션들
  fetchMessages: (workspaceId: string, filters?: MessageQueryDto, reset?: boolean) => Promise<void>;
  fetchMessage: (messageId: string) => Promise<void>;
  sendMessage: (workspaceId: string, userId: string, messageData: CreateMessageDto) => Promise<WorkspaceMessage | null>;
  updateMessage: (messageId: string, updates: UpdateMessageDto) => Promise<WorkspaceMessage | null>;
  deleteMessage: (messageId: string) => Promise<void>;
  toggleReaction: (messageId: string, userId: string, emoji: string) => Promise<void>;
  searchMessages: (workspaceId: string, searchTerm: string, options?: { userId?: string; limit?: number; offset?: number }) => Promise<void>;
  
  // 실시간 기능
  subscribeToWorkspace: (workspaceId: string) => void;
  unsubscribeFromWorkspace: (workspaceId: string) => void;
  addTypingUser: (workspaceId: string, userId: string, userName: string) => void;
  removeTypingUser: (workspaceId: string, userId: string) => void;
  
  // 유틸리티
  setCurrentWorkspace: (workspaceId: string | null) => void;
  addMessage: (workspaceId: string, message: WorkspaceMessage) => void;
  updateMessageInStore: (message: WorkspaceMessage) => void;
  removeMessageFromStore: (messageId: string) => void;
  clearError: (key: 'messages' | 'current' | 'search') => void;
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

const createInitialRealtimeState = (): RealtimeState => ({
  connected: false,
  typing: {},
  subscriptions: {},
});

export const useMessages = create<MessagesState>()(
  immer((set, get) => ({
    // 초기 상태
    messages: {},
    current: createInitialApiState<WorkspaceMessage>(),
    search: createInitialPaginatedState<WorkspaceMessage>(),
    sending: {},
    realtime: createInitialRealtimeState(),
    currentWorkspaceId: null,
    
    // 메시지 목록 조회
    fetchMessages: async (workspaceId: string, filters?: MessageQueryDto, reset = false) => {
      set((state) => {
        if (!state.messages[workspaceId]) {
          state.messages[workspaceId] = createInitialPaginatedState<WorkspaceMessage>();
        }
        if (reset) {
          state.messages[workspaceId] = createInitialPaginatedState<WorkspaceMessage>();
        }
        state.messages[workspaceId].loading = true;
        state.messages[workspaceId].error = null;
      });
      
      try {
        const currentData = get().messages[workspaceId]?.data || [];
        const queryFilters = {
          ...filters,
          page: reset ? 1 : Math.floor(currentData.length / (filters?.limit || 50)) + 1,
          limit: filters?.limit || 50,
        };
        
        const result = await messages.list(workspaceId, queryFilters);
        
        set((state) => {
          if (!state.messages[workspaceId]) {
            state.messages[workspaceId] = createInitialPaginatedState<WorkspaceMessage>();
          }
          
          state.messages[workspaceId].loading = false;
          if (reset) {
            state.messages[workspaceId].data = result.data;
          } else {
            // 중복 제거하면서 추가
            const existingIds = new Set(state.messages[workspaceId].data.map(m => m.id));
            const newMessages = result.data.filter(m => !existingIds.has(m.id));
            state.messages[workspaceId].data.push(...newMessages);
          }
          state.messages[workspaceId].count = result.count;
          state.messages[workspaceId].hasMore = result.hasMore;
        });
      } catch (error) {
        set((state) => {
          if (!state.messages[workspaceId]) {
            state.messages[workspaceId] = createInitialPaginatedState<WorkspaceMessage>();
          }
          state.messages[workspaceId].loading = false;
          state.messages[workspaceId].error = error instanceof Error ? error.message : '메시지 조회에 실패했습니다';
        });
      }
    },
    
    // 단일 메시지 조회
    fetchMessage: async (messageId: string) => {
      set((state) => {
        state.current.loading = true;
        state.current.error = null;
      });
      
      try {
        const result = await messages.get(messageId);
        
        if (result.data) {
          set((state) => {
            state.current.loading = false;
            state.current.data = result.data;
          });
        } else {
          throw new Error(result.error?.message || '메시지를 찾을 수 없습니다');
        }
      } catch (error) {
        set((state) => {
          state.current.loading = false;
          state.current.error = error instanceof Error ? error.message : '메시지 조회에 실패했습니다';
        });
      }
    },
    
    // 메시지 전송
    sendMessage: async (workspaceId: string, userId: string, messageData: CreateMessageDto) => {
      const tempId = Date.now().toString();
      
      set((state) => {
        state.sending[tempId] = true;
      });
      
      try {
        const result = await messages.create(workspaceId, userId, messageData);
        
        if (result.data) {
          set((state) => {
            delete state.sending[tempId];
            
            // 메시지 목록에 추가
            if (state.messages[workspaceId]) {
              state.messages[workspaceId].data.unshift(result.data!);
              state.messages[workspaceId].count += 1;
            }
          });
          
          return result.data;
        } else {
          throw new Error(result.error?.message || '메시지 전송에 실패했습니다');
        }
      } catch (error) {
        set((state) => {
          delete state.sending[tempId];
        });
        console.error('메시지 전송 오류:', error);
        throw error;
      }
    },
    
    // 메시지 수정
    updateMessage: async (messageId: string, updates: UpdateMessageDto) => {
      try {
        const result = await messages.update(messageId, updates);
        
        if (result.data) {
          set((state) => {
            // 모든 워크스페이스의 메시지 목록에서 업데이트
            Object.keys(state.messages).forEach(workspaceId => {
              const messageIndex = state.messages[workspaceId].data.findIndex(m => m.id === messageId);
              if (messageIndex !== -1) {
                state.messages[workspaceId].data[messageIndex] = result.data!;
              }
            });
            
            // 현재 메시지도 업데이트
            if (state.current.data?.id === messageId) {
              state.current.data = result.data!;
            }
          });
          
          return result.data;
        } else {
          throw new Error(result.error?.message || '메시지 수정에 실패했습니다');
        }
      } catch (error) {
        console.error('메시지 수정 오류:', error);
        throw error;
      }
    },
    
    // 메시지 삭제
    deleteMessage: async (messageId: string) => {
      try {
        const result = await messages.delete(messageId);
        
        if (result.error) {
          throw new Error(result.error.message || '메시지 삭제에 실패했습니다');
        }
        
        set((state) => {
          // 모든 워크스페이스에서 메시지 제거
          Object.keys(state.messages).forEach(workspaceId => {
            state.messages[workspaceId].data = state.messages[workspaceId].data.filter(m => m.id !== messageId);
            state.messages[workspaceId].count = Math.max(0, state.messages[workspaceId].count - 1);
          });
          
          // 현재 메시지도 초기화
          if (state.current.data?.id === messageId) {
            state.current.data = null;
          }
        });
      } catch (error) {
        console.error('메시지 삭제 오류:', error);
        throw error;
      }
    },
    
    // 메시지 반응 토글
    toggleReaction: async (messageId: string, userId: string, emoji: string) => {
      try {
        const result = await messageReactions.toggle(messageId, userId, emoji);
        
        if (result.data) {
          // 메시지의 반응 정보를 새로 가져와서 업데이트
          const messageResult = await messages.get(messageId);
          if (messageResult.data) {
            set((state) => {
              // 모든 워크스페이스의 메시지 목록에서 업데이트
              Object.keys(state.messages).forEach(workspaceId => {
                const messageIndex = state.messages[workspaceId].data.findIndex(m => m.id === messageId);
                if (messageIndex !== -1) {
                  state.messages[workspaceId].data[messageIndex] = messageResult.data!;
                }
              });
              
              // 현재 메시지도 업데이트
              if (state.current.data?.id === messageId) {
                state.current.data = messageResult.data!;
              }
            });
          }
        } else {
          throw new Error(result.error?.message || '반응 토글에 실패했습니다');
        }
      } catch (error) {
        console.error('반응 토글 오류:', error);
        throw error;
      }
    },
    
    // 메시지 검색
    searchMessages: async (workspaceId: string, searchTerm: string, options = {}) => {
      set((state) => {
        state.search.loading = true;
        state.search.error = null;
      });
      
      try {
        const result = await messages.search(workspaceId, searchTerm, options);
        
        set((state) => {
          state.search.loading = false;
          state.search.data = result.data;
          state.search.count = result.count;
          state.search.hasMore = result.hasMore;
        });
      } catch (error) {
        set((state) => {
          state.search.loading = false;
          state.search.error = error instanceof Error ? error.message : '메시지 검색에 실패했습니다';
        });
      }
    },
    
    // 워크스페이스 실시간 구독
    subscribeToWorkspace: (workspaceId: string) => {
      const state = get();
      if (state.realtime.subscriptions[workspaceId]) {
        return; // 이미 구독 중
      }
      
      const unsubscribe = apiClient.subscribeToTable(
        'workspace_messages',
        (payload) => {
          const { eventType, new: newRecord, old: oldRecord } = payload;
          
          set((draft) => {
            switch (eventType) {
              case 'INSERT':
                if (newRecord && draft.messages[workspaceId]) {
                  // 중복 체크
                  const exists = draft.messages[workspaceId].data.some(m => m.id === newRecord.id);
                  if (!exists) {
                    draft.messages[workspaceId].data.unshift(newRecord);
                    draft.messages[workspaceId].count += 1;
                  }
                }
                break;
              case 'UPDATE':
                if (newRecord && draft.messages[workspaceId]) {
                  const index = draft.messages[workspaceId].data.findIndex(m => m.id === newRecord.id);
                  if (index !== -1) {
                    draft.messages[workspaceId].data[index] = newRecord;
                  }
                }
                break;
              case 'DELETE':
                if (oldRecord && draft.messages[workspaceId]) {
                  draft.messages[workspaceId].data = draft.messages[workspaceId].data.filter(m => m.id !== oldRecord.id);
                  draft.messages[workspaceId].count = Math.max(0, draft.messages[workspaceId].count - 1);
                }
                break;
            }
          });
        },
        { column: 'workspace_id', value: workspaceId }
      );
      
      set((state) => {
        state.realtime.subscriptions[workspaceId] = unsubscribe;
        state.realtime.connected = true;
      });
    },
    
    // 워크스페이스 구독 해제
    unsubscribeFromWorkspace: (workspaceId: string) => {
      const state = get();
      const unsubscribe = state.realtime.subscriptions[workspaceId];
      
      if (unsubscribe) {
        unsubscribe();
        set((draft) => {
          delete draft.realtime.subscriptions[workspaceId];
          // 타이핑 상태도 초기화
          Object.keys(draft.realtime.typing).forEach(key => {
            if (key.startsWith(`${workspaceId}:`)) {
              delete draft.realtime.typing[key];
            }
          });
        });
      }
    },
    
    // 타이핑 사용자 추가
    addTypingUser: (workspaceId: string, userId: string, userName: string) => {
      set((state) => {
        const key = `${workspaceId}:${userId}`;
        state.realtime.typing[key] = {
          userId,
          userName,
          timestamp: Date.now()
        };
      });
      
      // 5초 후 자동 제거
      setTimeout(() => {
        set((state) => {
          const key = `${workspaceId}:${userId}`;
          delete state.realtime.typing[key];
        });
      }, 5000);
    },
    
    // 타이핑 사용자 제거
    removeTypingUser: (workspaceId: string, userId: string) => {
      set((state) => {
        const key = `${workspaceId}:${userId}`;
        delete state.realtime.typing[key];
      });
    },
    
    // 현재 워크스페이스 설정
    setCurrentWorkspace: (workspaceId: string | null) => {
      const currentWorkspaceId = get().currentWorkspaceId;
      
      // 이전 워크스페이스 구독 해제
      if (currentWorkspaceId && currentWorkspaceId !== workspaceId) {
        get().unsubscribeFromWorkspace(currentWorkspaceId);
      }
      
      // 새로운 워크스페이스 구독
      if (workspaceId && workspaceId !== currentWorkspaceId) {
        get().subscribeToWorkspace(workspaceId);
      }
      
      set((state) => {
        state.currentWorkspaceId = workspaceId;
      });
    },
    
    // 메시지 추가 (실시간 업데이트용)
    addMessage: (workspaceId: string, message: WorkspaceMessage) => {
      set((state) => {
        if (!state.messages[workspaceId]) {
          state.messages[workspaceId] = createInitialPaginatedState<WorkspaceMessage>();
        }
        
        const exists = state.messages[workspaceId].data.some(m => m.id === message.id);
        if (!exists) {
          state.messages[workspaceId].data.unshift(message);
          state.messages[workspaceId].count += 1;
        }
      });
    },
    
    // 메시지 업데이트 (실시간 업데이트용)
    updateMessageInStore: (message: WorkspaceMessage) => {
      set((state) => {
        Object.keys(state.messages).forEach(workspaceId => {
          const messageIndex = state.messages[workspaceId].data.findIndex(m => m.id === message.id);
          if (messageIndex !== -1) {
            state.messages[workspaceId].data[messageIndex] = message;
          }
        });
        
        if (state.current.data?.id === message.id) {
          state.current.data = message;
        }
      });
    },
    
    // 메시지 제거 (실시간 업데이트용)
    removeMessageFromStore: (messageId: string) => {
      set((state) => {
        Object.keys(state.messages).forEach(workspaceId => {
          const messageIndex = state.messages[workspaceId].data.findIndex(m => m.id === messageId);
          if (messageIndex !== -1) {
            state.messages[workspaceId].data.splice(messageIndex, 1);
            state.messages[workspaceId].count = Math.max(0, state.messages[workspaceId].count - 1);
          }
        });
        
        if (state.current.data?.id === messageId) {
          state.current.data = null;
        }
      });
    },
    
    // 에러 클리어
    clearError: (key) => {
      if (key === 'messages') {
        set((state) => {
          Object.keys(state.messages).forEach(workspaceId => {
            state.messages[workspaceId].error = null;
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
      const state = get();
      
      // 모든 구독 해제
      Object.keys(state.realtime.subscriptions).forEach(workspaceId => {
        state.unsubscribeFromWorkspace(workspaceId);
      });
      
      set((state) => {
        state.messages = {};
        state.current = createInitialApiState<WorkspaceMessage>();
        state.search = createInitialPaginatedState<WorkspaceMessage>();
        state.sending = {};
        state.realtime = createInitialRealtimeState();
        state.currentWorkspaceId = null;
      });
    },
    
    // 워크스페이스별 리셋
    resetWorkspace: (workspaceId: string) => {
      get().unsubscribeFromWorkspace(workspaceId);
      
      set((state) => {
        delete state.messages[workspaceId];
        if (state.currentWorkspaceId === workspaceId) {
          state.currentWorkspaceId = null;
        }
      });
    },
  }))
);

// 선택자 함수들
export const selectWorkspaceMessages = (workspaceId: string) => (state: MessagesState) => 
  state.messages[workspaceId] || createInitialPaginatedState<WorkspaceMessage>();
  
export const selectCurrentMessage = (state: MessagesState) => state.current;
export const selectMessageSearch = (state: MessagesState) => state.search;
export const selectTypingUsers = (workspaceId: string) => (state: MessagesState) => {
  const typingEntries = Object.entries(state.realtime.typing)
    .filter(([key]) => key.startsWith(`${workspaceId}:`))
    .map(([, value]) => value);
  return typingEntries;
};
export const selectRealtimeConnected = (state: MessagesState) => state.realtime.connected;