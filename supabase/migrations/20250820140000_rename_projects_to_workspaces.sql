-- Workly 데이터베이스 스키마 변경: projects → workspaces
-- 버전: 3.0 (2025-08-20)
-- 모든 projects 관련 요소를 workspaces로 전환

-- =============================================================================
-- 1. enum 타입 이름 변경
-- =============================================================================

-- project_status → workspace_status
ALTER TYPE project_status RENAME TO workspace_status;

-- project_priority → workspace_priority  
ALTER TYPE project_priority RENAME TO workspace_priority;

-- project_visibility → workspace_visibility
ALTER TYPE project_visibility RENAME TO workspace_visibility;

-- =============================================================================
-- 2. 테이블 이름 변경
-- =============================================================================

-- projects → workspaces
ALTER TABLE public.projects RENAME TO workspaces;

-- project_members → workspace_members
ALTER TABLE public.project_members RENAME TO workspace_members;

-- project_messages → workspace_messages
ALTER TABLE public.project_messages RENAME TO workspace_messages;

-- =============================================================================
-- 3. 컬럼 이름 변경
-- =============================================================================

-- tasks 테이블의 project_id → workspace_id
ALTER TABLE public.tasks RENAME COLUMN project_id TO workspace_id;

-- workspace_members 테이블의 project_id → workspace_id
ALTER TABLE public.workspace_members RENAME COLUMN project_id TO workspace_id;

-- workspace_messages 테이블의 project_id → workspace_id
ALTER TABLE public.workspace_messages RENAME COLUMN project_id TO workspace_id;

-- =============================================================================
-- 4. 외래 키 제약 조건 업데이트
-- =============================================================================

-- tasks 테이블의 외래 키 업데이트
ALTER TABLE public.tasks DROP CONSTRAINT IF EXISTS tasks_project_id_fkey;
ALTER TABLE public.tasks ADD CONSTRAINT tasks_workspace_id_fkey 
    FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE CASCADE;

-- workspace_members 테이블의 외래 키 업데이트
ALTER TABLE public.workspace_members DROP CONSTRAINT IF EXISTS project_members_project_id_fkey;
ALTER TABLE public.workspace_members ADD CONSTRAINT workspace_members_workspace_id_fkey 
    FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE CASCADE;

-- workspace_messages 테이블의 외래 키 업데이트
ALTER TABLE public.workspace_messages DROP CONSTRAINT IF EXISTS project_messages_project_id_fkey;
ALTER TABLE public.workspace_messages ADD CONSTRAINT workspace_messages_workspace_id_fkey 
    FOREIGN KEY (workspace_id) REFERENCES public.workspaces(id) ON DELETE CASCADE;

-- =============================================================================
-- 5. 인덱스 이름 변경
-- =============================================================================

-- workspaces 관련 인덱스
DROP INDEX IF EXISTS projects_owner_id_idx;
CREATE INDEX workspaces_owner_id_idx ON public.workspaces(owner_id);

DROP INDEX IF EXISTS projects_status_idx;
CREATE INDEX workspaces_status_idx ON public.workspaces(status);

DROP INDEX IF EXISTS projects_visibility_idx;
CREATE INDEX workspaces_visibility_idx ON public.workspaces(visibility);

-- tasks 관련 인덱스 (project_id → workspace_id)
DROP INDEX IF EXISTS tasks_project_id_idx;
CREATE INDEX tasks_workspace_id_idx ON public.tasks(workspace_id);

-- workspace_members 관련 인덱스
DROP INDEX IF EXISTS project_members_project_id_idx;
CREATE INDEX workspace_members_workspace_id_idx ON public.workspace_members(workspace_id);

DROP INDEX IF EXISTS project_members_user_id_idx;
CREATE INDEX workspace_members_user_id_idx ON public.workspace_members(user_id);

-- workspace_messages 관련 인덱스  
DROP INDEX IF EXISTS project_messages_project_id_idx;
CREATE INDEX workspace_messages_workspace_id_idx ON public.workspace_messages(workspace_id);

DROP INDEX IF EXISTS project_messages_created_at_idx;
CREATE INDEX workspace_messages_created_at_idx ON public.workspace_messages(created_at);

-- =============================================================================
-- 6. RLS 정책 재생성
-- =============================================================================

-- Workspaces 정책 (기존 projects 정책 삭제 후 재생성)
DROP POLICY IF EXISTS "Users can view projects they own or are members of" ON public.workspaces;
DROP POLICY IF EXISTS "Users can create projects" ON public.workspaces;
DROP POLICY IF EXISTS "Project owners can update their projects" ON public.workspaces;
DROP POLICY IF EXISTS "Project owners can delete their projects" ON public.workspaces;

CREATE POLICY "Users can view workspaces they own or are members of" ON public.workspaces
    FOR SELECT USING (
        auth.uid() = owner_id OR 
        auth.uid() IN (
            SELECT user_id FROM public.workspace_members 
            WHERE workspace_id = workspaces.id
        ) OR
        visibility = 'public'
    );

CREATE POLICY "Users can create workspaces" ON public.workspaces
    FOR INSERT WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Workspace owners can update their workspaces" ON public.workspaces
    FOR UPDATE USING (auth.uid() = owner_id);

CREATE POLICY "Workspace owners can delete their workspaces" ON public.workspaces
    FOR DELETE USING (auth.uid() = owner_id);

-- Workspace Members 정책
DROP POLICY IF EXISTS "Users can view project members for projects they have access to" ON public.workspace_members;
DROP POLICY IF EXISTS "Project owners can manage members" ON public.workspace_members;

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

