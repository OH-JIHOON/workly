import React from 'react';
import { WorkDetailPage } from '@/components/works';

/**
 * 워크 상세 페이지 
 * Route: /works/[id]
 * - 노션 스타일 마크다운 에디터
 * - 워크 속성 편집 (제목, 상태, 우선순위, 마감일, 태그)
 * - 실시간 저장 및 변경사항 추적
 */

interface WorkDetailPageProps {
  params: Promise<{
    id: string;
  }>;
}

// 서버 컴포넌트로 메타데이터 생성
export async function generateMetadata({ params }: WorkDetailPageProps) {
  // 워크 데이터를 가져와서 메타데이터 생성
  const { id } = await params;
  try {
    const response = await fetch(`${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/works/${id}`, {
      cache: 'no-store' // 최신 데이터 보장
    });
    
    if (response.ok) {
      const { data: work } = await response.json();
      return {
        title: `${work.title} | 워클리`,
        description: work.description || `워크 "${work.title}"의 상세 정보`,
      };
    }
  } catch (error) {
    console.error('메타데이터 생성 중 오류:', error);
  }

  return {
    title: '워크 상세 | 워클리',
    description: '워클리의 워크 상세 정보',
  };
}

// 서버 컴포넌트에서 클라이언트 컴포넌트를 렌더링
export default async function WorkDetail({ params }: WorkDetailPageProps) {
  const { id } = await params;
  return <WorkDetailPage workId={id} />;
}