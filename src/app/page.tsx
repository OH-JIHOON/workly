'use client'

export const dynamic = 'force-dynamic'

import { Suspense, useEffect } from 'react'
import ContentHeader from '@/components/layout/ContentHeader'
import MainContainer from '@/components/layout/MainContainer'
import { WorkList, WorkComposer } from '@/components/works'
import { useAdvancedWorks } from '@/hooks/useAdvancedWorks'
import { useAuth } from '@/lib/stores/auth.store'

function WorksPageContent() {
  // 하나의 useAdvancedWorks 인스턴스를 사용하여 상태 동기화
  const advancedWorksState = useAdvancedWorks()
  const { init } = useAuth()

  // Auth 초기화 확실하게 하기
  useEffect(() => {
    init()
  }, [init])

  return (
    <div className="min-h-screen bg-gray-50">
      <ContentHeader title="Work" />
      
      <MainContainer className="pb-20 md:pb-20">
        <WorkList worksState={advancedWorksState} />
      </MainContainer>
      
      <WorkComposer worksState={advancedWorksState} />
    </div>
  )
}

export default function WorksPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading...</div>}>
      <WorksPageContent />
    </Suspense>
  )
}