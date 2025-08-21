import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import type { CreateContentBlockDto, UpdateContentBlockDto } from '@/types/notion-slack.types';

interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

/**
 * GET /api/workspaces/[id]/content-blocks - 워크스페이스 콘텐츠 블록 목록 조회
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

    // URL 파라미터에서 필터 옵션 추출
    const url = new URL(request.url);
    const parentId = url.searchParams.get('parent_id');
    const type = url.searchParams.get('type');
    const limit = parseInt(url.searchParams.get('limit') || '100');
    const offset = parseInt(url.searchParams.get('offset') || '0');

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

    // 콘텐츠 블록 조회 쿼리 구성
    let query = supabase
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
        children:content_blocks!parent_id (
          id,
          type,
          order_index,
          content,
          created_at
        ),
        comments:content_comments (
          id,
          content,
          is_resolved,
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
      .order('order_index', { ascending: true })
      .range(offset, offset + limit - 1);

    // 필터 적용
    if (parentId === 'null' || parentId === '') {
      // 최상위 블록만 조회
      query = query.is('parent_id', null);
    } else if (parentId) {
      // 특정 부모 블록의 자식들만 조회
      query = query.eq('parent_id', parentId);
    }

    if (type) {
      query = query.eq('type', type);
    }

    const { data: blocks, error } = await query;

    if (error) {
      console.error('콘텐츠 블록 조회 오류:', error);
      return NextResponse.json(
        { error: 'Failed to fetch content blocks' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      data: blocks,
      meta: {
        limit,
        offset,
        workspaceId,
        parentId,
        type
      }
    });

  } catch (error) {
    console.error('콘텐츠 블록 API 오류:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/workspaces/[id]/content-blocks - 새 콘텐츠 블록 생성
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

    // 워크스페이스 접근 권한 확인 (멤버 이상)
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
    const blockData: CreateContentBlockDto = body;

    // 필수 필드 검증
    if (!blockData.type) {
      return NextResponse.json(
        { error: 'Block type is required' },
        { status: 400 }
      );
    }

    if (!blockData.content) {
      return NextResponse.json(
        { error: 'Block content is required' },
        { status: 400 }
      );
    }

    // 부모 블록이 있는 경우 존재 확인
    if (blockData.parentId) {
      const { data: parentBlock } = await supabase
        .from('content_blocks')
        .select('id, workspace_id')
        .eq('id', blockData.parentId)
        .eq('workspace_id', workspaceId)
        .single();

      if (!parentBlock) {
        return NextResponse.json(
          { error: 'Parent block not found' },
          { status: 404 }
        );
      }
    }

    // order_index가 지정되지 않은 경우 자동 설정
    let orderIndex = blockData.orderIndex;
    if (orderIndex === undefined) {
      // 같은 레벨의 마지막 블록 다음 순서로 설정
      const { data: lastBlock } = await supabase
        .from('content_blocks')
        .select('order_index')
        .eq('workspace_id', workspaceId)
        .eq('parent_id', blockData.parentId || null)
        .order('order_index', { ascending: false })
        .limit(1)
        .single();

      orderIndex = (lastBlock?.order_index || 0) + 1;
    }

    // 콘텐츠 블록 생성
    const { data: newBlock, error } = await supabase
      .from('content_blocks')
      .insert({
        workspace_id: workspaceId,
        parent_id: blockData.parentId || null,
        type: blockData.type,
        order_index: orderIndex,
        content: blockData.content,
        properties: blockData.properties || {},
        created_by: user.id,
        last_edited_by: user.id
      })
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
      console.error('콘텐츠 블록 생성 오류:', error);
      return NextResponse.json(
        { error: 'Failed to create content block' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      data: newBlock,
      message: 'Content block created successfully'
    }, { status: 201 });

  } catch (error) {
    console.error('콘텐츠 블록 생성 API 오류:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}