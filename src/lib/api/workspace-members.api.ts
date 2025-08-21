import { apiClient } from './client';
import type { Database, Tables, TablesInsert, TablesUpdate } from '../../types/supabase';
import type { ApiResponse } from '../../types/workly-api.types';

// 워크스페이스 멤버 타입 정의 (Database 스키마와 일치)
export type WorkspaceMember = Tables<'workspace_members'> & {
  user?: {
    id: string;
    email: string;
    firstName?: string;
    lastName?: string;
    avatarUrl?: string;
  };
  inviter?: {
    id: string;
    email: string;
    firstName?: string;
    lastName?: string;
  };
};

// 멤버 초대 DTO
export interface InviteMemberDto {
  email: string;
  role?: 'admin' | 'member' | 'guest';
  permissions?: string[];
}

// 멤버 역할 업데이트 DTO
export interface UpdateMemberRoleDto {
  role: 'admin' | 'member' | 'guest';
  permissions?: string[];
}

// 권한 체크 결과
export interface PermissionCheckResult {
  hasPermission: boolean;
  role: 'owner' | 'admin' | 'member' | 'guest' | null;
}

// 워크스페이스 멤버 API
export const workspaceMembers = {
  /**
   * 워크스페이스 멤버 목록 조회
   */
  list: async (workspaceId: string): Promise<ApiResponse<WorkspaceMember[]>> => {
    return apiClient.query(async (client) => {
      const { data, error } = await client
        .from('workspace_members')
        .select(`
          *,
          user:profiles!user_id(id, email, first_name, last_name, avatar_url)
        `)
        .eq('workspace_id', workspaceId)
        .order('joined_at', { ascending: false });

      if (error) {
        return { data: [], error };
      }

      const transformedMembers = (data || []).map(transformToWorkspaceMember);
      return { data: transformedMembers, error: null };
    });
  },

  /**
   * 특정 멤버 조회
   */
  get: async (
    workspaceId: string, 
    userId: string
  ): Promise<ApiResponse<WorkspaceMember>> => {
    return apiClient.query(async (client) => {
      const { data, error } = await client
        .from('workspace_members')
        .select(`
          *,
          user:profiles!user_id(id, email, first_name, last_name, avatar_url)
        `)
        .eq('workspace_id', workspaceId)
        .eq('user_id', userId)
        .single();

      if (error) {
        return { data: null, error };
      }

      const transformedMember = data ? transformToWorkspaceMember(data) : null;
      return { data: transformedMember, error: null };
    });
  },

  /**
   * 멤버 초대 (이메일로)
   */
  inviteByEmail: async (
    workspaceId: string, 
    inviteData: InviteMemberDto, 
    inviterId: string
  ): Promise<ApiResponse<WorkspaceMember>> => {
    return apiClient.query(async (client) => {
      // 이메일로 사용자 검색
      const { data: existingUser, error: userError } = await client
        .from('profiles')
        .select('id, email')
        .eq('email', inviteData.email)
        .single();

      if (userError && userError.code !== 'PGRST116') {
        return { data: null, error: userError };
      }

      if (!existingUser) {
        return { 
          data: null, 
          error: new Error('사용자를 찾을 수 없습니다. 초대할 이메일이 워클리에 가입되어 있는지 확인해주세요.') 
        };
      }

      // 이미 멤버인지 확인
      const { data: existingMember, error: memberCheckError } = await client
        .from('workspace_members')
        .select('id')
        .eq('workspace_id', workspaceId)
        .eq('user_id', existingUser.id)
        .single();

      if (memberCheckError && memberCheckError.code !== 'PGRST116') {
        return { data: null, error: memberCheckError };
      }

      if (existingMember) {
        return { 
          data: null, 
          error: new Error('이미 워크스페이스의 멤버입니다.') 
        };
      }

      // 멤버 추가
      const memberInsertData: TablesInsert<'workspace_members'> = {
        workspace_id: workspaceId,
        user_id: existingUser.id,
        role: inviteData.role || 'member',
        permissions: inviteData.permissions || [],
        joined_at: new Date().toISOString()
      };

      const { data: newMember, error: insertError } = await client
        .from('workspace_members')
        .insert(memberInsertData)
        .select(`
          *,
          user:profiles!user_id(id, email, first_name, last_name, avatar_url)
        `)
        .single();

      if (insertError) {
        return { data: null, error: insertError };
      }

      return { 
        data: newMember ? transformToWorkspaceMember(newMember) : null, 
        error: null 
      };
    });
  },

  /**
   * 멤버를 사용자 ID로 직접 추가
   */
  addMember: async (
    workspaceId: string,
    userId: string,
    role: 'admin' | 'member' | 'guest' = 'member',
    permissions: string[] = []
  ): Promise<ApiResponse<WorkspaceMember>> => {
    return apiClient.query(async (client) => {
      // 이미 멤버인지 확인
      const { data: existingMember, error: memberCheckError } = await client
        .from('workspace_members')
        .select('id')
        .eq('workspace_id', workspaceId)
        .eq('user_id', userId)
        .single();

      if (memberCheckError && memberCheckError.code !== 'PGRST116') {
        return { data: null, error: memberCheckError };
      }

      if (existingMember) {
        return { 
          data: null, 
          error: new Error('이미 워크스페이스의 멤버입니다.') 
        };
      }

      // 멤버 추가
      const memberInsertData: TablesInsert<'workspace_members'> = {
        workspace_id: workspaceId,
        user_id: userId,
        role: role,
        permissions: permissions,
        joined_at: new Date().toISOString()
      };

      const { data: newMember, error: insertError } = await client
        .from('workspace_members')
        .insert(memberInsertData)
        .select(`
          *,
          user:profiles!user_id(id, email, first_name, last_name, avatar_url)
        `)
        .single();

      if (insertError) {
        return { data: null, error: insertError };
      }

      return { 
        data: newMember ? transformToWorkspaceMember(newMember) : null, 
        error: null 
      };
    });
  },

  /**
   * 멤버 역할 업데이트
   */
  updateRole: async (
    workspaceId: string, 
    userId: string, 
    updateData: UpdateMemberRoleDto
  ): Promise<ApiResponse<WorkspaceMember>> => {
    const memberUpdateData: TablesUpdate<'workspace_members'> = {
      role: updateData.role,
      permissions: updateData.permissions
    };

    return apiClient.query(async (client) => {
      const { data, error } = await client
        .from('workspace_members')
        .update(memberUpdateData)
        .eq('workspace_id', workspaceId)
        .eq('user_id', userId)
        .select(`
          *,
          user:profiles!user_id(id, email, first_name, last_name, avatar_url)
        `)
        .single();

      if (error) {
        return { data: null, error };
      }

      return { 
        data: data ? transformToWorkspaceMember(data) : null, 
        error: null 
      };
    });
  },

  /**
   * 멤버 제거 (강퇴)
   */
  remove: async (
    workspaceId: string, 
    userId: string
  ): Promise<ApiResponse<void>> => {
    return apiClient.query(async (client) => {
      const { error } = await client
        .from('workspace_members')
        .delete()
        .eq('workspace_id', workspaceId)
        .eq('user_id', userId);

      return { data: null, error };
    });
  },

  /**
   * 멤버 권한 확인
   */
  checkPermission: async (
    workspaceId: string, 
    userId: string, 
    requiredRole: 'owner' | 'admin' | 'member' | 'guest' = 'member'
  ): Promise<PermissionCheckResult> => {
    try {
      const client = apiClient.getSupabaseClient();
      
      // 워크스페이스 소유자 확인
      const { data: workspace, error: workspaceError } = await client
        .from('workspaces')
        .select('owner_id')
        .eq('id', workspaceId)
        .single();

      if (workspaceError) {
        return { hasPermission: false, role: null };
      }

      if (workspace?.owner_id === userId) {
        return { hasPermission: true, role: 'owner' };
      }

      // 멤버 역할 확인
      const { data: member, error: memberError } = await client
        .from('workspace_members')
        .select('role')
        .eq('workspace_id', workspaceId)
        .eq('user_id', userId)
        .single();

      if (memberError) {
        return { hasPermission: false, role: null };
      }

      if (!member) {
        return { hasPermission: false, role: null };
      }

      const roleHierarchy = {
        'owner': 4,
        'admin': 3,
        'member': 2,
        'guest': 1
      };

      const userRoleLevel = roleHierarchy[member.role as keyof typeof roleHierarchy] || 0;
      const requiredRoleLevel = roleHierarchy[requiredRole];

      return {
        hasPermission: userRoleLevel >= requiredRoleLevel,
        role: member.role as 'admin' | 'member' | 'guest'
      };
    } catch (error) {
      console.error('Permission check error:', error);
      return { hasPermission: false, role: null };
    }
  },

  /**
   * 워크스페이스 멤버 수 조회
   */
  getCount: async (workspaceId: string): Promise<ApiResponse<number>> => {
    return apiClient.query(async (client) => {
      const { count, error } = await client
        .from('workspace_members')
        .select('*', { count: 'exact', head: true })
        .eq('workspace_id', workspaceId);

      if (error) {
        return { data: 0, error };
      }

      // 소유자 포함해서 +1
      return { data: (count || 0) + 1, error: null };
    });
  },

  /**
   * 사용자가 멤버인 모든 워크스페이스 조회
   */
  getUserWorkspaces: async (userId: string): Promise<ApiResponse<WorkspaceMember[]>> => {
    return apiClient.query(async (client) => {
      const { data, error } = await client
        .from('workspace_members')
        .select(`
          *,
          workspace:workspaces!workspace_id(id, title, description, type, status, color, icon)
        `)
        .eq('user_id', userId)
        .order('joined_at', { ascending: false });

      if (error) {
        return { data: [], error };
      }

      const transformedMembers = (data || []).map(transformToWorkspaceMember);
      return { data: transformedMembers, error: null };
    });
  },

  /**
   * 워크스페이스 멤버 배치 초대
   */
  inviteMultiple: async (
    workspaceId: string,
    invites: Array<{ email: string; role?: 'admin' | 'member' | 'guest' }>,
    inviterId: string
  ): Promise<ApiResponse<{ 
    successful: WorkspaceMember[]; 
    failed: Array<{ email: string; error: string }> 
  }>> => {
    const successful: WorkspaceMember[] = [];
    const failed: Array<{ email: string; error: string }> = [];

    for (const invite of invites) {
      try {
        const result = await workspaceMembers.inviteByEmail(
          workspaceId,
          invite,
          inviterId
        );

        if (result.data) {
          successful.push(result.data);
        } else {
          failed.push({
            email: invite.email,
            error: result.error?.message || '알 수 없는 오류'
          });
        }
      } catch (error) {
        failed.push({
          email: invite.email,
          error: error instanceof Error ? error.message : '알 수 없는 오류'
        });
      }
    }

    return {
      data: { successful, failed },
      error: null,
      loading: false
    };
  }
};

// 유틸리티 함수
function transformToWorkspaceMember(memberData: any): WorkspaceMember {
  return {
    ...memberData,
    workspaceId: memberData.workspace_id,
    userId: memberData.user_id,
    joinedAt: memberData.joined_at,
    user: memberData.user ? {
      id: memberData.user.id,
      email: memberData.user.email,
      firstName: memberData.user.first_name,
      lastName: memberData.user.last_name,
      avatarUrl: memberData.user.avatar_url
    } : undefined
  };
}