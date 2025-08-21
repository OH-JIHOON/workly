import { apiClient } from './client';
import type { Database, Tables, TablesInsert, TablesUpdate } from '../../types/supabase';
import type { 
  ApiResponse,
  PaginatedResponse,
  FilterOptions,
  SortOptions,
  PaginationOptions
} from '../../types/workly-api.types';

// Messages 타입 정의
export type WorkspaceMessage = Tables<'workspace_messages'> & {
  user?: {
    id: string;
    email: string;
    firstName?: string;
    lastName?: string;
    avatarUrl?: string;
  };
  replyTo?: WorkspaceMessage;
  reactions?: Array<{
    id: string;
    emoji: string;
    userId: string;
    user?: {
      id: string;
      firstName?: string;
      lastName?: string;
    };
  }>;
  reactionSummary?: Record<string, {
    count: number;
    userIds: string[];
    hasUserReacted: boolean;
  }>;
};

export type CreateMessageDto = {
  content: string;
  type?: 'text' | 'file' | 'system';
  attachments?: any;
  metadata?: any;
  replyTo?: string;
};

export type UpdateMessageDto = {
  content?: string;
  attachments?: any;
  metadata?: any;
};

export type MessageQueryDto = {
  userId?: string;
  type?: 'text' | 'file' | 'system';
  hasAttachments?: boolean;
  search?: string;
  replyTo?: string;
  page?: number;
  limit?: number;
  sortBy?: 'created_at' | 'updated_at';
  sortOrder?: 'ASC' | 'DESC';
};

