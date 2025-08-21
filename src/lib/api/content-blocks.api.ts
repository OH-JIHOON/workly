import { apiClient } from './client';
import type { Database, Tables, TablesInsert, TablesUpdate } from '../../types/supabase';
import type { 
  ApiResponse,
  PaginatedResponse,
  FilterOptions,
  SortOptions,
  PaginationOptions
} from '../../types/workly-api.types';

// Content Block 타입 정의
export type ContentBlock = Tables<'content_blocks'> & {
  creator?: {
    id: string;
    email: string;
    firstName?: string;
    lastName?: string;
    avatarUrl?: string;
  };
  lastEditor?: {
    id: string;
    email: string;
    firstName?: string;
    lastName?: string;
    avatarUrl?: string;
  };
  parent?: ContentBlock;
  children?: ContentBlock[];
  comments?: ContentComment[];
  commentCount?: number;
};

export type ContentComment = Tables<'content_comments'> & {
  user?: {
    id: string;
    email: string;
    firstName?: string;
    lastName?: string;
    avatarUrl?: string;
  };
  resolver?: {
    id: string;
    email: string;
    firstName?: string;
    lastName?: string;
  };
  replies?: ContentComment[];
};

export type CreateBlockDto = {
  type: 'paragraph' | 'heading1' | 'heading2' | 'heading3' | 'bulleted_list' | 'numbered_list' | 'todo' | 'toggle' | 'quote' | 'code' | 'callout' | 'divider' | 'image' | 'file' | 'table' | 'table_row';
  content?: any;
  properties?: any;
  parentId?: string;
  orderIndex?: number;
};

export type UpdateBlockDto = {
  content?: any;
  properties?: any;
  type?: 'paragraph' | 'heading1' | 'heading2' | 'heading3' | 'bulleted_list' | 'numbered_list' | 'todo' | 'toggle' | 'quote' | 'code' | 'callout' | 'divider' | 'image' | 'file' | 'table' | 'table_row';
  orderIndex?: number;
};

export type CreateCommentDto = {
  content: string;
  contentFormatted?: any;
  parentCommentId?: string;
};

export type BlockQueryDto = {
  type?: string;
  parentId?: string;
  includeChildren?: boolean;
  includeComments?: boolean;
  search?: string;
  page?: number;
  limit?: number;
  sortBy?: 'created_at' | 'updated_at' | 'order_index';
  sortOrder?: 'ASC' | 'DESC';
};

