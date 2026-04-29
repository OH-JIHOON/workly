'use client'

export const dynamic = 'force-dynamic'

import { useState, useEffect, Suspense } from 'react'
import { PlusIcon } from '@heroicons/react/24/outline'
import ContentHeader from '@/components/layout/ContentHeader'
import MainContainer from '@/components/layout/MainContainer'
import { WorkspaceList } from '@/components/workspaces'
import { useAuth } from '@/lib/stores/auth.store'
import { workspaces as workspacesApi } from '@/lib/api/workspaces.api'
import type { Workspace, WorkspaceStatus } from '@/types/workspace.types'
import { WorkspacePriority, WorkspaceVisibility } from '@/types/workspace.types'

function WorkspacesPageContent() {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [updateLoading, setUpdateLoading] = useState(false)
  const { user, isAuthenticated, init } = useAuth()

  // Auth 초기화 확실하게 하기
  useEffect(() => {
    init()
  }, [init])

  // 페이지 제목 설정 - 접근성을 위한 동적 제목 업데이트
  useEffect(() => {
    document.title = 'Workspaces - 워클리'
  }, [])

  // 로그인 상태 확인 및 데이터 로딩
  useEffect(() => {
    if (isAuthenticated) {
      // TODO: 실제 워크스페이스 데이터 로딩
      loadWorkspaces()
    } else {
      setIsLoading(false)
    }
  }, [isAuthenticated])

  // 워크스페이스 데이터 로딩 함수
  const loadWorkspaces = async () => {
    try {
      setIsLoading(true)
      setError(null)
      
      if (!user?.id) {
        setWorkspaces([])
        setIsLoading(false)
        return
      }
      
      // 실제 API 호출
      const result = await workspacesApi.list(user.id, {
        includeArchived: false,
        sortBy: 'updated_at',
        sortOrder: 'DESC'
      })
      
      setWorkspaces((result.data as any) || [])
      
      setIsLoading(false)
    } catch (err) {
      setError('워크스페이스를 불러오는 중 오류가 발생했습니다.')
      setIsLoading(false)
      console.error('워크스페이스 로딩 예외:', err)
    }
  }

  // 워크스페이스 상태 변경
  const handleStatusChange = async (id: string, status: WorkspaceStatus) => {
    try {
      setUpdateLoading(true)
      
      // 실제 API 호출
      const result = await workspacesApi.updateStatus(id, status)
      
      if (result.error) {
        setError('워크스페이스 상태 변경 중 오류가 발생했습니다.')
        console.error('상태 변경 오류:', result.error)
      } else if (result.data) {
        // 상태가 변경된 워크스페이스 업데이트
        setWorkspaces(prev => 
          prev.map(workspace => 
            workspace.id === id ? (result.data as any) : workspace
          )
        )
      }
      
      setUpdateLoading(false)
    } catch (err) {
      setError('워크스페이스 상태 변경 중 오류가 발생했습니다.')
      setUpdateLoading(false)
      console.error('상태 변경 예외:', err)
    }
  }

  // 워크스페이스 삭제
  const handleDelete = async (id: string) => {
    if (!confirm('워크스페이스를 삭제하시겠습니까?')) {
      return
    }

    try {
      setUpdateLoading(true)
      
      // 실제 API 호출
      const result = await workspacesApi.delete(id)
      
      if (result.error) {
        setError(result.error || '워크스페이스 삭제 중 오류가 발생했습니다.')
        console.error('삭제 오류:', result.error)
      } else {
        // 성공적으로 삭제된 경우 목록에서 제거
        setWorkspaces(prev => prev.filter(workspace => workspace.id !== id))
      }
      
      setUpdateLoading(false)
    } catch (err) {
      setError('워크스페이스 삭제 중 오류가 발생했습니다.')
      setUpdateLoading(false)
      console.error('삭제 예외:', err)
    }
  }

  // 새 워크스페이스 생성
  const handleCreateWorkspace = async () => {
    if (!isAuthenticated || !user?.id) {
      alert('로그인이 필요합니다.')
      return
    }
    
    const title = prompt('워크스페이스 이름을 입력하세요:')
    if (!title) return
    
    const description = prompt('워크스페이스 설명을 입력하세요 (선택사항):') || ''
    
    try {
      setUpdateLoading(true)
      
      // 실제 API 호출
      const result = await workspacesApi.create({
        title,
        description,
        priority: WorkspacePriority.MEDIUM,
        visibility: WorkspaceVisibility.PRIVATE
      }, user.id)
      
      if (result.error) {
        setError('워크스페이스 생성 중 오류가 발생했습니다.')
        console.error('생성 오류:', result.error)
      } else if (result.data) {
        // 성공적으로 생성된 경우 목록에 추가
        setWorkspaces(prev => [(result.data as any), ...prev])
      }
      
      setUpdateLoading(false)
    } catch (err) {
      setError('워크스페이스 생성 중 오류가 발생했습니다.')
      setUpdateLoading(false)
      console.error('생성 예외:', err)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <ContentHeader title="Workspaces" />
      
      <MainContainer className="pb-20 md:pb-20">
        <WorkspaceList
          workspaces={workspaces}
          loading={isLoading}
          error={error || undefined}
          onStatusChange={handleStatusChange}
          onDelete={handleDelete}
          updateLoading={updateLoading}
        />
      </MainContainer>
      
      {/* 플로팅 버튼들 */}
      {isAuthenticated && (
        <div className="fixed right-4 bottom-20 sm:bottom-4 z-50 flex flex-col gap-3">
          {/* 에디터 페이지 바로가기 */}
          <button
            onClick={() => window.open('/editor', '_blank')}
            className="w-14 h-14 bg-blue-600 text-white rounded-full hover:bg-blue-700 transition-colors flex items-center justify-center shadow-lg md:w-auto md:h-auto md:px-4 md:py-2 md:rounded-lg"
            aria-label="에디터 열기"
            title="블록 에디터"
          >
            <span className="text-xl">✏️</span>
            <span className="hidden md:inline md:ml-2">에디터</span>
          </button>
          
          {/* 워크스페이스 생성 */}
          <button
            onClick={handleCreateWorkspace}
            className="w-14 h-14 bg-gray-900 text-white rounded-full hover:bg-gray-800 transition-colors flex items-center justify-center shadow-lg md:w-auto md:h-auto md:px-4 md:py-2 md:rounded-lg"
            aria-label="새 워크스페이스 생성"
          >
            <PlusIcon className="w-6 h-6 md:w-4 md:h-4 md:mr-2" />
            <span className="hidden md:inline">워크스페이스</span>
          </button>
        </div>
      )}
    </div>
  )
}

export default function WorkspacesPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading...</div>}>
      <WorkspacesPageContent />
    </Suspense>
  )
}
