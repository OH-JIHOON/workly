import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import type { CreateContentCommentDto } from '@/types/notion-slack.types';

interface RouteParams {
  params: Promise<{
    id: string;
    blockId: string;
  }>;
}

/**
 * GET /api/workspaces/[id]/content-blocks/[blockId]/comments - 블록 댓글 목록 조회
 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  const { id: workspaceId, blockId } = await params;
  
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

    // 블록 존재 확인
    const { data: block } = await supabase
      .from('content_blocks')
      .select('id')
      .eq('id', blockId)
      .eq('workspace_id', workspaceId)
      .single();

    if (!block) {
      return NextResponse.json(
        { error: 'Content block not found' },
        { status: 404 }
      );
    }

    // URL 파라미터 추출
    const url = new URL(request.url);
    const includeResolved = url.searchParams.get('include_resolved') !== 'false';

    // 댓글 조회
    let query = supabase
      .from('content_comments')
      .select(`
        *,
        user:user_id (
          id,
          first_name,
          last_name,
          avatar_url
        ),
        resolver:resolved_by (
          id,
          first_name,
          last_name,
          avatar_url
        ),
        replies:content_comments!parent_comment_id (
          *,
          user:user_id (
            id,
            first_name,
            last_name,
            avatar_url
          )
        )
      `)
      .eq('block_id', blockId)
      .is('parent_comment_id', null) // 최상위 댓글만
      .order('created_at', { ascending: true });

    if (!includeResolved) {
      query = query.eq('is_resolved', false);
    }

    const { data: comments, error } = await query;

    if (error) {
      console.error('댓글 조회 오류:', error);
      return NextResponse.json(
        { error: 'Failed to fetch comments' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      data: comments,
      meta: {
        blockId,
        includeResolved
      }
    });

  } catch (error) {
    console.error('댓글 조회 API 오류:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/workspaces/[id]/content-blocks/[blockId]/comments - 새 댓글 생성
 */
export async function POST(request: NextRequest, { params }: RouteParams) {
  const { id: workspaceId, blockId } = await params;
  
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

    // 블록 존재 확인
    const { data: block } = await supabase
      .from('content_blocks')
      .select('id')
      .eq('id', blockId)
      .eq('workspace_id', workspaceId)
      .single();

    if (!block) {
      return NextResponse.json(
        { error: 'Content block not found' },
        { status: 404 }
      );
    }

    // 요청 본문 파싱
    const body = await request.json();
    const commentData: CreateContentCommentDto = body;

    // 필수 필드 검증
    if (!commentData.content || commentData.content.trim() === '') {
      return NextResponse.json(
        { error: 'Comment content is required' },
        { status: 400 }
      );
    }

    // 부모 댓글이 있는 경우 존재 확인
    if (commentData.parentCommentId) {
      const { data: parentComment } = await supabase
        .from('content_comments')
        .select('id, block_id')
        .eq('id', commentData.parentCommentId)
        .eq('block_id', blockId)
        .single();

      if (!parentComment) {
        return NextResponse.json(
          { error: 'Parent comment not found' },
          { status: 404 }
        );
      }
    }

    // 댓글 생성
    const { data: newComment, error } = await supabase
      .from('content_comments')
      .insert({
        block_id: blockId,
        user_id: user.id,
        parent_comment_id: commentData.parentCommentId || null,
        content: commentData.content.trim(),
        content_formatted: commentData.contentFormatted || null
      })
      .select(`
        *,
        user:user_id (
          id,
          first_name,
          last_name,
          avatar_url
        )
      `)
      .single();

    if (error) {
      console.error('댓글 생성 오류:', error);
      return NextResponse.json(
        { error: 'Failed to create comment' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      data: newComment,
      message: 'Comment created successfully'
    }, { status: 201 });

  } catch (error) {
    console.error('댓글 생성 API 오류:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}