// Content Blocks API
export const contentBlocks = {
  /**
   * 워크스페이스의 콘텐츠 블록 목록 조회
   */
  list: async (
    workspaceId: string, 
    filters?: BlockQueryDto
  ): Promise<PaginatedResponse<ContentBlock>> => {
    const options: {
      filter: FilterOptions;
      sort?: SortOptions;
      pagination?: PaginationOptions;
      select: string;
    } = {
      filter: {
        workspace_id: workspaceId
      },
      select: `
        *,
        creator:profiles!created_by(id, email, first_name, last_name, avatar_url),
        last_editor:profiles!last_edited_by(id, email, first_name, last_name, avatar_url)
      `
    };

    // 필터 적용
    if (filters?.type) {
      options.filter.type = filters.type;
    }
    if (filters?.parentId) {
      options.filter.parent_id = filters.parentId;
    }
    if (filters?.search) {
      // JSON 콘텐츠 검색은 복잡하므로 나중에 전체 텍스트 검색 구현
      options.filter.content = `%${filters.search}%`;
    }

    // 정렬
    if (filters?.sortBy) {
      options.sort = {
        column: filters.sortBy,
        ascending: filters.sortOrder === 'ASC'
      };
    } else {
      options.sort = {
        column: 'order_index',
        ascending: true
      };
    }

    // 페이지네이션
    if (filters?.page && filters?.limit) {
      options.pagination = {
        limit: filters.limit,
        offset: (filters.page - 1) * filters.limit
      };
    } else {
      options.pagination = {
        limit: 100,
        offset: 0
      };
    }

    try {
      const result = await apiClient.paginatedQuery<any>('content_blocks', options);
      
      // 데이터 변환 및 추가 정보 로드
      const transformedData = await Promise.all(
        result.data.map(async (block) => {
          const transformedBlock = transformToContentBlock(block);
          
          // 자식 블록들도 포함해서 가져오기 (옵션)
          if (filters?.includeChildren) {
            const children = await contentBlocks.getChildren(transformedBlock.id);
            transformedBlock.children = children.data || [];
          }
          
          // 댓글도 포함해서 가져오기 (옵션)
          if (filters?.includeComments) {
            const comments = await contentComments.list(transformedBlock.id);
            transformedBlock.comments = comments.data || [];
            transformedBlock.commentCount = comments.data?.length || 0;
          }
          
          return transformedBlock;
        })
      );

      return {
        ...result,
        data: transformedData
      };
    } catch (error) {
      throw error;
    }
  },

  /**
   * 특정 블록 조회
   */
  get: async (blockId: string, includeChildren: boolean = false): Promise<ApiResponse<ContentBlock>> => {
    return apiClient.query(async (client) => {
      const { data, error } = await client
        .from('content_blocks')
        .select(`
          *,
          creator:profiles!created_by(id, email, first_name, last_name, avatar_url),
          last_editor:profiles!last_edited_by(id, email, first_name, last_name, avatar_url),
          parent:content_blocks!parent_id(id, type, content, order_index)
        `)
        .eq('id', blockId)
        .single();

      if (error || !data) {
        return { data: null, error };
      }

      const transformedBlock = transformToContentBlock(data);
      
      // 자식 블록들 포함
      if (includeChildren) {
        const children = await contentBlocks.getChildren(blockId);
        transformedBlock.children = children.data || [];
      }
      
      // 댓글 수 가져오기
      const commentCount = await getBlockCommentCount(blockId);
      transformedBlock.commentCount = commentCount;

      return { data: transformedBlock, error: null };
    });
  },

  /**
   * 블록의 자식 블록들 조회
   */
  getChildren: async (parentId: string): Promise<ApiResponse<ContentBlock[]>> => {
    return apiClient.query(async (client) => {
      const { data, error } = await client
        .from('content_blocks')
        .select(`
          *,
          creator:profiles!created_by(id, email, first_name, last_name, avatar_url),
          last_editor:profiles!last_edited_by(id, email, first_name, last_name, avatar_url)
        `)
        .eq('parent_id', parentId)
        .order('order_index', { ascending: true });

      if (error) {
        return { data: [], error };
      }

      const transformedBlocks = (data || []).map(transformToContentBlock);
      return { data: transformedBlocks, error: null };
    });
  },

  /**
   * 블록 생성
   */
  create: async (
    workspaceId: string, 
    userId: string,
    blockData: CreateBlockDto
  ): Promise<ApiResponse<ContentBlock>> => {
    const insertData: TablesInsert<'content_blocks'> = {
      workspace_id: workspaceId,
      created_by: userId,
      type: blockData.type,
      content: blockData.content || {},
      properties: blockData.properties || null,
      parent_id: blockData.parentId || null,
      order_index: blockData.orderIndex || await getNextOrderIndex(workspaceId, blockData.parentId),
      created_at: new Date().toISOString()
    };

    return apiClient.query(async (client) => {
      const { data, error } = await client
        .from('content_blocks')
        .insert(insertData)
        .select(`
          *,
          creator:profiles!created_by(id, email, first_name, last_name, avatar_url),
          last_editor:profiles!last_edited_by(id, email, first_name, last_name, avatar_url)
        `)
        .single();

      if (error || !data) {
        return { data: null, error };
      }

      return { data: transformToContentBlock(data), error: null };
    });
  },

  /**
   * 블록 수정
   */
  update: async (
    blockId: string, 
    userId: string,
    updates: UpdateBlockDto
  ): Promise<ApiResponse<ContentBlock>> => {
    const updateData: TablesUpdate<'content_blocks'> = {
      content: updates.content,
      properties: updates.properties,
      type: updates.type,
      order_index: updates.orderIndex,
      last_edited_by: userId,
      updated_at: new Date().toISOString()
    };

    return apiClient.query(async (client) => {
      const { data, error } = await client
        .from('content_blocks')
        .update(updateData)
        .eq('id', blockId)
        .select(`
          *,
          creator:profiles!created_by(id, email, first_name, last_name, avatar_url),
          last_editor:profiles!last_edited_by(id, email, first_name, last_name, avatar_url)
        `)
        .single();

      if (error || !data) {
        return { data: null, error };
      }

      return { data: transformToContentBlock(data), error: null };
    });
  },

  /**
   * 블록 순서 변경
   */
  reorder: async (
    blockId: string,
    newOrderIndex: number,
    newParentId?: string
  ): Promise<ApiResponse<ContentBlock>> => {
    const updateData: TablesUpdate<'content_blocks'> = {
      order_index: newOrderIndex,
      updated_at: new Date().toISOString()
    };

    if (newParentId !== undefined) {
      updateData.parent_id = newParentId;
    }

    return apiClient.query(async (client) => {
      const { data, error } = await client
        .from('content_blocks')
        .update(updateData)
        .eq('id', blockId)
        .select(`
          *,
          creator:profiles!created_by(id, email, first_name, last_name, avatar_url),
          last_editor:profiles!last_edited_by(id, email, first_name, last_name, avatar_url)
        `)
        .single();

      if (error || !data) {
        return { data: null, error };
      }

      return { data: transformToContentBlock(data), error: null };
    });
  },

  /**
   * 블록 삭제
   */
  delete: async (blockId: string): Promise<ApiResponse<void>> => {
    return apiClient.query(async (client) => {
      // 먼저 관련된 댓글들 삭제
      await client
        .from('content_comments')
        .delete()
        .eq('block_id', blockId);

      // 자식 블록들도 재귀적으로 삭제
      const { data: children } = await client
        .from('content_blocks')
        .select('id')
        .eq('parent_id', blockId);

      if (children && children.length > 0) {
        for (const child of children) {
          await contentBlocks.delete(child.id);
        }
      }

      // 블록 삭제
      const { error } = await client
        .from('content_blocks')
        .delete()
        .eq('id', blockId);

      return { data: null, error };
    });
  },

  /**
   * 블록 복사
   */
  duplicate: async (
    blockId: string,
    userId: string,
    newParentId?: string
  ): Promise<ApiResponse<ContentBlock>> => {
    return apiClient.query(async (client) => {
      // 원본 블록 조회
      const { data: originalBlock, error: fetchError } = await client
        .from('content_blocks')
        .select('*')
        .eq('id', blockId)
        .single();

      if (fetchError || !originalBlock) {
        return { data: null, error: fetchError };
      }

      // 새로운 블록 생성
      const duplicatedBlock: TablesInsert<'content_blocks'> = {
        workspace_id: originalBlock.workspace_id,
        created_by: userId,
        type: originalBlock.type,
        content: originalBlock.content,
        properties: originalBlock.properties,
        parent_id: newParentId || originalBlock.parent_id,
        order_index: await getNextOrderIndex(originalBlock.workspace_id, newParentId || originalBlock.parent_id),
        created_at: new Date().toISOString()
      };

      const { data, error } = await client
        .from('content_blocks')
        .insert(duplicatedBlock)
        .select(`
          *,
          creator:profiles!created_by(id, email, first_name, last_name, avatar_url),
          last_editor:profiles!last_edited_by(id, email, first_name, last_name, avatar_url)
        `)
        .single();

      if (error || !data) {
        return { data: null, error };
      }

      return { data: transformToContentBlock(data), error: null };
    });
  }
};

