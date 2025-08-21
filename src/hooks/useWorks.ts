'use client';

import { useState, useEffect } from 'react';
import type { Work, WorkQueryDto, CreateWorkDto, UpdateWorkDto } from '@/types/work.types';
import { WorkStatus, WorkPriority, WorkType } from '@/types/work.types';
import { useAuth } from '@/lib/stores/auth.store';

// Work API 클라이언트 훅
export function useWorks() {
  const [works, setWorks] = useState<Work[]>([]);
  const [loading, setLoading] = useState(false); // 목록 조회용
  const [createLoading, setCreateLoading] = useState(false); // 생성용
  const [updateLoading, setUpdateLoading] = useState(false); // 업데이트용
  const [error, setError] = useState<string | null>(null);
  const { session } = useAuth();
  
  // API 요청용 헤더 생성 (쿠키 기반 인증)
  const getAuthHeaders = () => {
    return {
      'Content-Type': 'application/json',
    };
  };

  // 워크 목록 조회
  const fetchWorks = async (filters?: WorkQueryDto) => {
    setLoading(true);
    setError(null);
    
    try {
      const queryParams = new URLSearchParams();
      if (filters?.status) queryParams.set('status', filters.status);
      if (filters?.priority) queryParams.set('priority', filters.priority);
      if (filters?.type) queryParams.set('type', filters.type);
      if (filters?.workspaceId) queryParams.set('workspaceId', filters.workspaceId);
      if (filters?.search) queryParams.set('search', filters.search);
      if (filters?.sortBy) queryParams.set('sortBy', filters.sortBy);
      if (filters?.sortOrder) queryParams.set('sortOrder', filters.sortOrder);
      if (filters?.page) queryParams.set('page', filters.page.toString());
      if (filters?.limit) queryParams.set('limit', filters.limit.toString());
      if (filters?.tags) queryParams.set('tags', filters.tags.join(','));
      if (filters?.dueDate) queryParams.set('dueDate', filters.dueDate);

      const response = await fetch(`/api/works?${queryParams.toString()}`, {
        headers: getAuthHeaders(),
        credentials: 'include'
      });
      
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || '워크 목록을 불러오는데 실패했습니다.');
      }

      setWorks(result.data);
      return result.data;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : '알 수 없는 오류가 발생했습니다.';
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // 단일 워크 조회
  const fetchWork = async (id: string): Promise<Work> => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch(`/api/works/${id}`, {
        headers: getAuthHeaders(),
        credentials: 'include'
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || '워크를 불러오는데 실패했습니다.');
      }

      return result.data;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : '알 수 없는 오류가 발생했습니다.';
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // 워크 생성 (Optimistic Updates 적용)
  const createWork = async (workData: CreateWorkDto): Promise<Work> => {
    setCreateLoading(true);
    setError(null);
    
    // Optimistic Update: 임시 워크 생성
    const tempId = `temp-${Date.now()}`;
    const optimisticWork: Work = {
      id: tempId,
      title: workData.title,
      description: workData.description || '',
      status: WorkStatus.TODO,
      priority: workData.priority || WorkPriority.MEDIUM,
      type: workData.type || WorkType.TASK,
      assigneeId: workData.assigneeId || undefined,
      reporterId: session?.user?.id || '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      
      // 기본값들
      dueDate: undefined,
      startDate: undefined,
      completedAt: undefined,
      workspaceId: undefined,
      goalId: undefined,
      parentWorkId: undefined,
      estimatedHours: undefined,
      actualHours: undefined,
      progress: 0,
      workflowStageId: undefined,
      tags: [],
      customFields: {},
      workspace: undefined,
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

    // 즉시 UI 업데이트 (Optimistic)
    setWorks(prev => [optimisticWork, ...prev]);
    
    try {
      const response = await fetch('/api/works', {
        method: 'POST',
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify(workData),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || '워크 생성에 실패했습니다.');
      }

      // 성공: 임시 워크를 실제 워크로 교체
      setWorks(prev => prev.map(work => 
        work.id === tempId ? result.data : work
      ));
      
      return result.data;
    } catch (err) {
      // 실패: 임시 워크 제거 (롤백)
      setWorks(prev => prev.filter(work => work.id !== tempId));
      
      const errorMessage = err instanceof Error ? err.message : '알 수 없는 오류가 발생했습니다.';
      setError(errorMessage);
      throw err;
    } finally {
      setCreateLoading(false);
    }
  };

  // 워크 업데이트
  const updateWork = async (id: string, updates: UpdateWorkDto): Promise<Work> => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch(`/api/works/${id}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify(updates),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || '워크 업데이트에 실패했습니다.');
      }

      // 로컬 상태 업데이트
      setWorks(prev => 
        prev.map(work => work.id === id ? result.data : work)
      );
      
      return result.data;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : '알 수 없는 오류가 발생했습니다.';
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // 워크 상태 변경 (Optimistic Updates 적용)
  const updateWorkStatus = async (id: string, status: WorkStatus): Promise<Work> => {
    setUpdateLoading(true);
    setError(null);
    
    // 현재 워크 상태 백업 (롤백용)
    const currentWork = works.find(work => work.id === id);
    if (!currentWork) {
      throw new Error('워크를 찾을 수 없습니다.');
    }
    
    // Optimistic Update: 즉시 상태 변경
    setWorks(prev => 
      prev.map(work => 
        work.id === id 
          ? { ...work, status, updatedAt: new Date().toISOString() }
          : work
      )
    );
    
    try {
      const response = await fetch(`/api/works/${id}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({ status }),
      });

      // 응답이 JSON이 아닐 수 있으므로 안전하게 처리
      let result;
      const responseText = await response.text();
      
      try {
        result = JSON.parse(responseText);
      } catch (jsonError) {
        console.error('JSON 파싱 오류:', jsonError);
        console.error('Response text:', responseText);
        throw new Error('서버 응답을 해석할 수 없습니다.');
      }

      if (!response.ok) {
        throw new Error(result.error || '워크 상태 변경에 실패했습니다.');
      }

      if (!result.data) {
        throw new Error('서버에서 유효한 데이터를 반환하지 않았습니다.');
      }

      // 성공: 서버 데이터로 최종 업데이트
      setWorks(prev => 
        prev.map(work => work.id === id ? result.data : work)
      );
      
      return result.data;
    } catch (err) {
      // 실패: 원래 상태로 롤백
      setWorks(prev => 
        prev.map(work => work.id === id ? currentWork : work)
      );
      
      const errorMessage = err instanceof Error ? err.message : '알 수 없는 오류가 발생했습니다.';
      setError(errorMessage);
      throw err;
    } finally {
      setUpdateLoading(false);
    }
  };

  // 워크 삭제
  const deleteWork = async (id: string): Promise<void> => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch(`/api/works/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
        credentials: 'include',
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || '워크 삭제에 실패했습니다.');
      }

      // 로컬 상태 업데이트
      setWorks(prev => prev.filter(work => work.id !== id));
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : '알 수 없는 오류가 발생했습니다.';
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // 오늘 할 일 조회
  const fetchTodayWorks = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch('/api/works/today', {
        headers: getAuthHeaders(),
        credentials: 'include'
      });
      
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || '오늘 할 일을 불러오는데 실패했습니다.');
      }

      setWorks(result.data);
      return result.data;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : '알 수 없는 오류가 발생했습니다.';
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  };


  return {
    works,
    loading, // 목록 조회 로딩
    createLoading, // 생성 로딩
    updateLoading, // 업데이트 로딩
    error,
    fetchWorks,
    fetchWork,
    createWork,
    updateWork,
    updateWorkStatus,
    deleteWork,
    fetchTodayWorks,
  };
}

// 단일 워크 관리 훅
export function useWork(id?: string) {
  const [work, setWork] = useState<Work | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { session } = useAuth();

  // 워크 조회
  const fetchWork = async (workId: string = id!) => {
    if (!workId) {
      setError('워크 ID가 필요합니다.');
      return;
    }

    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch(`/api/works/${workId}`, {
        headers: getAuthHeaders(),
        credentials: 'include'
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || '워크를 불러오는데 실패했습니다.');
      }

      setWork(result.data);
      return result.data;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : '알 수 없는 오류가 발생했습니다.';
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // API 요청용 헤더 생성 (useWork용 - 쿠키 기반 인증)
  const getAuthHeaders = () => {
    return {
      'Content-Type': 'application/json',
    };
  };

  // 하위 워크 조회
  const fetchSubworks = async (workId: string = id!) => {
    if (!workId) {
      setError('워크 ID가 필요합니다.');
      return;
    }

    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch(`/api/works/${workId}/subworks`, {
        headers: getAuthHeaders(),
        credentials: 'include'
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || '하위 워크를 불러오는데 실패했습니다.');
      }

      return result.data;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : '알 수 없는 오류가 발생했습니다.';
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // 초기 로드
  useEffect(() => {
    if (id) {
      fetchWork(id);
    }
  }, [id]);

  return {
    work,
    loading,
    error,
    fetchWork,
    fetchSubworks,
    refetch: () => fetchWork(),
  };
}