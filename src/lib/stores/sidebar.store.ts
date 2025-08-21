import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { WorkspaceType } from '@/types/workspace.types'

// 사이드바 상태 인터페이스
interface SidebarState {
  // 워크스페이스 타입별 사이드바 접힘 상태
  collapsedStates: Record<WorkspaceType, boolean>
  
  // 우측 패널 상태
  rightPanelOpen: boolean
  rightPanelContent: 'details' | 'comments' | 'files' | 'members' | null
  
  // 현재 활성 워크스페이스
  currentWorkspaceType: WorkspaceType | null
  
  // 모바일 모드
  isMobile: boolean
  
  // 액션들
  toggleSidebar: (workspaceType: WorkspaceType) => void
  setSidebarCollapsed: (workspaceType: WorkspaceType, collapsed: boolean) => void
  toggleRightPanel: () => void
  setRightPanelContent: (content: 'details' | 'comments' | 'files' | 'members' | null) => void
  setCurrentWorkspaceType: (type: WorkspaceType) => void
  setIsMobile: (mobile: boolean) => void
  
  // 유틸리티
  isSidebarCollapsed: (workspaceType: WorkspaceType) => boolean
  resetToDefaults: () => void
}

// 기본 상태값
const DEFAULT_COLLAPSED_STATES: Record<WorkspaceType, boolean> = {
  [WorkspaceType.PROJECT]: false,
  [WorkspaceType.CHAT]: false,
  [WorkspaceType.DOCUMENT]: false,
  [WorkspaceType.KNOWLEDGE_BASE]: false
}

export const useSidebar = create<SidebarState>()(
  persist(
    (set, get) => ({
      // 초기 상태
      collapsedStates: { ...DEFAULT_COLLAPSED_STATES },
      rightPanelOpen: false,
      rightPanelContent: null,
      currentWorkspaceType: null,
      isMobile: false,

      // 사이드바 토글
      toggleSidebar: (workspaceType) => {
        set((state) => ({
          collapsedStates: {
            ...state.collapsedStates,
            [workspaceType]: !state.collapsedStates[workspaceType]
          }
        }))
      },

      // 사이드바 상태 설정
      setSidebarCollapsed: (workspaceType, collapsed) => {
        set((state) => ({
          collapsedStates: {
            ...state.collapsedStates,
            [workspaceType]: collapsed
          }
        }))
      },

      // 우측 패널 토글
      toggleRightPanel: () => {
        set((state) => ({
          rightPanelOpen: !state.rightPanelOpen
        }))
      },

      // 우측 패널 콘텐츠 설정
      setRightPanelContent: (content) => {
        set({
          rightPanelContent: content,
          rightPanelOpen: content !== null
        })
      },

      // 현재 워크스페이스 타입 설정
      setCurrentWorkspaceType: (type) => {
        set({ currentWorkspaceType: type })
      },

      // 모바일 모드 설정
      setIsMobile: (mobile) => {
        set((state) => {
          // 모바일에서 데스크톱으로 전환될 때 사이드바 상태 복원
          if (!mobile && state.isMobile && state.currentWorkspaceType) {
            return {
              isMobile: mobile,
              collapsedStates: {
                ...state.collapsedStates,
                // 모바일에서 접혔던 상태를 기본값으로 복원
                [state.currentWorkspaceType]: DEFAULT_COLLAPSED_STATES[state.currentWorkspaceType]
              }
            }
          }
          return { isMobile: mobile }
        })
      },

      // 사이드바 접힘 상태 확인
      isSidebarCollapsed: (workspaceType) => {
        const state = get()
        return state.collapsedStates[workspaceType] ?? DEFAULT_COLLAPSED_STATES[workspaceType]
      },

      // 기본값으로 리셋
      resetToDefaults: () => {
        set({
          collapsedStates: { ...DEFAULT_COLLAPSED_STATES },
          rightPanelOpen: false,
          rightPanelContent: null
        })
      }
    }),
    {
      name: 'workly-sidebar-storage',
      // 민감하지 않은 UI 상태만 저장
      partialize: (state) => ({
        collapsedStates: state.collapsedStates,
        rightPanelOpen: state.rightPanelOpen,
        rightPanelContent: state.rightPanelContent
      })
    }
  )
)

// 선택자 함수들 (성능 최적화용)
export const selectSidebarCollapsed = (workspaceType: WorkspaceType) => (state: SidebarState) =>
  state.collapsedStates[workspaceType] ?? DEFAULT_COLLAPSED_STATES[workspaceType]

export const selectRightPanelState = (state: SidebarState) => ({
  isOpen: state.rightPanelOpen,
  content: state.rightPanelContent
})

export const selectCurrentWorkspace = (state: SidebarState) => state.currentWorkspaceType