import { supabase } from '../supabase/client';
import type { Database } from '../supabase/client';
import type { SupabaseClient } from '@supabase/supabase-js';

// 워크스페이스 멤버 타입 정의
export interface WorkspaceMember {
  id: string;
  workspaceId: string;
  userId: string;
  role: 'owner' | 'admin' | 'member' | 'guest';
  joinedAt: string;
  invitedBy?: string;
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
}

// 멤버 초대 DTO
export interface InviteMemberDto {
  email: string;
  role?: 'admin' | 'member' | 'guest';
}

// 멤버 역할 업데이트 DTO
export interface UpdateMemberRoleDto {
  role: 'admin' | 'member' | 'guest';
}

// 워크스페이스 멤버 API
export const workspaceMembers = {
  /**
   * 워크스페이스 멤버 목록 조회
   */
  list: async (workspaceId: string, client?: SupabaseClient) => {
    const supabaseClient = client || supabase;
    
    try {
      const { data, error } = await supabaseClient
        .from('workspace_members')
        .select(`
          *,
          user:profiles!user_id(id, email, first_name, last_name, avatar_url),
          inviter:profiles!invited_by(id, email, first_name, last_name)
        `)
        .eq('workspace_id', workspaceId)
        .order('joined_at', { ascending: false });

      if (error) {
        console.error('멤버 목록 조회 오류:', error);
        return { data: [], error };
      }

      const members = (data || []).map(transformToWorkspaceMember);
      return { data: members, error: null };
    } catch (exception) {
      console.error('workspaceMembers.list 예외:', exception);
      return { data: [], error: exception };
    }
  },

  /**
   * 특정 멤버 조회
   */
  get: async (workspaceId: string, userId: string, client?: SupabaseClient) => {
    const supabaseClient = client || supabase;
    
    try {
      const { data, error } = await supabaseClient
        .from('workspace_members')
        .select(`
          *,
          user:profiles!user_id(id, email, first_name, last_name, avatar_url),
          inviter:profiles!invited_by(id, email, first_name, last_name)
        `)
        .eq('workspace_id', workspaceId)
        .eq('user_id', userId)
        .single();

      if (error) {
        console.error('멤버 조회 오류:', error);
        return { data: null, error };
      }

      const member = data ? transformToWorkspaceMember(data) : null;
      return { data: member, error: null };
    } catch (exception) {
      console.error('workspaceMembers.get 예외:', exception);
      return { data: null, error: exception };
    }
  },

  /**
   * 멤버 초대 (이메일로)
   */
  inviteByEmail: async (
    workspaceId: string, 
    inviteData: InviteMemberDto, 
    inviterId: string, 
    client?: SupabaseClient
  ) => {
    const supabaseClient = client || supabase;
    
    try {
      // 이메일로 사용자 검색
      const { data: existingUser } = await supabaseClient
        .from('profiles')
        .select('id, email')
        .eq('email', inviteData.email)
        .single();

      if (!existingUser) {
        return { 
          data: null, 
          error: new Error('사용자를 찾을 수 없습니다. 초대할 이메일이 워클리에 가입되어 있는지 확인해주세요.') 
        };
      }

      // 이미 멤버인지 확인
      const { data: existingMember } = await supabaseClient
        .from('workspace_members')
        .select('id')
        .eq('workspace_id', workspaceId)
        .eq('user_id', existingUser.id)
        .single();

      if (existingMember) {
        return { 
          data: null, 
          error: new Error('이미 워크스페이스의 멤버입니다.') 
        };
      }

      // 멤버 추가
      const memberData = {
        workspace_id: workspaceId,
        user_id: existingUser.id,
        role: inviteData.role || 'member',
        invited_by: inviterId,
        joined_at: new Date().toISOString()
      };

      const { data, error } = await supabaseClient
        .from('workspace_members')
        .insert(memberData)
        .select(`
          *,
          user:profiles!user_id(id, email, first_name, last_name, avatar_url),
          inviter:profiles!invited_by(id, email, first_name, last_name)
        `)
        .single();

      if (error) {
        console.error('멤버 초대 오류:', error);
        return { data: null, error };
      }

      const newMember = data ? transformToWorkspaceMember(data) : null;
      return { data: newMember, error: null };
    } catch (exception) {
      console.error('workspaceMembers.inviteByEmail 예외:', exception);
      return { data: null, error: exception };
    }
  },

  /**
   * 멤버 역할 업데이트
   */
  updateRole: async (
    workspaceId: string, 
    userId: string, 
    updateData: UpdateMemberRoleDto, 
    client?: SupabaseClient
  ) => {
    const supabaseClient = client || supabase;
    
    try {
      const { data, error } = await supabaseClient
        .from('workspace_members')
        .update({ 
          role: updateData.role,
          updated_at: new Date().toISOString()
        })
        .eq('workspace_id', workspaceId)
        .eq('user_id', userId)
        .select(`
          *,
          user:profiles!user_id(id, email, first_name, last_name, avatar_url),
          inviter:profiles!invited_by(id, email, first_name, last_name)
        `)
        .single();

      if (error) {
        console.error('멤버 역할 업데이트 오류:', error);
        return { data: null, error };
      }

      const updatedMember = data ? transformToWorkspaceMember(data) : null;
      return { data: updatedMember, error: null };
    } catch (exception) {
      console.error('workspaceMembers.updateRole 예외:', exception);
      return { data: null, error: exception };
    }
  },

  /**
   * 멤버 제거 (강퇴)
   */
  remove: async (workspaceId: string, userId: string, client?: SupabaseClient) => {
    const supabaseClient = client || supabase;
    
    try {
      const { error } = await supabaseClient
        .from('workspace_members')
        .delete()
        .eq('workspace_id', workspaceId)
        .eq('user_id', userId);

      if (error) {
        console.error('멤버 제거 오류:', error);
        return { error };
      }

      return { error: null };
    } catch (exception) {
      console.error('workspaceMembers.remove 예외:', exception);
      return { error: exception };
    }
  },

  /**
   * 멤버 권한 확인
   */
  checkPermission: async (
    workspaceId: string, 
    userId: string, 
    requiredRole: 'owner' | 'admin' | 'member' | 'guest' = 'member',
    client?: SupabaseClient
  ) => {
    const supabaseClient = client || supabase;
    
    try {
      // 워크스페이스 소유자 확인
      const { data: workspace } = await supabaseClient
        .from('workspaces')
        .select('owner_id')
        .eq('id', workspaceId)
        .single();

      if (workspace?.owner_id === userId) {
        return { hasPermission: true, role: 'owner' as const };
      }

      // 멤버 역할 확인
      const { data: member } = await supabaseClient
        .from('workspace_members')
        .select('role')
        .eq('workspace_id', workspaceId)
        .eq('user_id', userId)
        .single();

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
    } catch (exception) {
      console.error('workspaceMembers.checkPermission 예외:', exception);
      return { hasPermission: false, role: null };
    }
  },

  /**
   * 워크스페이스 멤버 수 조회
   */
  getCount: async (workspaceId: string, client?: SupabaseClient) => {
    const supabaseClient = client || supabase;
    
    try {
      const { count, error } = await supabaseClient
        .from('workspace_members')
        .select('*', { count: 'exact', head: true })
        .eq('workspace_id', workspaceId);

      if (error) {
        console.error('멤버 수 조회 오류:', error);
        return { count: 0, error };
      }

      // 소유자 포함해서 +1
      return { count: (count || 0) + 1, error: null };
    } catch (exception) {
      console.error('workspaceMembers.getCount 예외:', exception);
      return { count: 0, error: exception };
    }
  }
};

/**
 * Supabase workspace_members 테이블 데이터를 WorkspaceMember 타입으로 변환
 */
function transformToWorkspaceMember(memberData: any): WorkspaceMember {
  return {
    id: memberData.id,
    workspaceId: memberData.workspace_id,
    userId: memberData.user_id,
    role: memberData.role,
    joinedAt: memberData.joined_at,
    invitedBy: memberData.invited_by,
    user: memberData.user ? {
      id: memberData.user.id,
      email: memberData.user.email,
      firstName: memberData.user.first_name,
      lastName: memberData.user.last_name,
      avatarUrl: memberData.user.avatar_url
    } : undefined,
    inviter: memberData.inviter ? {
      id: memberData.inviter.id,
      email: memberData.inviter.email,
      firstName: memberData.inviter.first_name,
      lastName: memberData.inviter.last_name
    } : undefined
  };
}