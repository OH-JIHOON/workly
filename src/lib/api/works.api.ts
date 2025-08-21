import { supabase } from '../supabase/client';
import type { Database } from '../supabase/client';
import type { Work, CreateWorkDto, UpdateWorkDto, WorkQueryDto } from '../../types/work.types';
import { WorkStatus, WorkPriority, WorkType } from '../../types/work.types';
import type { SupabaseClient } from '@supabase/supabase-js';

// Work API - 워클리의 최소 작업 단위 (서버/클라이언트 공용)
export const works = {
  /**
   * 워크 목록 조회 - 사용자별 필터링 지원
   */
  list: async (userId: string, filters?: WorkQueryDto, client?: SupabaseClient) => {
    const supabaseClient = client || supabase;
    
    // 먼저 works 테이블에서 기본 데이터만 조회
    let query = supabaseClient
      .from('works')
      .select('*')
      .or(`assignee_id.eq.${userId},reporter_id.eq.${userId}`)

    // 필터 적용
    if (filters?.status) {
      query = query.eq('status', filters.status)
    }
    if (filters?.priority) {
      query = query.eq('priority', filters.priority)
    }
    if (filters?.type) {
      query = query.eq('type', filters.type)
    }
    if (filters?.workspaceId) {
      query = query.eq('workspace_id', filters.workspaceId)
    }
    if (filters?.assigneeId) {
      query = query.eq('assignee_id', filters.assigneeId)
    }
    if (filters?.search) {
      query = query.or(`title.ilike.%${filters.search}%,description.ilike.%${filters.search}%`)
    }
    if (filters?.tags && filters.tags.length > 0) {
      query = query.overlaps('tags', filters.tags)
    }
    if (filters?.dueDate) {
      query = query.lte('due_date', filters.dueDate)
    }

    // 정렬
    const sortBy = filters?.sortBy || 'created_at';
    const sortOrder = filters?.sortOrder === 'ASC' ? true : false;
    query = query.order(sortBy, { ascending: sortOrder })

    // 페이지네이션
    if (filters?.page && filters?.limit) {
      const from = (filters.page - 1) * filters.limit;
      const to = from + filters.limit - 1;
      query = query.range(from, to)
    }

    const { data, error } = await query;
    
    if (error || !data) {
      return { data: [], error };
    }
    
    // 관련 데이터를 한 번에 조회 (배치 최적화)
    const uniqueAssigneeIds = [...new Set(data.map(w => w.assignee_id).filter(Boolean))];
    const uniqueReporterIds = [...new Set(data.map(w => w.reporter_id).filter(Boolean))];
    const uniqueWorkspaceIds = [...new Set(data.map(w => w.workspace_id).filter(Boolean))];
    
    const [assigneesData, reportersData, workspacesData] = await Promise.all([
      uniqueAssigneeIds.length > 0 
        ? supabaseClient
            .from('profiles')
            .select('id, first_name, last_name, email, avatar_url')
            .in('id', uniqueAssigneeIds)
        : Promise.resolve({ data: [], error: null }),
      uniqueReporterIds.length > 0
        ? supabaseClient
            .from('profiles')
            .select('id, first_name, last_name, email, avatar_url')
            .in('id', uniqueReporterIds)
        : Promise.resolve({ data: [], error: null }),
      uniqueWorkspaceIds.length > 0
        ? supabaseClient
            .from('workspaces')
            .select('id, title, description')
            .in('id', uniqueWorkspaceIds)
        : Promise.resolve({ data: [], error: null })
    ]);
    
    // 조회된 관련 데이터를 Map으로 변환 (빠른 검색을 위해)
    const assigneesMap = new Map((assigneesData.data || []).map(p => [p.id, p]));
    const reportersMap = new Map((reportersData.data || []).map(p => [p.id, p]));
    const workspacesMap = new Map((workspacesData.data || []).map(p => [p.id, p]));
    
    // works 데이터와 관련 데이터를 결합
    const worksWithRelations = data.map(work => ({
      ...work,
      assignee: work.assignee_id ? assigneesMap.get(work.assignee_id) || null : null,
      reporter: work.reporter_id ? reportersMap.get(work.reporter_id) || null : null,
      workspace: work.workspace_id ? workspacesMap.get(work.workspace_id) || null : null
    }));
    
    // 워크 타입으로 변환
    const works = worksWithRelations.map(transformWorkToWork);
    
    return { data: works, error: null }
  },

  /**
   * 단일 워크 조회 - 상세 정보 포함
   */
  get: async (id: string, client?: SupabaseClient) => {
    const supabaseClient = client || supabase;
    
    // 서버사이드에서 client 파라미터가 없으면 경고
    if (!client && typeof window === 'undefined') {
      console.warn('서버사이드에서 works.get 호출 시 인증된 client를 전달해야 합니다');
    }
    console.log('works.get 호출 - ID:', id);
    
    try {
      // 먼저 기본 워크 데이터만 조회
      const { data: workData, error: workError } = await supabaseClient
        .from('works')
        .select('*')
        .eq('id', id)
        .single();
      
      console.log('워크 조회 결과:', { 
        hasData: !!workData, 
        hasError: !!workError,
        errorCode: workError?.code,
        errorMessage: workError?.message,
        workId: workData?.id,
        workTitle: workData?.title
      });
      
      if (workError) {
        console.error('워크 기본 데이터 조회 실패:', workError);
        return { data: null, error: workError };
      }
      
      if (!workData) {
        console.error('워크 데이터가 null입니다');
        return { data: null, error: new Error('워크를 찾을 수 없습니다') };
      }
      
      console.log('워크 기본 데이터 조회 성공:', workData.id, workData.title);
      
      // 그 다음 관련 데이터들을 개별적으로 조회
      const promises = [];
      
      // assignee 정보 조회
      if (workData.assignee_id) {
        promises.push(
          supabaseClient
            .from('profiles')
            .select('id, first_name, last_name, email, avatar_url')
            .eq('id', workData.assignee_id)
            .single()
            .then(result => ({ type: 'assignee', data: result.data, error: result.error }))
        );
      }
      
      // reporter 정보 조회
      if (workData.reporter_id && workData.reporter_id !== workData.assignee_id) {
        promises.push(
          supabaseClient
            .from('profiles')
            .select('id, first_name, last_name, email, avatar_url')
            .eq('id', workData.reporter_id)
            .single()
            .then(result => ({ type: 'reporter', data: result.data, error: result.error }))
        );
      }
      
      // workspace 정보 조회
      if (workData.workspace_id) {
        promises.push(
          supabaseClient
            .from('workspaces')
            .select('id, title, description')
            .eq('id', workData.workspace_id)
            .single()
            .then(result => ({ type: 'workspace', data: result.data, error: result.error }))
        );
      }
      
      // 모든 관련 데이터를 병렬로 조회
      const relatedResults = await Promise.all(promises);
      
      // 결과를 합치기
      const combinedData = {
        ...workData,
        assignee: null,
        reporter: null,
        workspace: null
      };
      
      relatedResults.forEach(result => {
        if (!result.error && result.data) {
          if (result.type === 'assignee') {
            combinedData.assignee = result.data;
          } else if (result.type === 'reporter') {
            combinedData.reporter = result.data;
          } else if (result.type === 'workspace') {
            combinedData.workspace = result.data;
          }
        }
      });
      
      // reporter와 assignee가 같은 경우 처리
      if (workData.reporter_id === workData.assignee_id && combinedData.assignee) {
        combinedData.reporter = combinedData.assignee;
      }
      
      const work = transformWorkToWork(combinedData);
      console.log('works.get 성공:', work.id, work.title);
      
      return { data: work, error: null };
    } catch (exception) {
      console.error('works.get 예외:', exception);
      return { data: null, error: exception };
    }
  },

  /**
   * 워크 생성
   */
  create: async (workData: CreateWorkDto, reporterId: string, client?: SupabaseClient) => {
    const supabaseClient = client || supabase;
    const workInsertData = {
      title: workData.title,
      description: workData.description,
      assignee_id: workData.assigneeId || reporterId, // 기본값: 생성자가 담당자
      reporter_id: reporterId,
      priority: workData.priority || WorkPriority.MEDIUM,
      type: workData.type || WorkType.TASK,
      status: WorkStatus.TODO, // 기본 상태
      due_date: workData.dueDate,
      start_date: workData.startDate,
      tags: workData.tags || [],
      workspace_id: workData.workspaceId,
    };

    const { data, error } = await supabaseClient
      .from('works')
      .insert(workInsertData)
      .select('*')
      .single();

    if (error || !data) {
      return { data: null, error };
    }

    // 생성된 워크에 대해 get 메서드 사용하여 관련 데이터 조회
    return await works.get(data.id, supabaseClient);
  },

  /**
   * 워크 업데이트
   */
  update: async (id: string, updates: UpdateWorkDto, client?: SupabaseClient) => {
    const supabaseClient = client || supabase;
    const now = new Date().toISOString();
    
    const workUpdates = {
      title: updates.title,
      description: updates.description,
      description_markdown: (updates as any).descriptionMarkdown, // WorkDetail의 descriptionMarkdown 지원
      status: updates.status,
      priority: updates.priority,
      assignee_id: updates.assigneeId, // 담당자 변경 지원
      workspace_id: updates.workspaceId, // 워크스페이스 변경 지원
      due_date: updates.dueDate,
      start_date: updates.startDate,
      tags: updates.tags,
      updated_at: now,
      // 상태가 'completed'로 변경될 때 completedAt 타임스탬프 기록
      ...(updates.status === 'completed' && { completed_at: now }),
    };

    const { data, error } = await supabaseClient
      .from('works')
      .update(workUpdates)
      .eq('id', id)
      .select('*')
      .single();

    if (error || !data) {
      return { data: null, error };
    }

    // 업데이트된 워크에 대해 get 메서드 사용하여 관련 데이터 조회
    return await works.get(data.id, supabaseClient);
  },

  /**
   * 워크 상태 변경 (빠른 업데이트)
   */
  updateStatus: async (id: string, status: WorkStatus, client?: SupabaseClient) => {
    const supabaseClient = client || supabase;
    const now = new Date().toISOString();
    
    try {
      const updates = {
        status: status,
        updated_at: now,
        // 상태가 'completed'로 변경될 때 completedAt 타임스탬프 기록
        ...(status === 'completed' && { completed_at: now }),
      };

      const { data, error } = await supabaseClient
        .from('works')
        .update(updates)
        .eq('id', id)
        .select('*')
        .single();

      if (error) {
        console.error('Supabase updateStatus error:', error);
        return { data: null, error };
      }

      if (!data) {
        return { data: null, error: null };
      }

      // 업데이트된 워크에 대해 get 메서드 사용하여 관련 데이터 조회
      return await works.get(data.id, supabaseClient);
    } catch (err) {
      console.error('updateStatus exception:', err);
      return { data: null, error: err };
    }
  },

  /**
   * 워크 삭제
   */
  delete: async (id: string, client?: SupabaseClient) => {
    const supabaseClient = client || supabase;
    const { error } = await supabaseClient
      .from('works')
      .delete()
      .eq('id', id)

    return { error }
  },

  /**
   * 사용자 워크 통계 조회 - 단순 버전
   */
  getStats: async (userId: string, client?: SupabaseClient) => {
    const supabaseClient = client || supabase;
    try {
      // 직접 카운트 쿼리로 통계 계산 (RPC 사용하지 않음)
      const { data: works, error: worksError } = await supabaseClient
        .from('works')
        .select('status')
        .or(`assignee_id.eq.${userId},reporter_id.eq.${userId}`)

      if (worksError || !works) {
        return { data: null, error: worksError }
      }

      // 통계 계산 (새로운 3단계 상태 시스템)
      const stats = {
        total: works.length,
        todo: works.filter(w => w.status === 'todo').length, // 디폴트 상태
        on_hold: works.filter(w => w.status === 'on-hold').length, // 보류 상태
        completed: works.filter(w => w.status === 'completed').length, // 완료 상태
        
        // 기존 호환성을 위한 필드 (deprecated)
        pending: works.filter(w => w.status === 'todo').length,
        deferred: works.filter(w => w.status === 'on-hold').length
      }

      return { data: stats, error: null }
    } catch (err) {
      return { data: null, error: err }
    }
  },

  /**
   * 오늘 할 일 조회 - 극도로 단순화된 버전
   */
  getTodayWorks: async (userId: string, client?: SupabaseClient) => {
    const supabaseClient = client || supabase;
    try {
      const today = new Date().toISOString().split('T')[0];
      console.log('📅 getTodayWorks 호출 - 사용자:', userId, '날짜:', today);
      
      // 핵심 필드만으로 최소 쿼리 (새로운 3단계 상태 시스템)
      const { data, error } = await supabaseClient
        .from('works')
        .select('id, title, description, status, priority, type, assignee_id, created_at')
        .eq('assignee_id', userId)
        .in('status', ['todo', 'on-hold']) // 디폴트와 보류 상태만 조회
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) {
        console.error('❌ getTodayWorks 쿼리 오류:', error);
        return { data: [], error };
      }

      console.log('📊 쿼리 결과:', {
        totalTasks: data?.length || 0,
        firstTask: data?.[0] ? { id: data[0].id, title: data[0].title } : null
      });

      // 기본 변환만 수행
      const works = (data || []).map(work => {
        console.log('🔄 변환 중인 work:', { id: work.id, title: work.title, status: work.status });
        return {
          id: work.id,
        title: work.title || '',
        description: work.description || '',
        status: work.status,
        priority: work.priority || 'medium',
        type: work.type || 'work',
        dueDate: null, // works 테이블에는 due_date 필드가 없음
        assigneeId: work.assignee_id,
        tags: [], // works 테이블에는 tags 필드가 없음
        createdAt: work.created_at,
        // 나머지 필드들은 기본값
        projectId: null,
        goalId: null,
        reporterId: null,
        parentWorkId: null,
        estimatedHours: null,
        actualHours: null,
        progress: 0,
        workflowStageId: null,
        customFields: {},
        startDate: null,
        completedAt: null,
        updatedAt: work.created_at,
        project: undefined,
        assignee: undefined,
        reporter: undefined,
        parentWork: undefined,
        subworks: [],
        isOverdue: false,
        isDueSoon: false,
        hasSubworks: false,
        hasDependencies: false,
          hasBlockingDependencies: false
        };
      });
      
      console.log('✅ getTodayWorks 변환 완료:', works.length, '개 작업');
      return { data: works, error: null };
    } catch (err) {
      console.error('getTodayWorks 예외:', err);
      return { data: [], error: err };
    }
  },

  /**
   * 하위 워크 조회 (works 테이블에는 parent_work_id가 없으므로 빈 배열 반환)
   */
  getSubworks: async (parentId: string) => {
    // works 테이블에는 parent_work_id 필드가 없으므로 빈 배열 반환
    return { data: [], error: null }
  }
};

