import { apiClient } from './client';
import { supabase } from '../supabase/client';
import type { Database, Tables } from '../../types/supabase';
import type { 
  WorkspaceWithDetails,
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
  WorkspaceVisibility
} from '../../types/workspace.types';
import type { SupabaseClient } from '@supabase/supabase-js';

// Workspace API - 워클리의 프로젝트/워크스페이스 관리
export const workspaces = {
  /**
   * 워크스페이스 목록 조회 - 사용자별 필터링 지원
   */
  list: async (userId: string, filters?: WorkspaceQueryDto, client?: SupabaseClient) => {
    const supabaseClient = client || supabase;
    
    // workspaces 테이블에서 기본 데이터 조회
    let query = supabaseClient
      .from('workspaces')
      .select(`
        *,
        owner:profiles!owner_id(id, first_name, last_name, email, avatar_url)
      `)
      .eq('owner_id', userId);

    // 필터 적용
    if (filters?.status) {
      query = query.eq('status', filters.status);
    }
    if (filters?.priority) {
      query = query.eq('priority', filters.priority);
    }
    if (filters?.visibility) {
      query = query.eq('visibility', filters.visibility);
    }
    if (filters?.search) {
      query = query.or(`title.ilike.%${filters.search}%,description.ilike.%${filters.search}%`);
    }
    if (filters?.tags && filters.tags.length > 0) {
      query = query.overlaps('tags', filters.tags);
    }
    if (!filters?.includeArchived) {
      query = query.eq('is_archived', false);
    }

    // 정렬
    const sortBy = filters?.sortBy || 'created_at';
    const sortOrder = filters?.sortOrder === 'ASC' ? true : false;
    query = query.order(sortBy, { ascending: sortOrder });

    // 페이지네이션
    if (filters?.page && filters?.limit) {
      const from = (filters.page - 1) * filters.limit;
      const to = from + filters.limit - 1;
      query = query.range(from, to);
    }

    const { data, error } = await query;
    
    if (error || !data) {
      return { data: [], error };
    }
    
    // 각 워크스페이스의 워크 개수를 가져오기
    const workspaceIds = data.map(w => w.id);
    let workCountsData: Array<{ workspace_id: string; status: string }> = [];
    
    if (workspaceIds.length > 0) {
      const { data: workCounts } = await supabaseClient
        .from('works')
        .select('workspace_id, status')
        .in('workspace_id', workspaceIds);
      
      workCountsData = workCounts || [];
    }
    
    // 워크 개수 맵 생성
    const workCountsMap = new Map();
    const completedWorkCountsMap = new Map();
    
    workCountsData.forEach(work => {
      const workspaceId = work.workspace_id;
      // 전체 워크 개수
      workCountsMap.set(workspaceId, (workCountsMap.get(workspaceId) || 0) + 1);
      // 완료된 워크 개수
      if (work.status === 'completed') {
        completedWorkCountsMap.set(workspaceId, (completedWorkCountsMap.get(workspaceId) || 0) + 1);
      }
    });
    
    // 워크스페이스 타입으로 변환
    const workspacesWithCounts = data.map(workspace => ({
      ...transformWorkspaceToWorkspace(workspace),
      workCount: workCountsMap.get(workspace.id) || 0,
      completedWorkCount: completedWorkCountsMap.get(workspace.id) || 0,
      memberCount: 1 // 현재는 owner만 계산, 나중에 project_members 테이블 사용
    }));
    
    return { data: workspacesWithCounts, error: null };
  },

  /**
   * 단일 워크스페이스 조회 - 상세 정보 포함
   */
  get: async (id: string, client?: SupabaseClient) => {
    const supabaseClient = client || supabase;
    
    try {
      // 워크스페이스 기본 데이터 조회
      const { data: workspaceData, error: workspaceError } = await supabaseClient
        .from('workspaces')
        .select(`
          *,
          owner:profiles!owner_id(id, first_name, last_name, email, avatar_url)
        `)
        .eq('id', id)
        .single();
      
      if (workspaceError) {
        console.error('워크스페이스 기본 데이터 조회 실패:', workspaceError);
        return { data: null, error: workspaceError };
      }
      
      if (!workspaceData) {
        return { data: null, error: new Error('워크스페이스를 찾을 수 없습니다') };
      }
      
      // 워크 개수 조회
      const { data: workCounts } = await supabaseClient
        .from('works')
        .select('id, status')
        .eq('workspace_id', id);
      
      // 멤버 개수 조회 (나중에 project_members 테이블 사용)
      const memberCount = 1; // 현재는 owner만
      
      const totalWorkCount = workCounts?.length || 0;
      const completedWorkCount = workCounts?.filter(work => work.status === 'completed').length || 0;
      
      const workspace = {
        ...transformWorkspaceToWorkspace(workspaceData),
        workCount: totalWorkCount,
        completedWorkCount,
        memberCount
      };
      
      return { data: workspace, error: null };
    } catch (exception) {
      console.error('workspaces.get 예외:', exception);
      return { data: null, error: exception };
    }
  },

  /**
   * 워크스페이스 생성
   */
  create: async (workspaceData: CreateWorkspaceDto, ownerId: string, client?: SupabaseClient) => {
    const supabaseClient = client || supabase;
    
    const workspaceInsertData = {
      title: workspaceData.title,
      description: workspaceData.description,
      priority: workspaceData.priority || 'medium',
      start_date: workspaceData.startDate,
      end_date: workspaceData.endDate,
      budget: workspaceData.budget,
      currency: workspaceData.currency,
      tags: workspaceData.tags || [],
      color: workspaceData.color,
      icon: workspaceData.icon,
      visibility: workspaceData.visibility || 'private',
      settings: workspaceData.settings || {},
      owner_id: ownerId
    };

    const { data, error } = await supabaseClient
      .from('workspaces')
      .insert(workspaceInsertData)
      .select(`
        *,
        owner:profiles!owner_id(id, first_name, last_name, email, avatar_url)
      `)
      .single();

    if (error || !data) {
      return { data: null, error };
    }

    // 생성된 워크스페이스에 대해 get 메서드 사용하여 관련 데이터 조회
    return await workspaces.get(data.id, supabaseClient);
  },

  /**
   * 워크스페이스 업데이트
   */
  update: async (id: string, updates: UpdateWorkspaceDto, client?: SupabaseClient) => {
    const supabaseClient = client || supabase;
    const now = new Date().toISOString();
    
    const workspaceUpdates = {
      title: updates.title,
      description: updates.description,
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
      updated_at: now
    };

    const { data, error } = await supabaseClient
      .from('workspaces')
      .update(workspaceUpdates)
      .eq('id', id)
      .select(`
        *,
        owner:profiles!owner_id(id, first_name, last_name, email, avatar_url)
      `)
      .single();

    if (error || !data) {
      return { data: null, error };
    }

    // 업데이트된 워크스페이스에 대해 get 메서드 사용하여 관련 데이터 조회
    return await workspaces.get(data.id, supabaseClient);
  },

  /**
   * 워크스페이스 상태 변경 (빠른 업데이트)
   */
  updateStatus: async (id: string, status: WorkspaceStatus, client?: SupabaseClient) => {
    const supabaseClient = client || supabase;
    const now = new Date().toISOString();
    
    try {
      const updates = {
        status: status,
        updated_at: now
      };

      const { data, error } = await supabaseClient
        .from('workspaces')
        .update(updates)
        .eq('id', id)
        .select(`
          *,
          owner:profiles!owner_id(id, first_name, last_name, email, avatar_url)
        `)
        .single();

      if (error) {
        console.error('Supabase updateStatus error:', error);
        return { data: null, error };
      }

      if (!data) {
        return { data: null, error: null };
      }

      // 업데이트된 워크스페이스에 대해 get 메서드 사용하여 관련 데이터 조회
      return await workspaces.get(data.id, supabaseClient);
    } catch (err) {
      console.error('updateStatus exception:', err);
      return { data: null, error: err };
    }
  },

  /**
   * 워크스페이스 삭제
   */
  delete: async (id: string, client?: SupabaseClient) => {
    const supabaseClient = client || supabase;
    
    // 워크스페이스에 속한 워크가 있는지 확인
    const { data: works } = await supabaseClient
      .from('works')
      .select('id')
      .eq('workspace_id', id)
      .limit(1);
    
    if (works && works.length > 0) {
      return { 
        error: new Error('워크스페이스에 속한 워크가 있어 삭제할 수 없습니다. 먼저 워크를 삭제하거나 다른 워크스페이스로 이동하세요.') 
      };
    }
    
    const { error } = await supabaseClient
      .from('workspaces')
      .delete()
      .eq('id', id);

    return { error };
  },

  /**
   * 사용자 워크스페이스 통계 조회
   */
  getStats: async (userId: string, client?: SupabaseClient) => {
    const supabaseClient = client || supabase;
    
    try {
      const { data: workspaces, error: workspacesError } = await supabaseClient
        .from('workspaces')
        .select('status, is_archived')
        .eq('owner_id', userId);

      if (workspacesError || !workspaces) {
        return { data: null, error: workspacesError };
      }

      const stats = {
        total: workspaces.length,
        planning: workspaces.filter(w => w.status === 'planning' && !w.is_archived).length,
        inProgress: workspaces.filter(w => w.status === 'in-progress' && !w.is_archived).length,
        onHold: workspaces.filter(w => w.status === 'on-hold' && !w.is_archived).length,
        completed: workspaces.filter(w => w.status === 'completed' && !w.is_archived).length,
        cancelled: workspaces.filter(w => w.status === 'cancelled' && !w.is_archived).length,
        archived: workspaces.filter(w => w.is_archived).length
      };

      return { data: stats, error: null };
    } catch (err) {
      return { data: null, error: err };
    }
  },

  /**
   * 활성 워크스페이스 조회 - 간단한 버전
   */
  getActiveWorkspaces: async (userId: string, client?: SupabaseClient) => {
    const supabaseClient = client || supabase;
    
    try {
      const { data, error } = await supabaseClient
        .from('workspaces')
        .select(`
          id, title, description, status, priority, color, icon,
          owner:profiles!owner_id(id, first_name, last_name, email, avatar_url)
        `)
        .eq('owner_id', userId)
        .in('status', ['planning', 'in-progress'])
        .eq('is_archived', false)
        .order('updated_at', { ascending: false })
        .limit(10);

      if (error) {
        return { data: [], error };
      }

      const workspaces = (data || []).map(transformWorkspaceToWorkspace);
      return { data: workspaces, error: null };
    } catch (err) {
      return { data: [], error: err };
    }
  }
};

