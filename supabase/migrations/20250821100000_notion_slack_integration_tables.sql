-- Notion-Slack Integration: 테이블 이름 변경 및 추가 테이블 생성
-- 버전: 4.0 (2025-08-21)
-- 1. project_* 테이블들을 workspace_*로 이름 변경
-- 2. Notion 스타일 블록 기반 콘텐츠 및 실시간 채팅 기능 확장

-- =============================================================================
-- 1. 기존 테이블 이름 변경 (project -> workspace)
-- =============================================================================

-- project_members -> workspace_members
ALTER TABLE public.project_members RENAME TO workspace_members;

-- project_messages -> workspace_messages  
ALTER TABLE public.project_messages RENAME TO workspace_messages;

-- 컬럼 이름 변경 (project_id -> workspace_id)
ALTER TABLE public.workspace_members RENAME COLUMN project_id TO workspace_id;
ALTER TABLE public.workspace_messages RENAME COLUMN project_id TO workspace_id;

-- 외래 키 제약 조건 업데이트
ALTER TABLE public.workspace_members DROP CONSTRAINT IF EXISTS project_members_user_id_fkey;
ALTER TABLE public.workspace_members ADD CONSTRAINT workspace_members_user_id_fkey 
    FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE public.workspace_members ADD CONSTRAINT workspace_members_workspace_id_fkey 
    FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE CASCADE;

ALTER TABLE public.workspace_messages DROP CONSTRAINT IF EXISTS project_messages_user_id_fkey;
ALTER TABLE public.workspace_messages DROP CONSTRAINT IF EXISTS project_messages_reply_to_fkey;

ALTER TABLE public.workspace_messages ADD CONSTRAINT workspace_messages_user_id_fkey 
    FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE public.workspace_messages ADD CONSTRAINT workspace_messages_workspace_id_fkey 
    FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE CASCADE;

ALTER TABLE public.workspace_messages ADD CONSTRAINT workspace_messages_reply_to_fkey 
    FOREIGN KEY (reply_to) REFERENCES public.workspace_messages(id) ON DELETE SET NULL;

-- 인덱스 재생성
DROP INDEX IF EXISTS project_members_project_id_idx;
DROP INDEX IF EXISTS project_members_user_id_idx;
DROP INDEX IF EXISTS project_messages_project_id_idx;
DROP INDEX IF EXISTS project_messages_created_at_idx;

CREATE INDEX workspace_members_workspace_id_idx ON public.workspace_members(workspace_id);
CREATE INDEX workspace_members_user_id_idx ON public.workspace_members(user_id);
CREATE INDEX workspace_messages_workspace_id_idx ON public.workspace_messages(workspace_id);
CREATE INDEX workspace_messages_created_at_idx ON public.workspace_messages(created_at);

-- =============================================================================
-- 2. workspace_type enum 및 workspaces 테이블 확장
-- =============================================================================

-- workspace_type enum 생성
CREATE TYPE workspace_type AS ENUM ('project', 'chat', 'document', 'knowledge_base');

-- workspaces 테이블에 type 컬럼 추가
ALTER TABLE public.workspaces 
ADD COLUMN type workspace_type DEFAULT 'project'::workspace_type;

-- workspace type 인덱스 추가
CREATE INDEX workspaces_type_idx ON public.workspaces(type);

-- =============================================================================
-- 3. message_reactions 테이블 (메시지 반응/이모지)
-- =============================================================================

