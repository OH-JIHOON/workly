/**
 * Notion-Slack 통합을 위한 타입 정의
 * - 블록 기반 콘텐츠 (Notion 스타일)
 * - 실시간 메시징 (Slack 스타일)
 * - 메시지 반응 및 댓글 시스템
 */

// 블록 타입 (Notion 스타일)
export enum BlockType {
  PARAGRAPH = 'paragraph',
  HEADING1 = 'heading1',
  HEADING2 = 'heading2',
  HEADING3 = 'heading3',
  BULLETED_LIST = 'bulleted_list',
  NUMBERED_LIST = 'numbered_list',
  TODO = 'todo',
  TOGGLE = 'toggle',
  QUOTE = 'quote',
  CODE = 'code',
  CALLOUT = 'callout',
  DIVIDER = 'divider',
  IMAGE = 'image',
  FILE = 'file',
  TABLE = 'table',
  TABLE_ROW = 'table_row',
}

// 메시지 타입 (기존 확장)
export enum MessageType {
  TEXT = 'text',
  FILE = 'file',
  SYSTEM = 'system',
}

// 콘텐츠 블록 인터페이스 (Notion 스타일)
export interface ContentBlock {
  id: string;
  workspaceId: string;
  parentId?: string; // 중첩 블록 지원
  type: BlockType;
  orderIndex: number;
  content: Record<string, any>; // 블록별 콘텐츠 및 설정
  properties?: Record<string, any>; // 추가 속성 (색상, 스타일 등)
  createdBy: string;
  lastEditedBy?: string;
  createdAt: string;
  updatedAt: string;

  // Relations
  parent?: ContentBlock;
  children?: ContentBlock[];
  creator?: WorkspaceUser;
  lastEditor?: WorkspaceUser;
  comments?: ContentComment[];
}

// 콘텐츠 댓글 인터페이스
export interface ContentComment {
  id: string;
  blockId: string;
  userId: string;
  parentCommentId?: string; // 대댓글 지원
  content: string;
  contentFormatted?: Record<string, any>; // 서식이 있는 댓글
  isResolved: boolean;
  resolvedBy?: string;
  resolvedAt?: string;
  createdAt: string;
  updatedAt: string;

  // Relations
  block?: ContentBlock;
  user?: WorkspaceUser;
  parentComment?: ContentComment;
  replies?: ContentComment[];
  resolver?: WorkspaceUser;
}

// 워크스페이스 메시지 인터페이스 (Slack 스타일)
export interface WorkspaceMessage {
  id: string;
  workspaceId: string;
  userId: string;
  content: string;
  type: MessageType;
  replyTo?: string; // 스레드 지원
  attachments?: MessageAttachment[]; // 파일 첨부
  metadata?: Record<string, any>;
  createdAt: string;
  updatedAt: string;

  // Relations
  workspace?: WorkspaceInfo;
  user?: WorkspaceUser;
  parentMessage?: WorkspaceMessage;
  replies?: WorkspaceMessage[];
  reactions?: MessageReaction[];
}

// 메시지 반응 인터페이스 (이모지)
export interface MessageReaction {
  id: string;
  messageId: string;
  userId: string;
  emoji: string; // 이모지 유니코드 또는 이름
  createdAt: string;

  // Relations
  message?: WorkspaceMessage;
  user?: WorkspaceUser;
}

// 메시지 첨부 파일
export interface MessageAttachment {
  id: string;
  name: string;
  url: string;
  type: string; // MIME type
  size: number; // bytes
  metadata?: {
    width?: number;
    height?: number;
    duration?: number; // for videos/audio
    thumbnail?: string;
  };
}

// 워크스페이스 사용자 (간소화된 버전)
export interface WorkspaceUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  avatar?: string;
  displayName?: string;
}

// 워크스페이스 정보 (간소화된 버전)
export interface WorkspaceInfo {
  id: string;
  title: string;
  type: string; // WorkspaceType에서 가져옴
  description?: string;
}

// 콘텐츠 블록 생성 DTO
export interface CreateContentBlockDto {
  workspaceId: string;
  parentId?: string;
  type: BlockType;
  orderIndex?: number;
  content: Record<string, any>;
  properties?: Record<string, any>;
}

// 콘텐츠 블록 업데이트 DTO
export interface UpdateContentBlockDto {
  type?: BlockType;
  orderIndex?: number;
  content?: Record<string, any>;
  properties?: Record<string, any>;
}

// 콘텐츠 댓글 생성 DTO
export interface CreateContentCommentDto {
  blockId: string;
  parentCommentId?: string;
  content: string;
  contentFormatted?: Record<string, any>;
}

