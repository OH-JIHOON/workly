import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import type { MessageReactionDto } from '@/types/notion-slack.types';

interface RouteParams {
  params: Promise<{
    id: string;
    messageId: string;
  }>;
}

/**
 * GET /api/workspaces/[id]/messages/[messageId]/reactions - 메시지 반응 목록 조회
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

    // 메시지 존재 확인
    const { data: message } = await supabase
      .from('workspace_messages')
      .select('id')
      .eq('id', messageId)
      .eq('workspace_id', workspaceId)
      .single();

    if (!message) {
      return NextResponse.json(
        { error: 'Message not found' },
        { status: 404 }
      );
    }

    // 반응 조회
    const { data: reactions, error } = await supabase
      .from('message_reactions')
      .select(`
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
      `)
      .eq('message_id', messageId)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('반응 조회 오류:', error);
      return NextResponse.json(
        { error: 'Failed to fetch reactions' },
        { status: 500 }
      );
    }

    // 반응을 이모지별로 그룹화하여 요약 정보 생성
    const reactionSummary: Record<string, any> = {};
    reactions.forEach(reaction => {
      if (!reactionSummary[reaction.emoji]) {
        reactionSummary[reaction.emoji] = {
          count: 0,
          users: [],
          hasCurrentUser: false
        };
      }
      reactionSummary[reaction.emoji].count++;
      reactionSummary[reaction.emoji].users.push({
        id: reaction.user_id,
        name: `${(reaction.user as any).first_name} ${(reaction.user as any).last_name}`,
        avatar: (reaction.user as any).avatar_url
      });
      
      if (reaction.user_id === user.id) {
        reactionSummary[reaction.emoji].hasCurrentUser = true;
      }
    });

    return NextResponse.json({
      success: true,
      data: {
        reactions,
        summary: reactionSummary
      }
    });

  } catch (error) {
    console.error('반응 조회 API 오류:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/workspaces/[id]/messages/[messageId]/reactions - 메시지 반응 추가/제거
 */
export async function POST(request: NextRequest, { params }: RouteParams) {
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

    // 메시지 존재 확인
    const { data: message } = await supabase
      .from('workspace_messages')
      .select('id')
      .eq('id', messageId)
      .eq('workspace_id', workspaceId)
      .single();

    if (!message) {
      return NextResponse.json(
        { error: 'Message not found' },
        { status: 404 }
      );
    }

    // 요청 본문 파싱
    const body = await request.json();
    const { emoji } = body;

    if (!emoji || emoji.trim() === '') {
      return NextResponse.json(
        { error: 'Emoji is required' },
        { status: 400 }
      );
    }

    // 기존 반응 확인 (같은 사용자가 같은 이모지로 이미 반응했는지)
    const { data: existingReaction } = await supabase
      .from('message_reactions')
      .select('id')
      .eq('message_id', messageId)
      .eq('user_id', user.id)
      .eq('emoji', emoji)
      .single();

    if (existingReaction) {
      // 기존 반응이 있으면 제거 (토글 기능)
      const { error: deleteError } = await supabase
        .from('message_reactions')
        .delete()
        .eq('id', existingReaction.id);

      if (deleteError) {
        console.error('반응 삭제 오류:', deleteError);
        return NextResponse.json(
          { error: 'Failed to remove reaction' },
          { status: 500 }
        );
      }

      return NextResponse.json({
        success: true,
        action: 'removed',
        message: 'Reaction removed successfully'
      });
    } else {
      // 새 반응 추가
      const { data: newReaction, error } = await supabase
        .from('message_reactions')
        .insert({
          message_id: messageId,
          user_id: user.id,
          emoji: emoji.trim()
        })
        .select(`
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
        `)
        .single();

      if (error) {
        console.error('반응 추가 오류:', error);
        return NextResponse.json(
          { error: 'Failed to add reaction' },
          { status: 500 }
        );
      }

      return NextResponse.json({
        success: true,
        action: 'added',
        data: newReaction,
        message: 'Reaction added successfully'
      }, { status: 201 });
    }

  } catch (error) {
    console.error('반응 API 오류:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}