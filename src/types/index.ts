/**
 * 워클리 통합 타입 익스포트
 */

export * from './work.types';
export * from './workly-core.types';
export * from './workspace.types';

// 기존 타입들
export type { UserPreferences } from './api.types';
export type { NavigationItem } from './navigation.types';

// 워클리 방법론 핵심 상수
export const WORKLY_METHODOLOGY = {
  name: 'Workly Unique Methodology',
  version: '1.0.0',
  hierarchy: ['Goal', 'Workspace', 'Task'] as const,
  workflow: ['Capture', 'Plan', 'Execute', 'Review'] as const,
  navigation: ['Tasks', 'Workspaces', 'Profile'] as const,
} as const;

// 네비게이션 항목별 설정
export const NAVIGATION_CONFIG = {
  tasks: {
    icon: 'CheckSquare',
    color: '#3B82F6',
    label: '업무',
  },
  workspaces: {
    icon: 'Folder',
    color: '#10B981',
    label: '워크스페이스',
  },
  profile: {
    icon: 'User',
    color: '#6B7280',
    label: '프로필',
  },
} as const;