// Content Comments API
export const contentComments = {
  /**
   * 블록의 댓글 목록 조회
   */
  list: async (blockId: string): Promise<ApiResponse<ContentComment[]>> => {
    return apiClient.query(async (client) => {
      const { data, error } = await client
        .from('content_comments')
        .select(`
          *,
          user:profiles!user_id(id, email, first_name, last_name, avatar_url),
          resolver:profiles!resolved_by(id, email, first_name, last_name)
        `)
        .eq('block_id', blockId)
        .is('parent_comment_id', null)
        .order('created_at', { ascending: true });

      if (error) {
        return { data: [], error };
      }

      // 각 댓글의 답글도 함께 가져오기
      const transformedComments = await Promise.all(
        (data || []).map(async (comment) => {
          const transformed = transformToContentComment(comment);
          
          // 답글 가져오기
          const { data: replies } = await client
            .from('content_comments')
            .select(`
              *,
              user:profiles!user_id(id, email, first_name, last_name, avatar_url)
            `)
            .eq('parent_comment_id', comment.id)
            .order('created_at', { ascending: true });

          transformed.replies = (replies || []).map(transformToContentComment);
          return transformed;
        })
      );

      return { data: transformedComments, error: null };
    });
  },

  /**
   * 댓글 생성
   */
  create: async (
    blockId: string,
    userId: string,
    commentData: CreateCommentDto
  ): Promise<ApiResponse<ContentComment>> => {
    const insertData: TablesInsert<'content_comments'> = {
      block_id: blockId,
      user_id: userId,
      content: commentData.content,
      content_formatted: commentData.contentFormatted || null,
      parent_comment_id: commentData.parentCommentId || null,
      created_at: new Date().toISOString()
    };

    return apiClient.query(async (client) => {
      const { data, error } = await client
        .from('content_comments')
        .insert(insertData)
        .select(`
          *,
          user:profiles!user_id(id, email, first_name, last_name, avatar_url)
        `)
        .single();

      if (error || !data) {
        return { data: null, error };
      }

      return { data: transformToContentComment(data), error: null };
    });
  },

  /**
   * 댓글 수정
   */
  update: async (
    commentId: string,
    updates: { content?: string; contentFormatted?: any }
  ): Promise<ApiResponse<ContentComment>> => {
    const updateData: TablesUpdate<'content_comments'> = {
      content: updates.content,
      content_formatted: updates.contentFormatted,
      updated_at: new Date().toISOString()
    };

    return apiClient.query(async (client) => {
      const { data, error } = await client
        .from('content_comments')
        .update(updateData)
        .eq('id', commentId)
        .select(`
          *,
          user:profiles!user_id(id, email, first_name, last_name, avatar_url)
        `)
        .single();

      if (error || !data) {
        return { data: null, error };
      }

      return { data: transformToContentComment(data), error: null };
    });
  },

  /**
   * 댓글 해결/미해결 토글
   */
  toggleResolve: async (
    commentId: string,
    userId: string
  ): Promise<ApiResponse<ContentComment>> => {
    return apiClient.query(async (client) => {
      // 현재 상태 확인
      const { data: currentComment, error: fetchError } = await client
        .from('content_comments')
        .select('is_resolved')
        .eq('id', commentId)
        .single();

      if (fetchError || !currentComment) {
        return { data: null, error: fetchError };
      }

      const isResolved = !currentComment.is_resolved;
      const updateData: TablesUpdate<'content_comments'> = {
        is_resolved: isResolved,
        resolved_by: isResolved ? userId : null,
        resolved_at: isResolved ? new Date().toISOString() : null,
        updated_at: new Date().toISOString()
      };

      const { data, error } = await client
        .from('content_comments')
        .update(updateData)
        .eq('id', commentId)
        .select(`
          *,
          user:profiles!user_id(id, email, first_name, last_name, avatar_url),
          resolver:profiles!resolved_by(id, email, first_name, last_name)
        `)
        .single();

      if (error || !data) {
        return { data: null, error };
      }

      return { data: transformToContentComment(data), error: null };
    });
  },

  /**
   * 댓글 삭제
   */
  delete: async (commentId: string): Promise<ApiResponse<void>> => {
    return apiClient.query(async (client) => {
      // 답글들도 함께 삭제
      await client
        .from('content_comments')
        .delete()
        .eq('parent_comment_id', commentId);

      // 댓글 삭제
      const { error } = await client
        .from('content_comments')
        .delete()
        .eq('id', commentId);

      return { data: null, error };
    });
  }
};