// 콘텐츠 댓글 업데이트 DTO
export interface UpdateContentCommentDto {
  content?: string;
  contentFormatted?: Record<string, any>;
  isResolved?: boolean;
}

// 워크스페이스 메시지 생성 DTO
export interface CreateWorkspaceMessageDto {
  workspaceId: string;
  content: string;
  type?: MessageType;
  replyTo?: string;
  attachments?: MessageAttachment[];
  metadata?: Record<string, any>;
}

// 워크스페이스 메시지 업데이트 DTO
export interface UpdateWorkspaceMessageDto {
  content?: string;
  metadata?: Record<string, any>;
}

// 메시지 반응 생성/삭제 DTO
export interface MessageReactionDto {
  messageId: string;
  emoji: string;
}

// 블록 콘텐츠 타입별 구조
export interface ParagraphContent {
  text: string;
  formatting?: Array<{
    type: 'bold' | 'italic' | 'underline' | 'strikethrough' | 'code' | 'link';
    start: number;
    end: number;
    href?: string; // for links
  }>;
}

export interface HeadingContent {
  text: string;
  level: 1 | 2 | 3;
}

export interface ListContent {
  items: Array<{
    text: string;
    checked?: boolean; // for todo lists
    children?: ListContent; // nested lists
  }>;
}

export interface CodeContent {
  code: string;
  language?: string;
}

export interface CalloutContent {
  text: string;
  icon?: string;
  color?: string;
}

export interface ImageContent {
  url: string;
  caption?: string;
  alt?: string;
  width?: number;
  height?: number;
}

export interface FileContent {
  url: string;
  name: string;
  type: string;
  size: number;
}

export interface TableContent {
  headers: string[];
  rows: string[][];
  hasHeader: boolean;
}

// 블록 속성
export interface BlockProperties {
  backgroundColor?: string;
  textColor?: string;
  alignment?: 'left' | 'center' | 'right';
  indent?: number;
  collapsed?: boolean; // for toggle blocks
}

// 실시간 협업을 위한 타입들
export interface UserPresence {
  userId: string;
  workspaceId: string;
  blockId?: string; // 현재 편집 중인 블록
  cursor?: {
    blockId: string;
    position: number;
  };
  isTyping: boolean;
  lastSeen: string;
  user?: WorkspaceUser;
}

export interface TypingIndicator {
  userId: string;
  workspaceId: string;
  blockId?: string;
  isTyping: boolean;
  user?: WorkspaceUser;
}

// 메시지 반응 요약
export interface MessageReactionSummary {
  [emoji: string]: {
    count: number;
    users: string[]; // user IDs
    hasCurrentUser?: boolean;
  };
}

// 워크스페이스 활동 피드
export interface WorkspaceActivity {
  id: string;
  workspaceId: string;
  userId: string;
  type: 'block_created' | 'block_updated' | 'block_deleted' | 'comment_added' | 'message_sent' | 'member_added';
  description: string;
  metadata?: Record<string, any>;
  createdAt: string;
  user?: WorkspaceUser;
}

// 검색 결과
export interface SearchResult {
  type: 'block' | 'message' | 'comment';
  id: string;
  workspaceId: string;
  title?: string;
  content: string;
  highlight?: string;
  url: string;
  createdAt: string;
  updatedAt: string;
  author?: WorkspaceUser;
}

// 검색 쿼리
export interface SearchQuery {
  query: string;
  workspaceId?: string;
  type?: 'block' | 'message' | 'comment' | 'all';
  userId?: string; // 특정 사용자의 콘텐츠만 검색
  dateRange?: {
    start: string;
    end: string;
  };
  limit?: number;
  offset?: number;
}

// 페이지네이션된 검색 결과
export interface SearchResults {
  results: SearchResult[];
  total: number;
  query: SearchQuery;
  took: number; // 검색 소요 시간 (ms)
}

// 실시간 이벤트 타입
export type RealtimeEvent =
  | { type: 'block_created'; data: ContentBlock }
  | { type: 'block_updated'; data: ContentBlock }
  | { type: 'block_deleted'; data: { id: string; workspaceId: string } }
  | { type: 'comment_added'; data: ContentComment }
  | { type: 'comment_updated'; data: ContentComment }
  | { type: 'comment_resolved'; data: ContentComment }
  | { type: 'message_sent'; data: WorkspaceMessage }
  | { type: 'message_updated'; data: WorkspaceMessage }
  | { type: 'reaction_added'; data: MessageReaction }
  | { type: 'reaction_removed'; data: { messageId: string; userId: string; emoji: string } }
  | { type: 'user_presence'; data: UserPresence }
  | { type: 'typing_start'; data: TypingIndicator }
  | { type: 'typing_stop'; data: TypingIndicator };