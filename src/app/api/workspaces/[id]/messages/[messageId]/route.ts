import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import type { UpdateWorkspaceMessageDto } from '@/types/notion-slack.types';

interface RouteParams {
  params: Promise<{
    id: string;
    messageId: string;
  }>;
}

/**
 * GET /api/workspaces/[id]/messages/[messageId] - 특정 메시지 조회
 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  const { id: workspaceId, messageId } = await params;
  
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

    // 워크스페이스 접근 권한 확인
    const { data: membership } = await supabase
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', user.id)
      .single();

    if (!membership) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }

    // 메시지 조회
    const { data: message, error } = await supabase
      .from('workspace_messages')
      .select(`
        *,
        user:user_id (
          id,
          email,
          first_name,
          last_name,
          avatar_url,
          profile
        ),
        reactions:message_reactions (
          id,
          emoji,
          user_id,
          created_at,
          user:user_id (
            id,
            first_name,
            last_name,
            avatar_url
          )
        ),
        replies:workspace_messages!reply_to (
          id,
          content,
          type,
          created_at,
          user:user_id (
            id,
            first_name,
            last_name,
            avatar_url
          )
        )
      `)
      .eq('id', messageId)
      .eq('workspace_id', workspaceId)
      .single();

    if (error || !message) {
      return NextResponse.json(
        { error: 'Message not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: message
    });

  } catch (error) {
    console.error('메시지 조회 API 오류:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/workspaces/[id]/messages/[messageId] - 메시지 업데이트
 */
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  const { id: workspaceId, messageId } = await params;
  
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

    // 워크스페이스 접근 권한 확인
    const { data: membership } = await supabase
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', user.id)
      .single();

    if (!membership) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }

    // 메시지 소유권 확인
    const { data: existingMessage } = await supabase
      .from('workspace_messages')
      .select('user_id, workspace_id')
      .eq('id', messageId)
      .eq('workspace_id', workspaceId)
      .single();

    if (!existingMessage) {
      return NextResponse.json(
        { error: 'Message not found' },
        { status: 404 }
      );
    }

    // 메시지 소유자만 수정 가능
    if (existingMessage.user_id !== user.id) {
      return NextResponse.json(
        { error: 'Only message author can edit this message' },
        { status: 403 }
      );
    }

    // 요청 본문 파싱
    const body = await request.json();
    const updateData: UpdateWorkspaceMessageDto = body;

    // 업데이트할 필드 구성
    const updateFields: any = {
      updated_at: new Date().toISOString()
    };

    if (updateData.content !== undefined) {
      if (updateData.content.trim() === '') {
        return NextResponse.json(
          { error: 'Message content cannot be empty' },
          { status: 400 }
        );
      }
      updateFields.content = updateData.content;
    }

    if (updateData.metadata !== undefined) {
      updateFields.metadata = updateData.metadata;
    }

    // 메시지 업데이트
    const { data: updatedMessage, error } = await supabase
      .from('workspace_messages')
      .update(updateFields)
      .eq('id', messageId)
      .eq('workspace_id', workspaceId)
      .select(`
        *,
        user:user_id (
          id,
          email,
          first_name,
          last_name,
          avatar_url,
          profile
        )
      `)
      .single();

    if (error) {
      console.error('메시지 업데이트 오류:', error);
      return NextResponse.json(
        { error: 'Failed to update message' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      data: updatedMessage,
      message: 'Message updated successfully'
    });

  } catch (error) {
    console.error('메시지 업데이트 API 오류:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/workspaces/[id]/messages/[messageId] - 메시지 삭제
 */
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  const { id: workspaceId, messageId } = await params;
  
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

    // 워크스페이스 접근 권한 확인
    const { data: membership } = await supabase
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', user.id)
      .single();

    if (!membership) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }

    // 메시지 소유권 확인
    const { data: existingMessage } = await supabase
      .from('workspace_messages')
      .select('user_id, workspace_id')
      .eq('id', messageId)
      .eq('workspace_id', workspaceId)
      .single();

    if (!existingMessage) {
      return NextResponse.json(
        { error: 'Message not found' },
        { status: 404 }
      );
    }

    // 메시지 소유자 또는 워크스페이스 관리자만 삭제 가능
    const canDelete = existingMessage.user_id === user.id || 
                     ['owner', 'admin'].includes(membership.role);

    if (!canDelete) {
      return NextResponse.json(
        { error: 'Insufficient permissions to delete this message' },
        { status: 403 }
      );
    }

    // 메시지 삭제 (관련 반응들도 CASCADE로 자동 삭제됨)
    const { error } = await supabase
      .from('workspace_messages')
      .delete()
      .eq('id', messageId)
      .eq('workspace_id', workspaceId);

    if (error) {
      console.error('메시지 삭제 오류:', error);
      return NextResponse.json(
        { error: 'Failed to delete message' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Message deleted successfully'
    });

  } catch (error) {
    console.error('메시지 삭제 API 오류:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}