CREATE TABLE public.message_reactions (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    message_id UUID NOT NULL REFERENCES public.workspace_messages(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    emoji VARCHAR(10) NOT NULL, -- 이모지 유니코드 또는 이름 (예: '👍', ':thumbs_up:')
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- 같은 사용자가 같은 메시지에 같은 이모지를 중복으로 추가하는 것을 방지
    UNIQUE(message_id, user_id, emoji)
);

-- 인덱스 생성
CREATE INDEX message_reactions_message_id_idx ON public.message_reactions(message_id);
CREATE INDEX message_reactions_user_id_idx ON public.message_reactions(user_id);

-- =============================================================================
-- 4. content_blocks 테이블 (Notion 스타일 블록 기반 콘텐츠)
-- =============================================================================

-- 블록 타입 enum 정의
CREATE TYPE block_type AS ENUM (
    'paragraph',
    'heading1', 'heading2', 'heading3',
    'bulleted_list', 'numbered_list',
    'todo', 'toggle',
    'quote', 'code',
    'callout', 'divider',
    'image', 'file',
    'table', 'table_row'
);

CREATE TABLE public.content_blocks (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    parent_id UUID REFERENCES public.content_blocks(id) ON DELETE CASCADE, -- 중첩 블록 지원
    
    -- 블록 메타데이터
    type block_type NOT NULL,
    order_index INTEGER NOT NULL DEFAULT 0, -- 블록 순서
    
    -- 콘텐츠 데이터
    content JSONB NOT NULL DEFAULT '{}'::jsonb, -- 블록별 콘텐츠 및 설정
    properties JSONB DEFAULT '{}'::jsonb, -- 추가 속성 (색상, 스타일 등)
    
    -- 편집 관련
    created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
    last_edited_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    
    -- 메타데이터
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 인덱스 생성
CREATE INDEX content_blocks_workspace_id_idx ON public.content_blocks(workspace_id);
CREATE INDEX content_blocks_parent_id_idx ON public.content_blocks(parent_id);
CREATE INDEX content_blocks_type_idx ON public.content_blocks(type);
CREATE INDEX content_blocks_order_idx ON public.content_blocks(workspace_id, parent_id, order_index);

-- =============================================================================
-- 5. content_comments 테이블 (콘텐츠 댓글)
-- =============================================================================

CREATE TABLE public.content_comments (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    block_id UUID NOT NULL REFERENCES public.content_blocks(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    parent_comment_id UUID REFERENCES public.content_comments(id) ON DELETE CASCADE, -- 대댓글 지원
    
    -- 댓글 내용
    content TEXT NOT NULL,
    content_formatted JSONB, -- 서식이 있는 댓글 (선택적)
    
    -- 상태
    is_resolved BOOLEAN DEFAULT FALSE,
    resolved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    resolved_at TIMESTAMP WITH TIME ZONE,
    
    -- 메타데이터
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 인덱스 생성
CREATE INDEX content_comments_block_id_idx ON public.content_comments(block_id);
CREATE INDEX content_comments_user_id_idx ON public.content_comments(user_id);
CREATE INDEX content_comments_parent_comment_id_idx ON public.content_comments(parent_comment_id);
CREATE INDEX content_comments_is_resolved_idx ON public.content_comments(is_resolved);

-- =============================================================================
-- 6. workspace_messages 테이블 확장 (파일 첨부 지원)
-- =============================================================================

-- attachments 컬럼 추가 (JSONB 배열로 파일 정보 저장)
ALTER TABLE public.workspace_messages 
ADD COLUMN attachments JSONB DEFAULT '[]'::jsonb;

-- =============================================================================
-- 7. RLS (Row Level Security) 정책 설정
-- =============================================================================

-- 기존 project_* 정책 삭제
DROP POLICY IF EXISTS "Users can view project members for projects they have access to" ON public.workspace_members;
DROP POLICY IF EXISTS "Project owners can manage members" ON public.workspace_members;
DROP POLICY IF EXISTS "Users can view messages for projects they are members of" ON public.workspace_messages;
DROP POLICY IF EXISTS "Users can send messages to projects they are members of" ON public.workspace_messages;

-- 새로운 테이블들 RLS 활성화
ALTER TABLE public.message_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_comments ENABLE ROW LEVEL SECURITY;

-- workspace_members 정책 재생성
CREATE POLICY "Users can view workspace members for workspaces they have access to" ON public.workspace_members
    FOR SELECT USING (
        auth.uid() IN (
            SELECT owner_id FROM public.workspaces WHERE id = workspace_id
        ) OR
        auth.uid() IN (
            SELECT user_id FROM public.workspace_members WHERE workspace_id = workspace_members.workspace_id
        )
    );

CREATE POLICY "Workspace owners can manage members" ON public.workspace_members
    FOR ALL USING (
        auth.uid() IN (
            SELECT owner_id FROM public.workspaces WHERE id = workspace_id
        )
    );

-- workspace_messages 정책 재생성
CREATE POLICY "Users can view messages for workspaces they are members of" ON public.workspace_messages
    FOR SELECT USING (
        auth.uid() IN (
            SELECT owner_id FROM public.workspaces WHERE id = workspace_id
        ) OR
        auth.uid() IN (
            SELECT user_id FROM public.workspace_members WHERE workspace_id = workspace_messages.workspace_id
        )
    );

CREATE POLICY "Users can send messages to workspaces they are members of" ON public.workspace_messages
    FOR INSERT WITH CHECK (
        auth.uid() = user_id AND
        (auth.uid() IN (
            SELECT owner_id FROM public.workspaces WHERE id = workspace_id
        ) OR
        auth.uid() IN (
            SELECT user_id FROM public.workspace_members WHERE workspace_id = workspace_messages.workspace_id
        ))
    );

-- message_reactions 정책
CREATE POLICY "Users can view reactions for messages they can see" ON public.message_reactions
    FOR SELECT USING (
        message_id IN (
            SELECT id FROM public.workspace_messages 
            WHERE workspace_id IN (
                SELECT id FROM public.workspaces 
                WHERE auth.uid() = owner_id OR 
                      auth.uid() IN (
                          SELECT user_id FROM public.workspace_members 
                          WHERE workspace_id = workspaces.id
                      )
            )
        )
    );

CREATE POLICY "Users can add reactions to messages they can see" ON public.message_reactions
    FOR INSERT WITH CHECK (
        auth.uid() = user_id AND
        message_id IN (
            SELECT id FROM public.workspace_messages 
            WHERE workspace_id IN (
                SELECT id FROM public.workspaces 
                WHERE auth.uid() = owner_id OR 
                      auth.uid() IN (
                          SELECT user_id FROM public.workspace_members 
                          WHERE workspace_id = workspaces.id
                      )
            )
        )
    );

CREATE POLICY "Users can remove their own reactions" ON public.message_reactions
    FOR DELETE USING (auth.uid() = user_id);

-- content_blocks 정책
CREATE POLICY "Users can view content blocks for workspaces they have access to" ON public.content_blocks
    FOR SELECT USING (
        workspace_id IN (
            SELECT id FROM public.workspaces 
            WHERE auth.uid() = owner_id OR 
                  auth.uid() IN (
                      SELECT user_id FROM public.workspace_members 
                      WHERE workspace_id = workspaces.id
                  )
        )
    );

CREATE POLICY "Users can create content blocks in workspaces they have access to" ON public.content_blocks
    FOR INSERT WITH CHECK (
        auth.uid() = created_by AND
        workspace_id IN (
            SELECT id FROM public.workspaces 
            WHERE auth.uid() = owner_id OR 
                  auth.uid() IN (
                      SELECT user_id FROM public.workspace_members 
                      WHERE workspace_id = workspaces.id
                  )
        )
    );

CREATE POLICY "Users can update content blocks they created or in workspaces they own" ON public.content_blocks
    FOR UPDATE USING (
        auth.uid() = created_by OR
        workspace_id IN (
            SELECT id FROM public.workspaces 
            WHERE auth.uid() = owner_id
        )
    );

CREATE POLICY "Users can delete content blocks they created or in workspaces they own" ON public.content_blocks
    FOR DELETE USING (
        auth.uid() = created_by OR
        workspace_id IN (
            SELECT id FROM public.workspaces 
            WHERE auth.uid() = owner_id
        )
    );

-- content_comments 정책
CREATE POLICY "Users can view comments for blocks they can access" ON public.content_comments
    FOR SELECT USING (
        block_id IN (
            SELECT id FROM public.content_blocks 
            WHERE workspace_id IN (
                SELECT id FROM public.workspaces 
                WHERE auth.uid() = owner_id OR 
                      auth.uid() IN (
                          SELECT user_id FROM public.workspace_members 
                          WHERE workspace_id = workspaces.id
                      )
            )
        )
    );

CREATE POLICY "Users can create comments for blocks they can access" ON public.content_comments
    FOR INSERT WITH CHECK (
        auth.uid() = user_id AND
        block_id IN (
            SELECT id FROM public.content_blocks 
            WHERE workspace_id IN (
                SELECT id FROM public.workspaces 
                WHERE auth.uid() = owner_id OR 
                      auth.uid() IN (
                          SELECT user_id FROM public.workspace_members 
                          WHERE workspace_id = workspaces.id
                      )
            )
        )
    );

CREATE POLICY "Users can update their own comments" ON public.content_comments
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own comments or workspace owners can delete any comment" ON public.content_comments
    FOR DELETE USING (
        auth.uid() = user_id OR
        EXISTS (
            SELECT 1 FROM public.content_blocks cb
            JOIN public.workspaces w ON cb.workspace_id = w.id
            WHERE cb.id = content_comments.block_id 
            AND w.owner_id = auth.uid()
        )
    );

-- =============================================================================
-- 8. 트리거 설정
-- =============================================================================

-- updated_at 자동 업데이트 트리거 추가
CREATE TRIGGER update_content_blocks_updated_at 
    BEFORE UPDATE ON public.content_blocks
    FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

CREATE TRIGGER update_content_comments_updated_at 
    BEFORE UPDATE ON public.content_comments
    FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

-- workspace_messages updated_at 트리거 재생성
DROP TRIGGER IF EXISTS update_project_messages_updated_at ON public.workspace_messages;
CREATE TRIGGER update_workspace_messages_updated_at 
    BEFORE UPDATE ON public.workspace_messages
    FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

-- =============================================================================
-- 9. 유용한 함수들
-- =============================================================================

-- 워크스페이스의 블록 수 가져오기
CREATE OR REPLACE FUNCTION get_workspace_block_count(workspace_uuid UUID)
RETURNS INTEGER AS $$
BEGIN
    RETURN (
        SELECT COUNT(*)
        FROM public.content_blocks
        WHERE workspace_id = workspace_uuid
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 메시지의 반응 요약 가져오기
CREATE OR REPLACE FUNCTION get_message_reaction_summary(message_uuid UUID)
RETURNS JSONB AS $$
BEGIN
    RETURN (
        SELECT COALESCE(
            jsonb_object_agg(
                emoji,
                jsonb_build_object(
                    'count', count,
                    'users', user_ids
                )
            ),
            '{}'::jsonb
        )
        FROM (
            SELECT 
                emoji,
                COUNT(*)::INTEGER as count,
                jsonb_agg(user_id) as user_ids
            FROM public.message_reactions
            WHERE message_id = message_uuid
            GROUP BY emoji
        ) reactions
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================================================
-- 스키마 변경 완료
-- =============================================================================

COMMENT ON SCHEMA public IS 'Workly application database schema for Supabase v4.0 - Notion-Slack Integration with Workspace naming';

-- 변경사항 요약:
-- 1. project_members -> workspace_members 테이블 이름 변경
-- 2. project_messages -> workspace_messages 테이블 이름 변경
-- 3. project_id -> workspace_id 컬럼 이름 변경
-- 4. workspace_type enum 및 workspaces.type 컬럼 추가
-- 5. message_reactions 테이블 생성 (메시지 반응/이모지)
-- 6. content_blocks 테이블 생성 (Notion 스타일 블록 기반 콘텐츠)
-- 7. content_comments 테이블 생성 (콘텐츠 댓글)
-- 8. workspace_messages.attachments 컬럼 추가 (파일 첨부)
-- 9. 모든 테이블에 대한 일관된 workspace 기반 RLS 정책 설정
-- 10. 유용한 헬퍼 함수들 추가