// Messages API
export const messages = {
  /**
   * 워크스페이스 메시지 목록 조회
   */
  list: async (
    workspaceId: string, 
    filters?: MessageQueryDto
  ): Promise<PaginatedResponse<WorkspaceMessage>> => {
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
        user:profiles!user_id(id, email, first_name, last_name, avatar_url),
        reply_to:workspace_messages!reply_to(
          id, content, created_at,
          user:profiles!user_id(id, email, first_name, last_name, avatar_url)
        )
      `
    };

    // 필터 적용
    if (filters?.userId) {
      options.filter.user_id = filters.userId;
    }
    if (filters?.type) {
      options.filter.type = filters.type;
    }
    if (filters?.replyTo) {
      options.filter.reply_to = filters.replyTo;
    }
    if (filters?.search) {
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
        column: 'created_at',
        ascending: false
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
        limit: 50,
        offset: 0
      };
    }

    try {
      const result = await apiClient.paginatedQuery<any>('workspace_messages', options);
      
      // 데이터 변환
      const transformedData = await Promise.all(
        result.data.map(async (msg) => {
          const transformedMessage = await transformToWorkspaceMessage(msg);
          
          // 반응 정보도 함께 가져오기
          if (transformedMessage.id) {
            const reactions = await getMessageReactions(transformedMessage.id);
            transformedMessage.reactions = reactions.data || [];
            transformedMessage.reactionSummary = await getReactionSummary(transformedMessage.id);
          }
          
          return transformedMessage;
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
   * 특정 메시지 조회
   */
  get: async (messageId: string): Promise<ApiResponse<WorkspaceMessage>> => {
    return apiClient.query(async (client) => {
      const { data, error } = await client
        .from('workspace_messages')
        .select(`
          *,
          user:profiles!user_id(id, email, first_name, last_name, avatar_url),
          reply_to:workspace_messages!reply_to(
            id, content, created_at,
            user:profiles!user_id(id, email, first_name, last_name, avatar_url)
          )
        `)
        .eq('id', messageId)
        .single();

      if (error || !data) {
        return { data: null, error };
      }

      const transformedMessage = await transformToWorkspaceMessage(data);
      
      // 반응 정보도 함께 가져오기
      const reactions = await getMessageReactions(messageId);
      transformedMessage.reactions = reactions.data || [];
      transformedMessage.reactionSummary = await getReactionSummary(messageId);

      return { data: transformedMessage, error: null };
    });
  },

  /**
   * 메시지 생성
   */
  create: async (
    workspaceId: string, 
    userId: string,
    messageData: CreateMessageDto
  ): Promise<ApiResponse<WorkspaceMessage>> => {
    const insertData: TablesInsert<'workspace_messages'> = {
      workspace_id: workspaceId,
      user_id: userId,
      content: messageData.content,
      type: messageData.type || 'text',
      attachments: messageData.attachments || null,
      metadata: messageData.metadata || null,
      reply_to: messageData.replyTo || null,
      created_at: new Date().toISOString()
    };

    return apiClient.query(async (client) => {
      const { data, error } = await client
        .from('workspace_messages')
        .insert(insertData)
        .select(`
          *,
          user:profiles!user_id(id, email, first_name, last_name, avatar_url),
          reply_to:workspace_messages!reply_to(
            id, content, created_at,
            user:profiles!user_id(id, email, first_name, last_name, avatar_url)
          )
        `)
        .single();

      if (error || !data) {
        return { data: null, error };
      }

      return { data: await transformToWorkspaceMessage(data), error: null };
    });
  },

  /**
   * 메시지 수정
   */
  update: async (
    messageId: string, 
    updates: UpdateMessageDto
  ): Promise<ApiResponse<WorkspaceMessage>> => {
    const updateData: TablesUpdate<'workspace_messages'> = {
      content: updates.content,
      attachments: updates.attachments,
      metadata: updates.metadata,
      updated_at: new Date().toISOString()
    };

    return apiClient.query(async (client) => {
      const { data, error } = await client
        .from('workspace_messages')
        .update(updateData)
        .eq('id', messageId)
        .select(`
          *,
          user:profiles!user_id(id, email, first_name, last_name, avatar_url),
          reply_to:workspace_messages!reply_to(
            id, content, created_at,
            user:profiles!user_id(id, email, first_name, last_name, avatar_url)
          )
        `)
        .single();

      if (error || !data) {
        return { data: null, error };
      }

      return { data: await transformToWorkspaceMessage(data), error: null };
    });
  },

  /**
   * 메시지 삭제
   */
  delete: async (messageId: string): Promise<ApiResponse<void>> => {
    return apiClient.query(async (client) => {
      // 먼저 관련된 반응들 삭제
      await client
        .from('message_reactions')
        .delete()
        .eq('message_id', messageId);

      // 메시지 삭제
      const { error } = await client
        .from('workspace_messages')
        .delete()
        .eq('id', messageId);

      return { data: null, error };
    });
  },

  /**
   * 메시지 검색
   */
  search: async (
    workspaceId: string,
    searchTerm: string,
    options: {
      userId?: string;
      limit?: number;
      offset?: number;
    } = {}
  ): Promise<PaginatedResponse<WorkspaceMessage>> => {
    return apiClient.search<WorkspaceMessage>(
      'workspace_messages',
      'content',
      searchTerm,
      {
        filter: {
          workspace_id: workspaceId,
          ...(options.userId && { user_id: options.userId })
        },
        sort: { column: 'created_at', ascending: false },
        pagination: {
          limit: options.limit || 20,
          offset: options.offset || 0
        },
        select: `
          *,
          user:profiles!user_id(id, email, first_name, last_name, avatar_url),
          reply_to:workspace_messages!reply_to(
            id, content, created_at,
            user:profiles!user_id(id, email, first_name, last_name, avatar_url)
          )
        `
      }
    );
  }
};

// 메시지 반응 API
export const messageReactions = {
  /**
   * 메시지 반응 추가/토글
   */
  toggle: async (
    messageId: string,
    userId: string,
    emoji: string
  ): Promise<ApiResponse<{ added: boolean; reaction?: any }>> => {
    return apiClient.query(async (client) => {
      // 기존 반응 확인
      const { data: existingReaction, error: checkError } = await client
        .from('message_reactions')
        .select('id')
        .eq('message_id', messageId)
        .eq('user_id', userId)
        .eq('emoji', emoji)
        .single();

      if (checkError && checkError.code !== 'PGRST116') {
        return { data: null, error: checkError };
      }

      if (existingReaction) {
        // 기존 반응 제거
        const { error: deleteError } = await client
          .from('message_reactions')
          .delete()
          .eq('id', existingReaction.id);

        if (deleteError) {
          return { data: null, error: deleteError };
        }

        return { data: { added: false }, error: null };
      } else {
        // 새로운 반응 추가
        const { data: newReaction, error: insertError } = await client
          .from('message_reactions')
          .insert({
            message_id: messageId,
            user_id: userId,
            emoji: emoji,
            created_at: new Date().toISOString()
          })
          .select(`
            *,
            user:profiles!user_id(id, first_name, last_name)
          `)
          .single();

        if (insertError) {
          return { data: null, error: insertError };
        }

        return { 
          data: { 
            added: true, 
            reaction: newReaction 
          }, 
          error: null 
        };
      }
    });
  },

  /**
   * 메시지의 모든 반응 조회
   */
  list: async (messageId: string): Promise<ApiResponse<any[]>> => {
    return getMessageReactions(messageId);
  }
};

// 유틸리티 함수들
async function transformToWorkspaceMessage(data: any): Promise<WorkspaceMessage> {
  return {
    ...data,
    user: data.user ? {
      id: data.user.id,
      email: data.user.email,
      firstName: data.user.first_name,
      lastName: data.user.last_name,
      avatarUrl: data.user.avatar_url
    } : undefined,
    replyTo: data.reply_to ? {
      ...data.reply_to,
      user: data.reply_to.user ? {
        id: data.reply_to.user.id,
        email: data.reply_to.user.email,
        firstName: data.reply_to.user.first_name,
        lastName: data.reply_to.user.last_name,
        avatarUrl: data.reply_to.user.avatar_url
      } : undefined
    } : undefined
  };
}

async function getMessageReactions(messageId: string): Promise<ApiResponse<any[]>> {
  return apiClient.query(async (client) => {
    const { data, error } = await client
      .from('message_reactions')
      .select(`
        *,
        user:profiles!user_id(id, first_name, last_name)
      `)
      .eq('message_id', messageId)
      .order('created_at', { ascending: true });

    return { data: data || [], error };
  });
}

async function getReactionSummary(messageId: string): Promise<Record<string, any>> {
  try {
    const client = apiClient.getSupabaseClient();
    const { data, error } = await client
      .rpc('get_message_reaction_summary', { message_uuid: messageId });

    if (error || !data) {
      return {};
    }

    return data as Record<string, any>;
  } catch (error) {
    console.error('Failed to get reaction summary:', error);
    return {};
  }
}