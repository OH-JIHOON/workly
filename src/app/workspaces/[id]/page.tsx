'use client'

import { useState, useEffect, Suspense } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { ArrowLeftIcon, UsersIcon } from '@heroicons/react/24/outline'
import ContentHeader from '@/components/layout/ContentHeader'
import MainContainer from '@/components/layout/MainContainer'
import { useAuth } from '@/lib/stores/auth.store'
import { workspaces as workspacesApi } from '@/lib/api/workspaces.api'
import type { Workspace } from '@/types/workspace.types'
import { getWorkspaceTypeTheme, getWorkspaceTypeIcon } from '@/components/workspaces/WorkspaceTypeSelector'

function WorkspaceDetailContent() {
  const [workspace, setWorkspace] = useState<Workspace | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  
  const { id } = useParams()
  const router = useRouter()
  const { user, isAuthenticated } = useAuth()

  useEffect(() => {
    if (isAuthenticated && id && user?.id) {
      loadWorkspace()
    } else if (!isAuthenticated) {
      router.push('/workspaces')
    }
  }, [isAuthenticated, id, user?.id])

  const loadWorkspace = async () => {
    try {
      setIsLoading(true)
      setError(null)
      
      const result = await workspacesApi.get(id as string)
      
      if (result.error) {
        setError('워크스페이스를 찾을 수 없습니다.')
        console.error('워크스페이스 조회 오류:', result.error)
      } else if (result.data) {
        setWorkspace(result.data as Workspace)
        // 페이지 제목 업데이트
        document.title = `${(result.data as Workspace).title} - 워클리`
      }
      
      setIsLoading(false)
    } catch (err) {
      setError('워크스페이스를 불러오는 중 오류가 발생했습니다.')
      setIsLoading(false)
      console.error('워크스페이스 로딩 예외:', err)
    }
  }

  // 진행률 계산
  const getProgress = () => {
    if (!workspace?.workCount || workspace.workCount === 0) return 0
    const completedCount = workspace.completedWorkCount || 0
    return Math.round((completedCount / workspace.workCount) * 100)
  }

  // 마감일 정보
  const getDueDateInfo = (endDate?: string) => {
    if (!endDate) return null

    const end = new Date(endDate)
    const now = new Date()
    const diffTime = end.getTime() - now.getTime()
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24))

    if (diffDays < 0) {
      return { status: 'overdue', label: `${Math.abs(diffDays)}일 지남`, isUrgent: true }
    } else if (diffDays === 0) {
      return { status: 'today', label: '오늘', isUrgent: true }
    } else if (diffDays === 1) {
      return { status: 'tomorrow', label: '내일', isUrgent: true }
    } else if (diffDays <= 7) {
      return { status: 'week', label: `${diffDays}일 남음`, isUrgent: false }
    } else {
      return { status: 'future', label: end.toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' }), isUrgent: false }
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="animate-pulse">
          <div className="h-14 bg-white border-b border-gray-100" />
          <MainContainer className="pt-6">
            <div className="space-y-6">
              <div className="h-8 bg-gray-200 rounded w-1/3" />
              <div className="h-32 bg-white rounded-xl border border-gray-100" />
            </div>
          </MainContainer>
        </div>
      </div>
    )
  }

  if (error || !workspace) {
    return (
      <div className="min-h-screen bg-gray-50">
        <ContentHeader title="워크스페이스" />
        <MainContainer className="pt-6">
          <div className="text-center py-12">
            <p className="text-gray-600 mb-4">{error || '워크스페이스를 찾을 수 없습니다.'}</p>
            <button
              onClick={() => router.push('/workspaces')}
              className="px-4 py-2 bg-gray-900 text-white rounded-lg text-sm hover:bg-gray-800 transition-colors"
            >
              워크스페이스 목록으로 돌아가기
            </button>
          </div>
        </MainContainer>
      </div>
    )
  }

  const progress = getProgress()
  const dueDateInfo = getDueDateInfo(workspace.endDate)
  const typeTheme = getWorkspaceTypeTheme(workspace.type)

  return (
    <div className="min-h-screen bg-gray-50">
      <ContentHeader 
        title={workspace.title}
        showBackButton
        onBack={() => router.push('/workspaces')}
      />
      
      {/* 워크스페이스 간단 헤더 */}
      <div className="bg-white border-b border-gray-100 px-6 py-4">
        <div className="max-w-4xl mx-auto flex items-center gap-3">
          <div className={`
            w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0
            ${typeTheme.bgColor} ${typeTheme.color}
          `}>
            {getWorkspaceTypeIcon(workspace.type, 'w-5 h-5')}
          </div>
          
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className={`
                inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium
                ${typeTheme.bgColor} ${typeTheme.color}
              `}>
                {typeTheme.title}
              </span>
              {workspace.memberCount && (
                <span className="text-xs text-gray-500 flex items-center gap-1">
                  <UsersIcon className="w-3 h-3" />
                  {workspace.memberCount}명
                </span>
              )}
            </div>
            {workspace.description && (
              <p className="text-sm text-gray-600 truncate">
                {workspace.description}
              </p>
            )}
          </div>
        </div>
      </div>
      {/* 설명 영역 (채팅 대신 표시) */}
      <div className="p-6">
        <div className="bg-white rounded-xl border border-gray-100 p-8 text-center text-gray-500">
          <p>이 워크스페이스에 대한 세부 내용이 여기에 표시됩니다.</p>
        </div>
      </div>
    </div>
  )
}

export default function WorkspaceDetailPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-pulse text-gray-500">Loading...</div>
      </div>
    }>
      <WorkspaceDetailContent />
    </Suspense>
  )
}