-- Tasks 정책 (project_id → workspace_id 반영)
DROP POLICY IF EXISTS "Users can view tasks assigned to them or created by them" ON public.tasks;
DROP POLICY IF EXISTS "Users can create tasks" ON public.tasks;
DROP POLICY IF EXISTS "Users can update tasks they created or are assigned to" ON public.tasks;
DROP POLICY IF EXISTS "Users can delete tasks they created" ON public.tasks;

CREATE POLICY "Users can view tasks assigned to them or created by them" ON public.tasks
    FOR SELECT USING (
        auth.uid() = assignee_id OR 
        auth.uid() = reporter_id OR
        auth.uid() IN (
            SELECT owner_id FROM public.workspaces WHERE id = workspace_id
        ) OR
        auth.uid() IN (
            SELECT user_id FROM public.workspace_members WHERE workspace_id = tasks.workspace_id
        )
    );

CREATE POLICY "Users can create tasks" ON public.tasks
    FOR INSERT WITH CHECK (
        auth.uid() = reporter_id AND
        (workspace_id IS NULL OR 
         auth.uid() IN (
           SELECT owner_id FROM public.workspaces WHERE id = workspace_id
         ) OR
         auth.uid() IN (
           SELECT user_id FROM public.workspace_members WHERE workspace_id = tasks.workspace_id
         ))
    );

CREATE POLICY "Users can update tasks they created or are assigned to" ON public.tasks
    FOR UPDATE USING (
        auth.uid() = assignee_id OR 
        auth.uid() = reporter_id OR
        auth.uid() IN (
            SELECT owner_id FROM public.workspaces WHERE id = workspace_id
        )
    );

CREATE POLICY "Users can delete tasks they created" ON public.tasks
    FOR DELETE USING (
        auth.uid() = reporter_id OR
        auth.uid() IN (
            SELECT owner_id FROM public.workspaces WHERE id = workspace_id
        )
    );

-- Workspace Messages 정책
DROP POLICY IF EXISTS "Users can view messages for projects they are members of" ON public.workspace_messages;
DROP POLICY IF EXISTS "Users can send messages to projects they are members of" ON public.workspace_messages;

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

-- =============================================================================
-- 7. 함수 업데이트
-- =============================================================================

-- 워크스페이스 진행률 업데이트 함수 (기존 update_project_progress 함수 대체)
DROP FUNCTION IF EXISTS update_project_progress();

CREATE OR REPLACE FUNCTION update_workspace_progress()
RETURNS TRIGGER AS $$
DECLARE
    workspace_uuid UUID;
    total_tasks INTEGER;
    completed_tasks INTEGER;
    new_progress INTEGER;
BEGIN
    -- 변경된 업무의 워크스페이스 ID 가져오기
    workspace_uuid := COALESCE(NEW.workspace_id, OLD.workspace_id);
    
    IF workspace_uuid IS NOT NULL THEN
        -- 워크스페이스의 총 업무 수와 완료된 업무 수 계산
        SELECT COUNT(*), COUNT(*) FILTER (WHERE status = 'completed')
        INTO total_tasks, completed_tasks
        FROM public.tasks
        WHERE workspace_id = workspace_uuid;
        
        -- 진행률 계산 (0~100)
        IF total_tasks > 0 THEN
            new_progress := ROUND((completed_tasks::DECIMAL / total_tasks) * 100);
        ELSE
            new_progress := 0;
        END IF;
        
        -- 워크스페이스 진행률 업데이트
        UPDATE public.workspaces
        SET progress = new_progress,
            updated_at = NOW()
        WHERE id = workspace_uuid;
    END IF;
    
    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- =============================================================================
-- 8. 트리거 업데이트
-- =============================================================================

-- 기존 프로젝트 진행률 트리거 삭제
DROP TRIGGER IF EXISTS update_project_progress_trigger ON public.tasks;

-- 새로운 워크스페이스 진행률 트리거 생성
CREATE TRIGGER update_workspace_progress_trigger
    AFTER INSERT OR UPDATE OR DELETE ON public.tasks
    FOR EACH ROW EXECUTE PROCEDURE update_workspace_progress();

-- updated_at 트리거 추가 (워크스페이스 관련)
DROP TRIGGER IF EXISTS update_projects_updated_at ON public.workspaces;
CREATE TRIGGER update_workspaces_updated_at BEFORE UPDATE ON public.workspaces
    FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

DROP TRIGGER IF EXISTS update_project_messages_updated_at ON public.workspace_messages;
CREATE TRIGGER update_workspace_messages_updated_at BEFORE UPDATE ON public.workspace_messages
    FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

-- =============================================================================
-- 9. 컬럼 권한 설정 (필요시 추가 설정)
-- =============================================================================

-- 기본 JSONB 필드 내 'project' 관련 내용도 'workspace'로 변경
UPDATE public.workspaces 
SET settings = jsonb_set(
    settings,
    '{workflowStages}',
    settings->'workflowStages'
)
WHERE settings ? 'workflowStages';

-- =============================================================================
-- 스키마 변경 완료
-- =============================================================================

COMMENT ON SCHEMA public IS 'Workly application database schema for Supabase v3.0 - Projects renamed to Workspaces';

-- 변경사항 요약:
-- 1. projects → workspaces 테이블 이름 변경
-- 2. project_members → workspace_members 테이블 이름 변경  
-- 3. project_messages → workspace_messages 테이블 이름 변경
-- 4. 모든 project_id 컬럼을 workspace_id로 변경
-- 5. enum 타입들 이름 변경
-- 6. 인덱스, 제약조건, RLS 정책 모두 업데이트
-- 7. 트리거와 함수 이름 및 로직 업데이트