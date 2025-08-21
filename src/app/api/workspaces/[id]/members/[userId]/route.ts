import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { workspaceMembers } from '@/lib/api/workspace-members.api';
import type { UpdateMemberRoleDto } from '@/lib/api/workspace-members.api';

interface RouteParams {
  params: Promise<{
    id: string;
    userId: string;
  }>;
}

/**
 * GET /api/workspaces/[id]/members/[userId] - 특정 멤버 조회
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

    const { id: workspaceId, userId: targetUserId } = await params;

    // 워크스페이스 접근 권한 확인
    const { hasPermission } = await workspaceMembers.checkPermission(
      workspaceId,
      user.id,
      'member',
      supabase
    );

    if (!hasPermission) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }

    // 멤버 조회
    const { data: member, error } = await workspaceMembers.get(
      workspaceId,
      targetUserId,
      supabase
    );

    if (error) {
      console.error('멤버 조회 오류:', error);
      return NextResponse.json(
        { error: 'Failed to fetch member' },
        { status: 500 }
      );
    }

    if (!member) {
      return NextResponse.json(
        { error: 'Member not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: member
    });

  } catch (error) {
    console.error('멤버 조회 API 오류:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/workspaces/[id]/members/[userId] - 멤버 역할 업데이트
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

    const { id: workspaceId, userId: targetUserId } = await params;

    // 멤버 역할 변경 권한 확인 (admin 이상 필요)
    const { hasPermission, role: currentUserRole } = await workspaceMembers.checkPermission(
      workspaceId,
      user.id,
      'admin',
      supabase
    );

    if (!hasPermission) {
      return NextResponse.json(
        { error: 'Access denied. Admin permission required to update member roles.' },
        { status: 403 }
      );
    }

    // 자기 자신의 역할은 변경할 수 없음
    if (user.id === targetUserId) {
      return NextResponse.json(
        { error: 'Cannot update your own role' },
        { status: 400 }
      );
    }

    // 요청 본문 파싱
    const body = await request.json();
    const updateData: UpdateMemberRoleDto = body;

    // 필수 필드 검증
    if (!updateData.role) {
      return NextResponse.json(
        { error: 'Role is required' },
        { status: 400 }
      );
    }

    // 유효한 역할인지 확인
    const validRoles = ['admin', 'member', 'guest'];
    if (!validRoles.includes(updateData.role)) {
      return NextResponse.json(
        { error: 'Invalid role. Must be one of: admin, member, guest' },
        { status: 400 }
      );
    }

    // 소유자가 아닌 경우 admin을 admin으로 변경하는 것은 제한 (소유자만 가능)
    if (currentUserRole !== 'owner') {
      const { data: targetMember } = await workspaceMembers.get(
        workspaceId,
        targetUserId,
        supabase
      );

      if (targetMember?.role === 'admin' && updateData.role === 'admin') {
        return NextResponse.json(
          { error: 'Only workspace owner can modify admin roles' },
          { status: 403 }
        );
      }
    }

    // 멤버 역할 업데이트
    const { data: updatedMember, error } = await workspaceMembers.updateRole(
      workspaceId,
      targetUserId,
      updateData,
      supabase
    );

    if (error) {
      console.error('멤버 역할 업데이트 오류:', error);
      return NextResponse.json(
        { error: 'Failed to update member role' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      data: updatedMember,
      message: 'Member role updated successfully'
    });

  } catch (error) {
    console.error('멤버 역할 업데이트 API 오류:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/workspaces/[id]/members/[userId] - 멤버 제거 (강퇴)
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

    const { id: workspaceId, userId: targetUserId } = await params;

    // 멤버 제거 권한 확인 (admin 이상 필요)
    const { hasPermission, role: currentUserRole } = await workspaceMembers.checkPermission(
      workspaceId,
      user.id,
      'admin',
      supabase
    );

    if (!hasPermission) {
      return NextResponse.json(
        { error: 'Access denied. Admin permission required to remove members.' },
        { status: 403 }
      );
    }

    // 자기 자신은 제거할 수 없음 (워크스페이스 나가기는 별도 API)
    if (user.id === targetUserId) {
      return NextResponse.json(
        { error: 'Cannot remove yourself. Use leave workspace API instead.' },
        { status: 400 }
      );
    }

    // 대상 멤버 정보 확인
    const { data: targetMember } = await workspaceMembers.get(
      workspaceId,
      targetUserId,
      supabase
    );

    if (!targetMember) {
      return NextResponse.json(
        { error: 'Member not found' },
        { status: 404 }
      );
    }

    // 소유자가 아닌 경우 admin을 제거하는 것은 제한
    if (currentUserRole !== 'owner' && targetMember.role === 'admin') {
      return NextResponse.json(
        { error: 'Only workspace owner can remove admin members' },
        { status: 403 }
      );
    }

    // 멤버 제거
    const { error } = await workspaceMembers.remove(workspaceId, targetUserId, supabase);

    if (error) {
      console.error('멤버 제거 오류:', error);
      return NextResponse.json(
        { error: 'Failed to remove member' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Member removed successfully'
    });

  } catch (error) {
    console.error('멤버 제거 API 오류:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}