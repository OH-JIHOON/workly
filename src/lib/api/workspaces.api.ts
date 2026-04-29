import { apiClient } from './client';
import type { Database, Tables, TablesInsert, TablesUpdate } from '../../types/supabase';
import type { 
  ApiResponse,
  PaginatedResponse,
  FilterOptions,
  SortOptions,
  PaginationOptions
} from '../../types/workly-api.types';
import type { 
  Workspace, 
  CreateWorkspaceDto, 
  UpdateWorkspaceDto, 
  WorkspaceQueryDto,
  WorkspaceStatus,
  WorkspacePriority,
  WorkspaceVisibility,
  WorkspaceStats
} from '../../types/workspace.types';

// Extended workspace type with database relations
export type WorkspaceWithDetails = Tables<'workspaces'> & {
  owner?: {
    id: string;
    name: string;
    firstName?: string;
    lastName?: string;
    email: string;
    avatar?: string;
  };
  workCount?: number;
  completedWorkCount?: number;
  memberCount?: number;
};

// Workspace API - 워클리의 프로젝트/워크스페이스 관리
export const workspaces = {
  /**
   * 워크스페이스 목록 조회 - 사용자별 필터링 지원
   */
  list: async (
    userId: string, 
    filters?: WorkspaceQueryDto
  ): Promise<PaginatedResponse<WorkspaceWithDetails>> => {
    const options: {
      filter: FilterOptions;
      sort?: SortOptions;
      pagination?: PaginationOptions;
      select: string;
    } = {
      filter: {
        owner_id: userId
      },
      select: `
        *,
        owner:profiles!owner_id(id, first_name, last_name, email, avatar_url)
      `
    };

    // 필터 적용
    if (filters?.status) {
      options.filter.status = filters.status;
    }
    if (filters?.priority) {
      options.filter.priority = filters.priority;
    }
    if (filters?.visibility) {
      options.filter.visibility = filters.visibility;
    }
    if (filters?.type) {
      options.filter.type = filters.type;
    }
    if (filters?.search) {
      // 제목이나 설명에서 검색
      options.filter.title = `%${filters.search}%`;
    }
    if (filters?.tags && filters.tags.length > 0) {
      // PostgreSQL 배열 필터링은 나중에 구현
    }
    if (!filters?.includeArchived) {
      options.filter.is_archived = false;
    }

    // 정렬
    const sortBy = filters?.sortBy || 'created_at';
    const sortOrder = filters?.sortOrder === 'ASC';
    options.sort = {
      column: sortBy,
      ascending: sortOrder
    };

    // 페이지네이션
    if (filters?.page && filters?.limit) {
      options.pagination = {
        limit: filters.limit,
        offset: (filters.page - 1) * filters.limit
      };
    }

    try {
      const result = await apiClient.paginatedQuery<any>('workspaces', options);
      
      // 각 워크스페이스의 워크 개수를 별도로 가져오기
      const transformedData = await Promise.all(
        result.data.map(async (workspace) => {
          const transformed = transformWorkspaceToWorkspace(workspace);
          
          // 워크 개수 조회
          const workCounts = await getWorkspaceCounts(workspace.id);
          transformed.workCount = workCounts.total;
          transformed.completedWorkCount = workCounts.completed;
          
          // 멤버 개수 조회 (현재는 owner만, 나중에 members 테이블 사용)
          transformed.memberCount = 1;
          
          return transformed;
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
   * 단일 워크스페이스 조회 - 상세 정보 포함
   */
  get: async (id: string): Promise<ApiResponse<WorkspaceWithDetails>> => {
    return apiClient.query(async (client) => {
      const { data, error } = await client
        .from('workspaces')
        .select(`
          *,
          owner:profiles!owner_id(id, first_name, last_name, email, avatar_url)
        `)
        .eq('id', id)
        .single();

      if (error || !data) {
        return { data: null, error };
      }

      const transformed = transformWorkspaceToWorkspace(data);
      
      // 워크 개수 조회
      const workCounts = await getWorkspaceCounts(id);
      transformed.workCount = workCounts.total;
      transformed.completedWorkCount = workCounts.completed;
      
      // 멤버 개수 조회
      transformed.memberCount = await getWorkspaceMemberCount(id);

      return { data: transformed, error: null };
    });
  },

  /**
   * 워크스페이스 생성
   */
  create: async (
    workspaceData: CreateWorkspaceDto, 
    ownerId: string
  ): Promise<ApiResponse<WorkspaceWithDetails>> => {
    const insertData: TablesInsert<'workspaces'> = {
      title: workspaceData.title,
      description: workspaceData.description || null,
      type: workspaceData.type || 'project',
      priority: workspaceData.priority || 'medium',
      start_date: workspaceData.startDate || null,
      end_date: workspaceData.endDate || null,
      budget: workspaceData.budget || null,
      currency: workspaceData.currency || null,
      tags: workspaceData.tags || [],
      color: workspaceData.color || null,
      icon: workspaceData.icon || null,
      visibility: workspaceData.visibility || 'private',
      settings: workspaceData.settings || {},
      owner_id: ownerId,
      status: 'planning',
      progress: 0,
      is_archived: false,
      is_template: false,
      created_at: new Date().toISOString()
    };

    return apiClient.query(async (client) => {
      const { data, error } = await client
        .from('workspaces')
        .insert(insertData)
        .select(`
          *,
          owner:profiles!owner_id(id, first_name, last_name, email, avatar_url)
        `)
        .single();

      if (error || !data) {
        return { data: null, error };
      }

      const transformed = transformWorkspaceToWorkspace(data);
      transformed.workCount = 0;
      transformed.completedWorkCount = 0;
      transformed.memberCount = 1;

      return { data: transformed, error: null };
    });
  },

  /**
   * 워크스페이스 업데이트
   */
  update: async (
    id: string, 
    updates: UpdateWorkspaceDto
  ): Promise<ApiResponse<WorkspaceWithDetails>> => {
    const updateData: TablesUpdate<'workspaces'> = {
      title: updates.title,
      description: updates.description,
      type: updates.type,
      status: updates.status,
      priority: updates.priority,
      start_date: updates.startDate,
      end_date: updates.endDate,
      progress: updates.progress,
      budget: updates.budget,
      currency: updates.currency,
      tags: updates.tags,
      color: updates.color,
      icon: updates.icon,
      visibility: updates.visibility,
      settings: updates.settings,
      is_archived: updates.isArchived,
      updated_at: new Date().toISOString()
    };

    return apiClient.query(async (client) => {
      const { data, error } = await client
        .from('workspaces')
        .update(updateData)
        .eq('id', id)
        .select(`
          *,
          owner:profiles!owner_id(id, first_name, last_name, email, avatar_url)
        `)
        .single();

      if (error || !data) {
        return { data: null, error };
      }

      const transformed = transformWorkspaceToWorkspace(data);
      
      // 워크 개수 조회
      const workCounts = await getWorkspaceCounts(id);
      transformed.workCount = workCounts.total;
      transformed.completedWorkCount = workCounts.completed;
      
      // 멤버 개수 조회
      transformed.memberCount = await getWorkspaceMemberCount(id);

      return { data: transformed, error: null };
    });
  },

  /**
   * 워크스페이스 상태 변경 (빠른 업데이트)
   */
  updateStatus: async (
    id: string, 
    status: WorkspaceStatus
  ): Promise<ApiResponse<WorkspaceWithDetails>> => {
    const updateData: TablesUpdate<'workspaces'> = {
      status: status as any,
      updated_at: new Date().toISOString()
    };

    return apiClient.query(async (client) => {
      const { data, error } = await client
        .from('workspaces')
        .update(updateData)
        .eq('id', id)
        .select(`
          *,
          owner:profiles!owner_id(id, first_name, last_name, email, avatar_url)
        `)
        .single();

      if (error || !data) {
        return { data: null, error };
      }

      return { data: transformWorkspaceToWorkspace(data), error: null };
    });
  },

  /**
   * 워크스페이스 삭제
   */
  delete: async (id: string): Promise<ApiResponse<void>> => {
    return apiClient.query(async (client) => {
      // 워크스페이스에 속한 워크가 있는지 확인
      const { data: works, error: worksError } = await client
        .from('works')
        .select('id')
        .eq('workspace_id', id)
        .limit(1);
      
      if (worksError) {
        return { data: null, error: worksError };
      }

      if (works && works.length > 0) {
        return { 
          data: null, 
          error: new Error('워크스페이스에 속한 워크가 있어 삭제할 수 없습니다. 먼저 워크를 삭제하거나 다른 워크스페이스로 이동하세요.') 
        };
      }

      // 관련된 데이터들 삭제
      await client.from('workspace_members').delete().eq('workspace_id', id);
      await client.from('workspace_messages').delete().eq('workspace_id', id);
      await client.from('content_blocks').delete().eq('workspace_id', id);

      // 워크스페이스 삭제
      const { error } = await client
        .from('workspaces')
        .delete()
        .eq('id', id);

      return { data: null, error };
    });
  },

  /**
   * 사용자 워크스페이스 통계 조회
   */
  getStats: async (userId: string): Promise<ApiResponse<WorkspaceStats>> => {
    return apiClient.query(async (client) => {
      const { data: workspaces, error } = await client
        .from('workspaces')
        .select('status, is_archived')
        .eq('owner_id', userId);

      if (error || !workspaces) {
        return { data: null, error };
      }

      const stats: WorkspaceStats = {
        total: workspaces.length,
        planning: workspaces.filter(w => w.status === 'planning' && !w.is_archived).length,
        inProgress: workspaces.filter(w => w.status === 'in-progress' && !w.is_archived).length,
        onHold: workspaces.filter(w => w.status === 'on-hold' && !w.is_archived).length,
        completed: workspaces.filter(w => w.status === 'completed' && !w.is_archived).length,
        cancelled: workspaces.filter(w => w.status === 'cancelled' && !w.is_archived).length,
        archived: workspaces.filter(w => w.is_archived).length
      };

      return { data: stats, error: null };
    });
  },

  /**
   * 활성 워크스페이스 조회 - 간단한 버전
   */
  getActiveWorkspaces: async (userId: string): Promise<ApiResponse<WorkspaceWithDetails[]>> => {
    const options: {
      filter: FilterOptions;
      sort?: SortOptions;
      pagination?: PaginationOptions;
      select: string;
    } = {
      filter: {
        owner_id: userId,
        is_archived: false
      },
      select: `
        id, title, description, status, priority, color, icon, type,
        owner:profiles!owner_id(id, first_name, last_name, email, avatar_url)
      `,
      sort: {
        column: 'updated_at',
        ascending: false
      },
      pagination: {
        limit: 10,
        offset: 0
      }
    };

    try {
      const result = await apiClient.paginatedQuery<any>('workspaces', options);
      
      const transformedData = result.data.map(transformWorkspaceToWorkspace);
      
      return { data: transformedData, error: null };
    } catch (error) {
      return { data: [], error: error as Error };
    }
  },

  /**
   * 워크스페이스 검색
   */
  search: async (
    userId: string,
    searchTerm: string,
    options: {
      limit?: number;
      offset?: number;
      includeArchived?: boolean;
    } = {}
  ): Promise<PaginatedResponse<WorkspaceWithDetails>> => {
    return apiClient.search<WorkspaceWithDetails>(
      'workspaces',
      'title',
      searchTerm,
      {
        filter: {
          owner_id: userId,
          ...(options.includeArchived ? {} : { is_archived: false })
        },
        sort: { column: 'updated_at', ascending: false },
        pagination: {
          limit: options.limit || 20,
          offset: options.offset || 0
        },
        select: `
          *,
          owner:profiles!owner_id(id, first_name, last_name, email, avatar_url)
        `
      }
    );
  }
};

// 유틸리티 함수들
function transformWorkspaceToWorkspace(workspaceData: any): WorkspaceWithDetails {
  return {
    ...workspaceData,
    isArchived: workspaceData.is_archived,
    isTemplate: workspaceData.is_template,
    ownerId: workspaceData.owner_id,
    createdAt: workspaceData.created_at,
    updatedAt: workspaceData.updated_at,
    startDate: workspaceData.start_date,
    endDate: workspaceData.end_date,
    owner: workspaceData.owner ? {
      id: workspaceData.owner.id,
      name: `${workspaceData.owner.first_name} ${workspaceData.owner.last_name}`.trim(),
      firstName: workspaceData.owner.first_name,
      lastName: workspaceData.owner.last_name,
      email: workspaceData.owner.email,
      avatar: workspaceData.owner.avatar_url
    } : undefined
  };
}

async function getWorkspaceCounts(workspaceId: string): Promise<{ total: number; completed: number }> {
  try {
    const client = apiClient.getSupabaseClient();
    const { data: works, error } = await client
      .from('works')
      .select('id, status')
      .eq('workspace_id', workspaceId);

    if (error || !works) {
      return { total: 0, completed: 0 };
    }

    return {
      total: works.length,
      completed: works.filter(work => work.status === 'completed').length
    };
  } catch (error) {
    console.error('Error getting workspace counts:', error);
    return { total: 0, completed: 0 };
  }
}

async function getWorkspaceMemberCount(workspaceId: string): Promise<number> {
  try {
    const client = apiClient.getSupabaseClient();
    const { count, error } = await client
      .from('workspace_members')
      .select('*', { count: 'exact', head: true })
      .eq('workspace_id', workspaceId);

    if (error) {
      return 1; // owner만 계산
    }

    return (count || 0) + 1; // members + owner
  } catch (error) {
    console.error('Error getting member count:', error);
    return 1;
  }
}