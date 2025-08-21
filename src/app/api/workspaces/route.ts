import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { workspaces } from '@/lib/api/workspaces.api';
import type { CreateWorkspaceDto, WorkspaceQueryDto } from '@/types/workspace.types';

/**
 * GET /api/workspaces - 워크스페이스 목록 조회
 * Query Parameters:
 * - page: 페이지 번호
 * - limit: 페이지 당 항목 수
 * - type: 워크스페이스 타입 필터
 * - status: 상태 필터
 * - priority: 우선순위 필터
 * - visibility: 가시성 필터
 * - search: 검색어
 * - sortBy: 정렬 기준
 * - sortOrder: 정렬 순서 (ASC/DESC)
 * - includeArchived: 아카이브된 항목 포함 여부
 * - tags: 태그 필터 (쉼표로 구분)
 */
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    
    // 사용자 인증 확인
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // 쿼리 파라미터 파싱
    const { searchParams } = new URL(request.url);
    const filters: WorkspaceQueryDto = {
      page: searchParams.get('page') ? parseInt(searchParams.get('page')!) : undefined,
      limit: searchParams.get('limit') ? parseInt(searchParams.get('limit')!) : undefined,
      type: searchParams.get('type') as any,
      status: searchParams.get('status') as any,
      priority: searchParams.get('priority') as any,
      visibility: searchParams.get('visibility') as any,
      search: searchParams.get('search') || undefined,
      sortBy: searchParams.get('sortBy') || undefined,
      sortOrder: (searchParams.get('sortOrder') as 'ASC' | 'DESC') || undefined,
      includeArchived: searchParams.get('includeArchived') === 'true',
      tags: searchParams.get('tags')?.split(',').filter(Boolean) || undefined,
    };

    // 빈 값 제거
    Object.keys(filters).forEach(key => {
      if (filters[key as keyof WorkspaceQueryDto] === undefined) {
        delete filters[key as keyof WorkspaceQueryDto];
      }
    });

    // 워크스페이스 목록 조회
    const { data: workspaceList, error } = await workspaces.list(user.id, filters, supabase);
    
    if (error) {
      console.error('워크스페이스 조회 오류:', error);
      return NextResponse.json(
        { error: 'Failed to fetch workspaces' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      data: workspaceList,
      meta: {
        total: workspaceList.length,
        filters
      }
    });

  } catch (error) {
    console.error('워크스페이스 API 오류:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/workspaces - 새 워크스페이스 생성
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    
    // 사용자 인증 확인
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // 요청 본문 파싱
    const body = await request.json();
    const workspaceData: CreateWorkspaceDto = body;

    // 필수 필드 검증
    if (!workspaceData.title || workspaceData.title.trim() === '') {
      return NextResponse.json(
        { error: 'Title is required' },
        { status: 400 }
      );
    }

    // 워크스페이스 생성
    const { data: newWorkspace, error } = await workspaces.create(
      workspaceData,
      user.id,
      supabase
    );

    if (error) {
      console.error('워크스페이스 생성 오류:', error);
      return NextResponse.json(
        { error: 'Failed to create workspace' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      data: newWorkspace
    }, { status: 201 });

  } catch (error) {
    console.error('워크스페이스 생성 API 오류:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}