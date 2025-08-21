import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import type { UpdateContentCommentDto } from '@/types/notion-slack.types';

interface RouteParams {
  params: Promise<{
    id: string;
    blockId: string;
    commentId: string;
  }>;
}

/**
 * GET /api/workspaces/[id]/content-blocks/[blockId]/comments/[commentId] - 특정 댓글 조회
 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  const { id: workspaceId, blockId, commentId } = await params;
  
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

    // 댓글 조회
    const { data: comment, error } = await supabase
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
        block:block_id (
          id,
          workspace_id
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
      .eq('id', commentId)
      .eq('block_id', blockId)
      .single();

    if (error || !comment) {
      return NextResponse.json(
        { error: 'Comment not found' },
        { status: 404 }
      );
    }

    // 블록이 해당 워크스페이스에 속하는지 확인
    if ((comment.block as any)?.workspace_id !== workspaceId) {
      return NextResponse.json(
        { error: 'Comment not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: comment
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
 * PATCH /api/workspaces/[id]/content-blocks/[blockId]/comments/[commentId] - 댓글 업데이트
 */
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  const { id: workspaceId, blockId, commentId } = await params;
  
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

    // 댓글 소유권 확인
    const { data: existingComment } = await supabase
      .from('content_comments')
      .select(`
        user_id,
        block_id,
        block:block_id (
          workspace_id
        )
      `)
      .eq('id', commentId)
      .eq('block_id', blockId)
      .single();

    if (!existingComment) {
      return NextResponse.json(
        { error: 'Comment not found' },
        { status: 404 }
      );
    }

    // 블록이 해당 워크스페이스에 속하는지 확인
    if ((existingComment.block as any)?.workspace_id !== workspaceId) {
      return NextResponse.json(
        { error: 'Comment not found' },
        { status: 404 }
      );
    }

    // 요청 본문 파싱
    const body = await request.json();
    const updateData: UpdateContentCommentDto = body;

    // 권한 확인: 댓글 작성자만 내용 수정 가능, 워크스페이스 관리자는 해결 상태 변경 가능
    const isAuthor = existingComment.user_id === user.id;
    const isAdmin = ['owner', 'admin'].includes(membership.role);

    if (updateData.content !== undefined && !isAuthor) {
      return NextResponse.json(
        { error: 'Only comment author can edit content' },
        { status: 403 }
      );
    }

    if (updateData.isResolved !== undefined && !isAdmin && !isAuthor) {
      return NextResponse.json(
        { error: 'Insufficient permissions to resolve/unresolve comments' },
        { status: 403 }
      );
    }

    // 업데이트할 필드 구성
    const updateFields: any = {
      updated_at: new Date().toISOString()
    };

    if (updateData.content !== undefined) {
      if (updateData.content.trim() === '') {
        return NextResponse.json(
          { error: 'Comment content cannot be empty' },
          { status: 400 }
        );
      }
      updateFields.content = updateData.content.trim();
    }

    if (updateData.contentFormatted !== undefined) {
      updateFields.content_formatted = updateData.contentFormatted;
    }

    if (updateData.isResolved !== undefined) {
      updateFields.is_resolved = updateData.isResolved;
      if (updateData.isResolved) {
        updateFields.resolved_by = user.id;
        updateFields.resolved_at = new Date().toISOString();
      } else {
        updateFields.resolved_by = null;
        updateFields.resolved_at = null;
      }
    }

    // 댓글 업데이트
    const { data: updatedComment, error } = await supabase
      .from('content_comments')
      .update(updateFields)
      .eq('id', commentId)
      .eq('block_id', blockId)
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
        )
      `)
      .single();

    if (error) {
      console.error('댓글 업데이트 오류:', error);
      return NextResponse.json(
        { error: 'Failed to update comment' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      data: updatedComment,
      message: 'Comment updated successfully'
    });

  } catch (error) {
    console.error('댓글 업데이트 API 오류:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/workspaces/[id]/content-blocks/[blockId]/comments/[commentId] - 댓글 삭제
 */
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  const { id: workspaceId, blockId, commentId } = await params;
  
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

    // 댓글 소유권 확인
    const { data: existingComment } = await supabase
      .from('content_comments')
      .select(`
        user_id,
        block_id,
        block:block_id (
          workspace_id
        )
      `)
      .eq('id', commentId)
      .eq('block_id', blockId)
      .single();

    if (!existingComment) {
      return NextResponse.json(
        { error: 'Comment not found' },
        { status: 404 }
      );
    }

    // 블록이 해당 워크스페이스에 속하는지 확인
    if ((existingComment.block as any)?.workspace_id !== workspaceId) {
      return NextResponse.json(
        { error: 'Comment not found' },
        { status: 404 }
      );
    }

    // 댓글 작성자 또는 워크스페이스 관리자만 삭제 가능
    const canDelete = existingComment.user_id === user.id || 
                     ['owner', 'admin'].includes(membership.role);

    if (!canDelete) {
      return NextResponse.json(
        { error: 'Insufficient permissions to delete this comment' },
        { status: 403 }
      );
    }

    // 하위 댓글들 확인
    const { data: replies } = await supabase
      .from('content_comments')
      .select('id')
      .eq('parent_comment_id', commentId);

    if (replies && replies.length > 0) {
      const cascade = new URL(request.url).searchParams.get('cascade') === 'true';
      
      if (!cascade) {
        return NextResponse.json(
          { 
            error: 'This comment has replies. Use cascade=true to delete all replies.',
            replyCount: replies.length
          },
          { status: 400 }
        );
      }
    }

    // 댓글 삭제 (CASCADE로 하위 댓글들도 삭제됨)
    const { error } = await supabase
      .from('content_comments')
      .delete()
      .eq('id', commentId)
      .eq('block_id', blockId);

    if (error) {
      console.error('댓글 삭제 오류:', error);
      return NextResponse.json(
        { error: 'Failed to delete comment' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Comment deleted successfully'
    });

  } catch (error) {
    console.error('댓글 삭제 API 오류:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}