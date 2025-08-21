import type { Tables, Database } from './supabase'

// 확장된 엔티티 타입들
export type WorkspaceWithDetails = Tables<'workspaces'> & {
  members_count?: number
  unread_count?: number
  recent_activity?: RecentActivity[]
  owner?: {
    id: string
    first_name: string
    last_name: string
    avatar_url?: string
  }
}

export type MessageWithDetails = Tables<'workspace_messages'> & {
  sender?: {
    id: string
    first_name: string
    last_name: string
    avatar_url?: string
  }
  reactions?: MessageReactionSummary[]
  reply_to_message?: Pick<Tables<'workspace_messages'>, 'id' | 'content' | 'user_id'>
}

export type ContentBlockWithDetails = Tables<'content_blocks'> & {
  created_by_user?: {
    id: string
    first_name: string
    last_name: string
    avatar_url?: string
  }
  last_edited_by_user?: {
    id: string
    first_name: string
    last_name: string
    avatar_url?: string
  }
  children?: ContentBlockWithDetails[]
  comments?: ContentCommentWithDetails[]
}

export type ContentCommentWithDetails = Tables<'content_comments'> & {
  user?: {
    id: string
    first_name: string
    last_name: string
    avatar_url?: string
  }
  replies?: ContentCommentWithDetails[]
}

export type WorkWithDetails = Tables<'works'> & {
  assignee?: {
    id: string
    first_name: string
    last_name: string
    avatar_url?: string
  }
  reporter?: {
    id: string
    first_name: string
    last_name: string
    avatar_url?: string
  }
  workspace?: {
    id: string
    title: string
  }
}

// API 응답 타입들
export interface ApiResponse<T> {
  data: T | null
  error: string | null
  loading: boolean
}

// 확장된 API 에러 인터페이스
export interface ApiError {
  message: string
  code?: string
  status?: number
  details?: any
  timestamp?: string
  requestId?: string
  retryable?: boolean
}

// 에러 컨텍스트 (로깅용)
export interface ErrorContext {
  userId?: string
  workspaceId?: string
  requestId?: string
  sessionId?: string
  operation?: string
  url?: string
  userAgent?: string
}

// 재시도 설정
export interface RetryConfig {
  maxAttempts: number
  baseDelay: number
  maxDelay: number
  backoffMultiplier: number
  retryCondition?: (error: ApiError, attempt: number) => boolean
}

// 검증 에러
export interface ValidationError {
  field: string
  message: string
  value?: any
}

// 배치 연산 결과
export interface BatchOperationResult<T> {
  successful: T[]
  failed: Array<{
    index: number
    error: ApiError
    data?: any
  }>
  totalCount: number
  successCount: number
  failureCount: number
}

// 페이지네이션 타입들
export interface PaginatedResponse<T> {
  data: T[]
  count: number
  hasMore: boolean
  nextCursor?: string
}

export interface PaginationOptions {
  limit?: number
  offset?: number
  cursor?: string
}

// 필터링 및 정렬 타입들
export interface FilterOptions {
  [key: string]: any
}

export interface SortOptions {
  column: string
  ascending?: boolean
}

// 실시간 관련 타입들
export interface RealtimePayload<T = any> {
  eventType: 'INSERT' | 'UPDATE' | 'DELETE'
  new?: T
  old?: T
  schema: string
  table: string
  commit_timestamp: string
}

export interface MessageReactionSummary {
  emoji: string
  count: number
  users: string[]
  user_reacted: boolean
}

export interface RecentActivity {
  id: string
  type: 'message' | 'content_block' | 'work' | 'member_join'
  workspace_id: string
  user_id: string
  data: any
  created_at: string
}

// 검색 타입들
export interface SearchOptions {
  query: string
  type?: 'workspaces' | 'messages' | 'content_blocks' | 'works' | 'all'
  workspace_id?: string
  user_id?: string
  limit?: number
  offset?: number
}

export interface SearchResult {
  id: string
  type: 'workspace' | 'message' | 'content_block' | 'work'
  title: string
  content?: string
  highlight?: string
  workspace_id?: string
  created_at: string
  relevance_score?: number
}

