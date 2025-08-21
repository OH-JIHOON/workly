import { useMemo } from 'react';
import type { Work } from '@/types/work.types';

/**
 * Work Card 중요도 기반 정렬을 위한 커스텀 훅
 * 
 * 중요도 점수 계산 공식:
 * ImportanceScore = (DueDateScore * 0.5) + (MyWorkScore * 0.25) + (StatusScore * 0.15) + (TagScore * 0.1)
 */

/**
 * 마감일 점수 계산 (0-100점)
 * - 마감일 초과: 100점
 * - 오늘 마감: 80점  
 * - 3일 내 마감: 60점
 * - 7일 내 마감: 40점
 * - 7일 이후 마감: 20점
 * - 마감일 미지정: 0점
 */
function calculateDueDateScore(dueDate?: string): number {
  if (!dueDate) return 0;

  const due = new Date(dueDate);
  const now = new Date();
  const diffTime = due.getTime() - now.getTime();
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    // 마감일 초과 (Overdue)
    return 100;
  } else if (diffDays === 0) {
    // 오늘 마감 (Due Today)
    return 80;
  } else if (diffDays <= 3) {
    // 3일 내 마감 (Upcoming)
    return 60;
  } else if (diffDays <= 7) {
    // 7일 내 마감 (Near Future)
    return 40;
  } else {
    // 7일 이후 마감 (Future)
    return 20;
  }
}

/**
 * 내 작업 점수 계산 (0-100점)
 * - 현재 로그인한 사용자에게 할당: 100점
 * - 담당자 미지정: 20점
 * - 다른 사용자에게 할당: 0점
 */
function calculateMyWorkScore(assigneeId?: string, currentUserId?: string): number {
  if (!assigneeId) {
    // 담당자 미지정
    return 20;
  }
  
  if (currentUserId && assigneeId === currentUserId) {
    // 현재 사용자에게 할당
    return 100;
  }
  
  // 다른 사용자에게 할당
  return 0;
}

/**
 * 상태 점수 계산 (0-60점)
 * - todo: 60점
 * - on-hold: 10점
 * - completed: 정렬 대상에서 제외
 */
function calculateStatusScore(status: string): number {
  switch (status) {
    case 'todo':
      return 60;
    case 'on-hold':
      return 10;
    case 'completed':
      // 완료된 작업은 이미 필터링되어야 함
      return 0;
    default:
      return 0;
  }
}

/**
 * 태그 점수 계산 (0-100점)
 * - #긴급 또는 #critical: 100점
 * - #장애 또는 #bug: 80점
 * - 그 외: 0점
 * 여러 중요 태그가 있을 경우 가장 높은 점수 적용
 */
function calculateTagScore(tags: string[]): number {
  if (!tags || tags.length === 0) return 0;

  let maxScore = 0;

  for (const tag of tags) {
    const lowerTag = tag.toLowerCase().replace('#', '');
    
    if (lowerTag === '긴급' || lowerTag === 'critical') {
      maxScore = Math.max(maxScore, 100);
    } else if (lowerTag === '장애' || lowerTag === 'bug') {
      maxScore = Math.max(maxScore, 80);
    }
  }

  return maxScore;
}

/**
 * 전체 중요도 점수 계산
 * ImportanceScore = (DueDateScore * 0.5) + (MyWorkScore * 0.25) + (StatusScore * 0.15) + (TagScore * 0.1)
 */
function calculateImportanceScore(work: Work, currentUserId?: string): number {
  const dueDateScore = calculateDueDateScore(work.dueDate);
  const myWorkScore = calculateMyWorkScore(work.assigneeId, currentUserId);
  const statusScore = calculateStatusScore(work.status);
  const tagScore = calculateTagScore(work.tags);

  const importanceScore = 
    (dueDateScore * 0.5) + 
    (myWorkScore * 0.25) + 
    (statusScore * 0.15) + 
    (tagScore * 0.1);

  return importanceScore;
}

/**
 * Work 목록을 중요도 점수 기반으로 정렬하는 커스텀 훅
 * 
 * @param works 정렬할 Work 목록
 * @param currentUserId 현재 로그인한 사용자 ID
 * @returns 중요도 순으로 정렬된 Work 목록 (완료된 작업 제외)
 */
export function useSortedWorks(works: Work[] | undefined, currentUserId?: string): Work[] {
  const sortedWorks = useMemo(() => {
    if (!works) return [];

    // 완료된 작업은 제외하고 정렬
    const filteredWorks = works.filter(work => work.status !== 'completed');

    return [...filteredWorks].sort((a, b) => {
      const scoreA = calculateImportanceScore(a, currentUserId);
      const scoreB = calculateImportanceScore(b, currentUserId);
      return scoreB - scoreA; // 내림차순 정렬 (높은 점수가 먼저)
    });
  }, [works, currentUserId]);

  return sortedWorks;
}

/**
 * 개별 Work의 중요도 점수를 계산하는 유틸리티 함수 (디버깅/테스트용)
 */
export function getWorkImportanceScore(work: Work, currentUserId?: string): number {
  return calculateImportanceScore(work, currentUserId);
}

/**
 * Work의 중요도 점수 상세 정보를 반환하는 유틸리티 함수 (디버깅용)
 */
export function getWorkScoreBreakdown(work: Work, currentUserId?: string) {
  const dueDateScore = calculateDueDateScore(work.dueDate);
  const myWorkScore = calculateMyWorkScore(work.assigneeId, currentUserId);
  const statusScore = calculateStatusScore(work.status);
  const tagScore = calculateTagScore(work.tags);
  const totalScore = calculateImportanceScore(work, currentUserId);

  return {
    dueDateScore: {
      value: dueDateScore,
      weight: 0.5,
      contribution: dueDateScore * 0.5
    },
    myWorkScore: {
      value: myWorkScore,
      weight: 0.25,
      contribution: myWorkScore * 0.25
    },
    statusScore: {
      value: statusScore,
      weight: 0.15,
      contribution: statusScore * 0.15
    },
    tagScore: {
      value: tagScore,
      weight: 0.1,
      contribution: tagScore * 0.1
    },
    totalScore
  };
}