-- Remove work type field and enum
-- 워크의 타입 필드를 제거하고 태그만으로 분류하는 간결함 유지
-- 날짜: 2025-08-20

-- 1. works 테이블에서 type 컬럼 제거
ALTER TABLE public.works DROP COLUMN IF EXISTS type;

-- 2. work_type enum 타입 제거
DROP TYPE IF EXISTS work_type CASCADE;

-- 3. tasks 뷰도 업데이트 (호환성을 위해)
DROP VIEW IF EXISTS public.tasks;

-- 새로운 tasks 뷰 생성 (type 필드 제거)
CREATE VIEW public.tasks AS 
SELECT 
  id, title, description, description_markdown,
  status::text::task_status AS status,
  priority::text::task_priority AS priority,
  due_date, start_date, completed_at,
  project_id, goal_id, 
  parent_work_id AS parent_task_id,
  assignee_id, reporter_id,
  estimated_hours, actual_hours, estimated_time_minutes, logged_time_minutes,
  progress, workflow_stage_id,
  tags, custom_fields, checklist, relationships, wiki_references,
  created_at, updated_at
FROM public.works;

-- VIEW에 대한 RLS 정책 재설정
ALTER VIEW public.tasks SET (security_invoker = true);

COMMENT ON TABLE public.works IS 'Workly 워크 테이블 - 타입 필드 제거하고 태그만으로 분류';
COMMENT ON VIEW public.tasks IS '호환성을 위한 tasks 뷰 - type 필드 제거됨';