import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import type { CreateWorkspaceMessageDto, UpdateWorkspaceMessageDto } from '@/types/notion-slack.types';

interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

/**
 * GET /api/workspaces/[id]/messages - 워크스페이스 메시지 목록 조회
 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  const { id: workspaceId } = await params;
  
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

    // URL 파라미터에서 페이지네이션 및 필터 옵션 추출
    const url = new URL(request.url);
    const limit = parseInt(url.searchParams.get('limit') || '50');
    const offset = parseInt(url.searchParams.get('offset') || '0');
    const replyTo = url.searchParams.get('reply_to'); // 특정 메시지의 스레드만 조회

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

    // 메시지 조회 쿼리 구성
    let query = supabase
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
      .eq('workspace_id', workspaceId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    // 스레드 필터 적용
    if (replyTo) {
      query = query.eq('reply_to', replyTo);
    } else {
      // 최상위 메시지만 조회 (스레드가 아닌)
      query = query.is('reply_to', null);
    }

    const { data: messages, error } = await query;

    if (error) {
      console.error('메시지 조회 오류:', error);
      return NextResponse.json(
        { error: 'Failed to fetch messages' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      data: messages,
      meta: {
        limit,
        offset,
        workspaceId,
        replyTo
      }
    });

  } catch (error) {
    console.error('메시지 API 오류:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/workspaces/[id]/messages - 새 메시지 생성
 */
export async function POST(request: NextRequest, { params }: RouteParams) {
  const { id: workspaceId } = await params;
  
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

    // 요청 본문 파싱
    const body = await request.json();
    const messageData: CreateWorkspaceMessageDto = body;

    // 필수 필드 검증
    if (!messageData.content || messageData.content.trim() === '') {
      return NextResponse.json(
        { error: 'Message content is required' },
        { status: 400 }
      );
    }

    // 답글인 경우 원본 메시지 존재 확인
    if (messageData.replyTo) {
      const { data: parentMessage } = await supabase
        .from('workspace_messages')
        .select('id, workspace_id')
        .eq('id', messageData.replyTo)
        .eq('workspace_id', workspaceId)
        .single();

      if (!parentMessage) {
        return NextResponse.json(
          { error: 'Parent message not found' },
          { status: 404 }
        );
      }
    }

    // 메시지 생성
    const { data: newMessage, error } = await supabase
      .from('workspace_messages')
      .insert({
        workspace_id: workspaceId,
        user_id: user.id,
        content: messageData.content,
        type: messageData.type || 'text',
        reply_to: messageData.replyTo || null,
        attachments: messageData.attachments || [],
        metadata: messageData.metadata || {}
      })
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
      console.error('메시지 생성 오류:', error);
      return NextResponse.json(
        { error: 'Failed to create message' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      data: newMessage,
      message: 'Message created successfully'
    }, { status: 201 });

  } catch (error) {
    console.error('메시지 생성 API 오류:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}