/**
 * Supabase works 테이블 데이터를 Work 타입으로 변환
 */
function transformWorkToWork(workData: any): Work & { descriptionMarkdown?: string } {
  return {
    id: workData.id,
    title: workData.title,
    description: workData.description,
    descriptionMarkdown: workData.description_markdown, // WorkDetail 인터페이스 지원
    status: workData.status,
    priority: workData.priority,
    type: workData.type,
    dueDate: workData.due_date,
    startDate: workData.start_date,
    completedAt: workData.completed_at,
    workspaceId: workData.workspace_id,
    assigneeId: workData.assignee_id,
    reporterId: workData.reporter_id,
    tags: workData.tags || [],
    createdAt: workData.created_at,
    updatedAt: workData.updated_at,

    // 미래 확장용 필드들 (기본값)
    goalId: undefined,
    parentWorkId: undefined,
    estimatedHours: undefined,
    actualHours: undefined,
    progress: undefined,
    workflowStageId: undefined,
    customFields: undefined,

    // Relations
    workspace: workData.workspace ? {
      id: workData.workspace.id,
      name: workData.workspace.title,
      description: workData.workspace.description,
      ownerId: workData.workspace.owner_id
    } : undefined,
    assignee: workData.assignee ? {
      id: workData.assignee.id,
      name: `${workData.assignee.first_name} ${workData.assignee.last_name}`.trim(),
      firstName: workData.assignee.first_name,
      lastName: workData.assignee.last_name,
      email: workData.assignee.email,
      avatar: workData.assignee.avatar_url
    } : undefined,
    reporter: workData.reporter ? {
      id: workData.reporter.id,
      name: `${workData.reporter.first_name} ${workData.reporter.last_name}`.trim(),
      firstName: workData.reporter.first_name,
      lastName: workData.reporter.last_name,
      email: workData.reporter.email,
      avatar: workData.reporter.avatar_url
    } : undefined,
    parentWork: undefined,
    subworks: [],

    // Computed properties
    isOverdue: workData.due_date ? new Date(workData.due_date) < new Date() && workData.status !== 'completed' : false,
    isDueSoon: workData.due_date ? new Date(workData.due_date) <= new Date(Date.now() + 3 * 24 * 60 * 60 * 1000) : false,
    hasSubworks: false,
    hasDependencies: false,
    hasBlockingDependencies: false
  } as Work;
}

