import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { workspaces } from '@/lib/api/workspaces.api';
import type { UpdateWorkspaceDto, WorkspaceStatus } from '@/types/workspace.types';

interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

/**
 * GET /api/workspaces/[id] - 특정 워크스페이스 조회
 */
export async function GET(request: NextRequest, { params }: RouteParams) {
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

    const { id: workspaceId } = await params;

    // 워크스페이스 조회
    const { data: workspace, error } = await workspaces.get(workspaceId, supabase);

    if (error) {
      console.error('워크스페이스 조회 오류:', error);
      return NextResponse.json(
        { error: 'Failed to fetch workspace' },
        { status: 500 }
      );
    }

    if (!workspace) {
      return NextResponse.json(
        { error: 'Workspace not found' },
        { status: 404 }
      );
    }

    // 소유자 권한 확인 (기본적으로는 소유자만 조회 가능, 추후 멤버 권한 추가)
    if (workspace.ownerId !== user.id) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }

    return NextResponse.json({
      success: true,
      data: workspace
    });

  } catch (error) {
    console.error('워크스페이스 조회 API 오류:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/workspaces/[id] - 워크스페이스 업데이트
 */
export async function PATCH(request: NextRequest, { params }: RouteParams) {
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

    const { id: workspaceId } = await params;

    // 기존 워크스페이스 확인 및 권한 검증
    const { data: existingWorkspace, error: fetchError } = await workspaces.get(workspaceId, supabase);
    
    if (fetchError || !existingWorkspace) {
      return NextResponse.json(
        { error: 'Workspace not found' },
        { status: 404 }
      );
    }

    if (existingWorkspace.ownerId !== user.id) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }

    // 요청 본문 파싱
    const body = await request.json();
    const updateData: UpdateWorkspaceDto = body;

    // 워크스페이스 업데이트
    const { data: updatedWorkspace, error } = await workspaces.update(
      workspaceId,
      updateData,
      supabase
    );

    if (error) {
      console.error('워크스페이스 업데이트 오류:', error);
      return NextResponse.json(
        { error: 'Failed to update workspace' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      data: updatedWorkspace
    });

  } catch (error) {
    console.error('워크스페이스 업데이트 API 오류:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/workspaces/[id] - 워크스페이스 삭제
 */
export async function DELETE(request: NextRequest, { params }: RouteParams) {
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

    const { id: workspaceId } = await params;

    // 기존 워크스페이스 확인 및 권한 검증
    const { data: existingWorkspace, error: fetchError } = await workspaces.get(workspaceId, supabase);
    
    if (fetchError || !existingWorkspace) {
      return NextResponse.json(
        { error: 'Workspace not found' },
        { status: 404 }
      );
    }

    if (existingWorkspace.ownerId !== user.id) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }

    // 워크스페이스 삭제
    const { error } = await workspaces.delete(workspaceId, supabase);

    if (error) {
      console.error('워크스페이스 삭제 오류:', error);
      return NextResponse.json(
        { error: error.message || 'Failed to delete workspace' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Workspace deleted successfully'
    });

  } catch (error) {
    console.error('워크스페이스 삭제 API 오류:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/workspaces/[id] - 워크스페이스 상태 업데이트 (빠른 업데이트)
 */
export async function PUT(request: NextRequest, { params }: RouteParams) {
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

    const { id: workspaceId } = await params;

    // 기존 워크스페이스 확인 및 권한 검증
    const { data: existingWorkspace, error: fetchError } = await workspaces.get(workspaceId, supabase);
    
    if (fetchError || !existingWorkspace) {
      return NextResponse.json(
        { error: 'Workspace not found' },
        { status: 404 }
      );
    }

    if (existingWorkspace.ownerId !== user.id) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }

    // 요청 본문 파싱
    const body = await request.json();
    const { status } = body;

    if (!status) {
      return NextResponse.json(
        { error: 'Status is required' },
        { status: 400 }
      );
    }

    // 워크스페이스 상태 업데이트
    const { data: updatedWorkspace, error } = await workspaces.updateStatus(
      workspaceId,
      status as WorkspaceStatus,
      supabase
    );

    if (error) {
      console.error('워크스페이스 상태 업데이트 오류:', error);
      return NextResponse.json(
        { error: 'Failed to update workspace status' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      data: updatedWorkspace
    });

  } catch (error) {
    console.error('워크스페이스 상태 업데이트 API 오류:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}