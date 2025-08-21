import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import type { UpdateContentBlockDto } from '@/types/notion-slack.types';

interface RouteParams {
  params: Promise<{
    id: string;
    blockId: string;
  }>;
}

/**
 * GET /api/workspaces/[id]/content-blocks/[blockId] - 특정 콘텐츠 블록 조회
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

    // 콘텐츠 블록 조회
    const { data: block, error } = await supabase
      .from('content_blocks')
      .select(`
        *,
        creator:created_by (
          id,
          first_name,
          last_name,
          avatar_url
        ),
        last_editor:last_edited_by (
          id,
          first_name,
          last_name,
          avatar_url
        ),
        parent:parent_id (
          id,
          type,
          content
        ),
        children:content_blocks!parent_id (
          id,
          type,
          order_index,
          content,
          created_at,
          updated_at
        ),
        comments:content_comments (
          id,
          content,
          content_formatted,
          is_resolved,
          resolved_at,
          created_at,
          updated_at,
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
        )
      `)
      .eq('id', blockId)
      .eq('workspace_id', workspaceId)
      .single();

    if (error || !block) {
      return NextResponse.json(
        { error: 'Content block not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: block
    });

  } catch (error) {
    console.error('콘텐츠 블록 조회 API 오류:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/workspaces/[id]/content-blocks/[blockId] - 콘텐츠 블록 업데이트
 */
export async function PATCH(request: NextRequest, { params }: RouteParams) {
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
    const { data: existingBlock } = await supabase
      .from('content_blocks')
      .select('id, workspace_id')
      .eq('id', blockId)
      .eq('workspace_id', workspaceId)
      .single();

    if (!existingBlock) {
      return NextResponse.json(
        { error: 'Content block not found' },
        { status: 404 }
      );
    }

    // 요청 본문 파싱
    const body = await request.json();
    const updateData: UpdateContentBlockDto = body;

    // 업데이트할 필드 구성
    const updateFields: any = {
      last_edited_by: user.id,
      updated_at: new Date().toISOString()
    };

    if (updateData.type !== undefined) {
      updateFields.type = updateData.type;
    }

    if (updateData.orderIndex !== undefined) {
      updateFields.order_index = updateData.orderIndex;
    }

    if (updateData.content !== undefined) {
      updateFields.content = updateData.content;
    }

    if (updateData.properties !== undefined) {
      updateFields.properties = updateData.properties;
    }

    // 콘텐츠 블록 업데이트
    const { data: updatedBlock, error } = await supabase
      .from('content_blocks')
      .update(updateFields)
      .eq('id', blockId)
      .eq('workspace_id', workspaceId)
      .select(`
        *,
        creator:created_by (
          id,
          first_name,
          last_name,
          avatar_url
        ),
        last_editor:last_edited_by (
          id,
          first_name,
          last_name,
          avatar_url
        )
      `)
      .single();

    if (error) {
      console.error('콘텐츠 블록 업데이트 오류:', error);
      return NextResponse.json(
        { error: 'Failed to update content block' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      data: updatedBlock,
      message: 'Content block updated successfully'
    });

  } catch (error) {
    console.error('콘텐츠 블록 업데이트 API 오류:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/workspaces/[id]/content-blocks/[blockId] - 콘텐츠 블록 삭제
 */
export async function DELETE(request: NextRequest, { params }: RouteParams) {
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

    // 블록 존재 및 권한 확인
    const { data: existingBlock } = await supabase
      .from('content_blocks')
      .select('id, workspace_id, created_by')
      .eq('id', blockId)
      .eq('workspace_id', workspaceId)
      .single();

    if (!existingBlock) {
      return NextResponse.json(
        { error: 'Content block not found' },
        { status: 404 }
      );
    }

    // 블록 작성자 또는 워크스페이스 관리자만 삭제 가능
    const canDelete = existingBlock.created_by === user.id || 
                     ['owner', 'admin'].includes(membership.role);

    if (!canDelete) {
      return NextResponse.json(
        { error: 'Insufficient permissions to delete this block' },
        { status: 403 }
      );
    }

    // 하위 블록들 확인
    const { data: childBlocks } = await supabase
      .from('content_blocks')
      .select('id')
      .eq('parent_id', blockId)
      .eq('workspace_id', workspaceId);

    // 하위 블록이 있는 경우 경고
    if (childBlocks && childBlocks.length > 0) {
      const cascade = new URL(request.url).searchParams.get('cascade') === 'true';
      
      if (!cascade) {
        return NextResponse.json(
          { 
            error: 'This block has child blocks. Use cascade=true to delete all child blocks.',
            childCount: childBlocks.length
          },
          { status: 400 }
        );
      }
    }

    // 콘텐츠 블록 삭제 (CASCADE로 관련 댓글들도 삭제됨)
    const { error } = await supabase
      .from('content_blocks')
      .delete()
      .eq('id', blockId)
      .eq('workspace_id', workspaceId);

    if (error) {
      console.error('콘텐츠 블록 삭제 오류:', error);
      return NextResponse.json(
        { error: 'Failed to delete content block' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Content block deleted successfully'
    });

  } catch (error) {
    console.error('콘텐츠 블록 삭제 API 오류:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}