/**
 * Supabase Task 데이터를 Work 타입으로 변환
 */
function transformTaskToWork(taskData: any): Work {
  return {
    id: taskData.id,
    title: taskData.title,
    description: taskData.description,
    status: taskData.status,
    priority: taskData.priority,
    type: taskData.type,
    dueDate: taskData.due_date,
    startDate: taskData.start_date,
    completedAt: taskData.completed_at,
    workspaceId: taskData.workspace_id,
    goalId: taskData.goal_id,
    assigneeId: taskData.assignee_id,
    reporterId: taskData.reporter_id,
    parentWorkId: taskData.parent_task_id,
    estimatedHours: taskData.estimated_hours,
    actualHours: taskData.actual_hours,
    progress: taskData.progress,
    workflowStageId: taskData.workflow_stage_id,
    tags: taskData.tags || [],
    customFields: taskData.custom_fields || {},
    createdAt: taskData.created_at,
    updatedAt: taskData.updated_at,

    // Relations
    workspace: taskData.workspace_id ? {
      id: taskData.workspace_id,
      name: 'Unknown Workspace', // 워크스페이스 정보를 별도로 조회하지 않아 기본값 사용
      description: undefined,
      ownerId: undefined
    } : undefined,
    assignee: taskData.assignee ? {
      id: taskData.assignee.id,
      name: `${taskData.assignee.first_name} ${taskData.assignee.last_name}`.trim(),
      firstName: taskData.assignee.first_name,
      lastName: taskData.assignee.last_name,
      email: taskData.assignee.email,
      avatar: taskData.assignee.avatar_url
    } : undefined,
    reporter: taskData.reporter ? {
      id: taskData.reporter.id,
      name: `${taskData.reporter.first_name} ${taskData.reporter.last_name}`.trim(),
      firstName: taskData.reporter.first_name,
      lastName: taskData.reporter.last_name,
      email: taskData.reporter.email,
      avatar: taskData.reporter.avatar_url
    } : undefined,
    parentWork: taskData.parent_task_id ? {
      id: taskData.parent_task_id,
      title: 'Parent Task', // 간단한 기본값 사용
      status: 'unknown'
    } : undefined,
    subworks: [], // 하위 작업은 별도 API로 조회

    // Computed properties
    isOverdue: taskData.due_date ? new Date(taskData.due_date) < new Date() && taskData.status !== 'completed' : false,
    isDueSoon: taskData.due_date ? new Date(taskData.due_date) <= new Date(Date.now() + 24 * 60 * 60 * 1000) : false,
    hasSubworks: false, // 하위 작업은 별도로 조회하므로 기본값
    hasDependencies: false, // TODO: 의존성 관계 구현 후 업데이트
    hasBlockingDependencies: false // TODO: 의존성 관계 구현 후 업데이트
  } as Work;
}

// 기존 tasks export는 호환성을 위해 유지
export const tasks = works;