// 알림 타입들
export interface NotificationData {
  workspace_id?: string
  message_id?: string
  content_block_id?: string
  work_id?: string
  user_id?: string
  [key: string]: any
}

// 워크스페이스 설정 타입들
export interface WorkspaceSettings {
  notifications?: {
    email_enabled: boolean
    push_enabled: boolean
    message_notifications: boolean
    mention_notifications: boolean
  }
  permissions?: {
    allow_member_invite: boolean
    allow_public_join: boolean
    member_can_create_works: boolean
    member_can_edit_blocks: boolean
  }
  integration?: {
    slack_enabled: boolean
    slack_webhook?: string
    notion_enabled: boolean
    notion_api_key?: string
  }
}

// 사용자 선호도 타입들
export interface UserPreferences {
  theme?: 'light' | 'dark' | 'system'
  language?: 'ko' | 'en'
  timezone?: string
  notifications?: {
    email_enabled: boolean
    push_enabled: boolean
    desktop_enabled: boolean
  }
  workspace_display?: 'grid' | 'list'
  default_workspace_type?: Database['public']['Enums']['workspace_type']
}

// 업로드 타입들
export interface FileUpload {
  file: File
  progress: number
  status: 'pending' | 'uploading' | 'completed' | 'error'
  error?: string
  url?: string
}

// 메시지 첨부파일 타입들
export interface MessageAttachment {
  id: string
  name: string
  size: number
  type: string
  url: string
  thumbnail_url?: string
}

// 콘텐츠 블록 속성 타입들
export interface BlockProperties {
  [key: string]: any
}

export interface ParagraphProperties extends BlockProperties {
  alignment?: 'left' | 'center' | 'right'
}

export interface HeadingProperties extends BlockProperties {
  level: 1 | 2 | 3
}

export interface ImageProperties extends BlockProperties {
  url: string
  alt?: string
  caption?: string
  width?: number
  height?: number
}

export interface CodeProperties extends BlockProperties {
  language: string
  filename?: string
}

export interface TableProperties extends BlockProperties {
  columns: number
  rows: number
  has_header: boolean
}

// 실시간 상태 타입들
export interface TypingUser {
  user_id: string
  user_name: string
  workspace_id: string
  last_seen: string
}

export interface OnlineUser {
  user_id: string
  user_name: string
  avatar_url?: string
  last_seen: string
  status: 'online' | 'away' | 'busy'
}

// 멤버십 관련 타입들
export interface WorkspaceMemberWithDetails extends Tables<'workspace_members'> {
  user?: {
    id: string
    first_name: string
    last_name: string
    email: string
    avatar_url?: string
    status?: Database['public']['Enums']['user_status']
  }
  workspace?: {
    id: string
    title: string
  }
}

export interface MemberInvite {
  email: string
  role: string
  permissions?: string[]
  message?: string
}

// 통계 및 분석 타입들
export interface WorkspaceStats {
  total_members: number
  total_messages: number
  total_content_blocks: number
  total_works: number
  recent_activity_count: number
  completion_rate: number
}

export interface UserStats {
  workspaces_count: number
  messages_sent: number
  works_created: number
  works_completed: number
  total_xp: number
  current_level: number
}

// 권한 관련 타입들
export type Permission = 
  | 'workspace.read'
  | 'workspace.update'
  | 'workspace.delete'
  | 'workspace.invite'
  | 'message.create'
  | 'message.update'
  | 'message.delete'
  | 'content.create'
  | 'content.update'
  | 'content.delete'
  | 'work.create'
  | 'work.update'
  | 'work.delete'
  | 'work.assign'

export interface PermissionCheck {
  permission: Permission
  workspace_id?: string
  resource_id?: string
  resource_owner_id?: string
}

// 내보내기 및 백업 타입들
export interface ExportOptions {
  format: 'json' | 'csv' | 'markdown' | 'pdf'
  include_messages: boolean
  include_content_blocks: boolean
  include_works: boolean
  date_range?: {
    start_date: string
    end_date: string
  }
}

export interface BackupData {
  workspace: Tables<'workspaces'>
  members: Tables<'workspace_members'>[]
  messages: Tables<'workspace_messages'>[]
  content_blocks: Tables<'content_blocks'>[]
  works: Tables<'works'>[]
  created_at: string
  version: string
}