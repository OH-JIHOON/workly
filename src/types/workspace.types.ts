/**
 * Workspace 관련 타입 정의 - 워클리의 프로젝트/워크스페이스
 */

import { WorkUser } from './work.types'

// 워크스페이스 상태
export enum WorkspaceStatus {
  PLANNING = 'planning',
  IN_PROGRESS = 'in-progress',
  ON_HOLD = 'on-hold',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
  ARCHIVED = 'archived',
}

// 워크스페이스 우선순위
export enum WorkspacePriority {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  URGENT = 'urgent',
}

// 워크스페이스 가시성
export enum WorkspaceVisibility {
  PUBLIC = 'public',
  TEAM = 'team',
  PRIVATE = 'private',
}

// 워크스페이스 타입 (Notion-Slack 통합)
export enum WorkspaceType {
  PROJECT = 'project',
  CHAT = 'chat',
  DOCUMENT = 'document',
  KNOWLEDGE_BASE = 'knowledge_base',
}

// 메인 워크스페이스 인터페이스
export interface Workspace {
  id: string;
  title: string;
  description?: string;
  status: WorkspaceStatus;
  priority: WorkspacePriority;
  type: WorkspaceType;
  startDate?: string;
  endDate?: string;
  progress: number;
  budget?: number;
  currency?: string;
  tags: string[];
  isArchived: boolean;
  isTemplate: boolean;
  templateId?: string;
  color?: string;
  icon?: string;
  visibility: WorkspaceVisibility;
  settings?: WorkspaceSettings;
  ownerId: string;
  createdAt: string;
  updatedAt: string;

  // Relations
  owner?: WorkUser;
  workCount?: number; // 워크 개수
  completedWorkCount?: number; // 완료된 워크 개수
  memberCount?: number; // 멤버 개수
  members?: WorkspaceMember[];
}

// 워크스페이스 설정
export interface WorkspaceSettings {
  enableComments: boolean;
  workflowStages: WorkflowStage[];
  allowGuestAccess: boolean;
  enableTimeTracking: boolean;
  defaultTaskPriority: string;
  enableNotifications: boolean;
  enableBudgetTracking: boolean;
  enableFileAttachments: boolean;
  requireApprovalForTasks: boolean;
}

// 워크플로우 단계
export interface WorkflowStage {
  id: string;
  name: string;
  color: string;
  order: number;
  isDefault?: boolean;
}

// 워크스페이스 멤버
export interface WorkspaceMember {
  id: string;
  workspaceId: string;
  userId: string;
  role: string;
  permissions: string[];
  joinedAt: string;
  user?: WorkUser;
}

// 워크스페이스 생성 DTO
export interface CreateWorkspaceDto {
  title: string;
  description?: string;
  type?: WorkspaceType;
  priority?: WorkspacePriority;
  startDate?: string;
  endDate?: string;
  budget?: number;
  currency?: string;
  tags?: string[];
  color?: string;
  icon?: string;
  visibility?: WorkspaceVisibility;
  settings?: Partial<WorkspaceSettings>;
}

// 워크스페이스 업데이트 DTO
export interface UpdateWorkspaceDto {
  title?: string;
  description?: string;
  type?: WorkspaceType;
  status?: WorkspaceStatus;
  priority?: WorkspacePriority;
  startDate?: string;
  endDate?: string;
  progress?: number;
  budget?: number;
  currency?: string;
  tags?: string[];
  color?: string;
  icon?: string;
  visibility?: WorkspaceVisibility;
  settings?: Partial<WorkspaceSettings>;
  isArchived?: boolean;
}

// 워크스페이스 쿼리 DTO
export interface WorkspaceQueryDto {
  page?: number;
  limit?: number;
  type?: WorkspaceType;
  status?: WorkspaceStatus;
  priority?: WorkspacePriority;
  visibility?: WorkspaceVisibility;
  ownerId?: string;
  search?: string;
  sortBy?: string;
  sortOrder?: 'ASC' | 'DESC';
  includeArchived?: boolean;
  tags?: string[];
}

// 워크스페이스 통계
export interface WorkspaceStats {
  total: number;
  planning: number;
  inProgress: number;
  onHold: number;
  completed: number;
  cancelled: number;
  archived: number;
}