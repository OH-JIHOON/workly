import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { workspaceMembers } from '@/lib/api/workspace-members.api';
import type { InviteMemberDto } from '@/lib/api/workspace-members.api';

interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

/**
 * GET /api/workspaces/[id]/members - 워크스페이스 멤버 목록 조회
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

    // 멤버 목록 조회
    const { data: members, error } = await workspaceMembers.list(workspaceId, supabase);

    if (error) {
      console.error('멤버 목록 조회 오류:', error);
      return NextResponse.json(
        { error: 'Failed to fetch members' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      data: members
    });

  } catch (error) {
    console.error('멤버 목록 API 오류:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/workspaces/[id]/members - 새 멤버 초대
 */
export async function POST(request: NextRequest, { params }: RouteParams) {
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

    // 멤버 초대 권한 확인 (admin 이상 필요)
    const { hasPermission } = await workspaceMembers.checkPermission(
      workspaceId,
      user.id,
      'admin',
      supabase
    );

    if (!hasPermission) {
      return NextResponse.json(
        { error: 'Access denied. Admin permission required to invite members.' },
        { status: 403 }
      );
    }

    // 요청 본문 파싱
    const body = await request.json();
    const inviteData: InviteMemberDto = body;

    // 필수 필드 검증
    if (!inviteData.email || inviteData.email.trim() === '') {
      return NextResponse.json(
        { error: 'Email is required' },
        { status: 400 }
      );
    }

    // 이메일 형식 검증
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(inviteData.email)) {
      return NextResponse.json(
        { error: 'Invalid email format' },
        { status: 400 }
      );
    }

    // 멤버 초대
    const { data: newMember, error } = await workspaceMembers.inviteByEmail(
      workspaceId,
      inviteData,
      user.id,
      supabase
    );

    if (error) {
      console.error('멤버 초대 오류:', error);
      return NextResponse.json(
        { error: (error as { message?: string })?.message || 'Failed to invite member' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      data: newMember,
      message: 'Member invited successfully'
    }, { status: 201 });

  } catch (error) {
    console.error('멤버 초대 API 오류:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}