/**
 * Supabase workspaces 테이블 데이터를 Workspace 타입으로 변환
 */
function transformWorkspaceToWorkspace(workspaceData: any): Workspace {
  return {
    id: workspaceData.id,
    title: workspaceData.title,
    description: workspaceData.description,
    status: workspaceData.status,
    priority: workspaceData.priority,
    type: workspaceData.type || 'project', // 누락된 type 필드 추가
    startDate: workspaceData.start_date,
    endDate: workspaceData.end_date,
    progress: workspaceData.progress || 0,
    budget: workspaceData.budget,
    currency: workspaceData.currency,
    tags: workspaceData.tags || [],
    isArchived: workspaceData.is_archived || false,
    isTemplate: workspaceData.is_template || false,
    templateId: workspaceData.template_id,
    color: workspaceData.color,
    icon: workspaceData.icon,
    visibility: workspaceData.visibility,
    settings: workspaceData.settings,
    ownerId: workspaceData.owner_id,
    createdAt: workspaceData.created_at,
    updatedAt: workspaceData.updated_at,

    // Relations
    owner: workspaceData.owner ? {
      id: workspaceData.owner.id,
      name: `${workspaceData.owner.first_name} ${workspaceData.owner.last_name}`.trim(),
      firstName: workspaceData.owner.first_name,
      lastName: workspaceData.owner.last_name,
      email: workspaceData.owner.email,
      avatar: workspaceData.owner.avatar_url
    } : undefined,

    // 추가 정보는 별도 쿼리에서 설정
    workCount: undefined,
    completedWorkCount: undefined,
    memberCount: undefined,
    members: []
  } as Workspace;
}