// 유틸리티 함수들
function transformToContentBlock(data: any): ContentBlock {
  return {
    ...data,
    creator: data.creator ? {
      id: data.creator.id,
      email: data.creator.email,
      firstName: data.creator.first_name,
      lastName: data.creator.last_name,
      avatarUrl: data.creator.avatar_url
    } : undefined,
    lastEditor: data.last_editor ? {
      id: data.last_editor.id,
      email: data.last_editor.email,
      firstName: data.last_editor.first_name,
      lastName: data.last_editor.last_name,
      avatarUrl: data.last_editor.avatar_url
    } : undefined,
    parent: data.parent ? transformToContentBlock(data.parent) : undefined
  };
}

function transformToContentComment(data: any): ContentComment {
  return {
    ...data,
    user: data.user ? {
      id: data.user.id,
      email: data.user.email,
      firstName: data.user.first_name,
      lastName: data.user.last_name,
      avatarUrl: data.user.avatar_url
    } : undefined,
    resolver: data.resolver ? {
      id: data.resolver.id,
      email: data.resolver.email,
      firstName: data.resolver.first_name,
      lastName: data.resolver.last_name
    } : undefined
  };
}

async function getNextOrderIndex(workspaceId: string, parentId?: string | null): Promise<number> {
  try {
    const client = apiClient.getSupabaseClient();
    const query = client
      .from('content_blocks')
      .select('order_index')
      .eq('workspace_id', workspaceId)
      .order('order_index', { ascending: false })
      .limit(1);

    if (parentId) {
      query.eq('parent_id', parentId);
    } else {
      query.is('parent_id', null);
    }

    const { data, error } = await query;

    if (error || !data || data.length === 0) {
      return 1;
    }

    return data[0].order_index + 1;
  } catch (error) {
    console.error('Error getting next order index:', error);
    return 1;
  }
}

async function getBlockCommentCount(blockId: string): Promise<number> {
  try {
    const client = apiClient.getSupabaseClient();
    const { count, error } = await client
      .from('content_comments')
      .select('*', { count: 'exact', head: true })
      .eq('block_id', blockId);

    if (error) {
      return 0;
    }

    return count || 0;
  } catch (error) {
    console.error('Error getting comment count:', error);
    return 0;
  }
}