'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { Work, WorkStatus, WorkPriority, UpdateWorkDto } from '@/types/work.types';
import MainContainer from '@/components/layout/MainContainer';

interface WorkDetailPageProps {
  workId: string;
}

/**
 * 워크카드 상세페이지 컴포넌트
 * - 상단: 속성 편집 섹션 (제목, 상태, 우선순위, 마감일, 태그)  
 * - 중앙: 노션 스타일 마크다운 에디터
 * - 워클리 디자인 시스템의 간결함 유지
 */
export function WorkDetailPage({ workId }: WorkDetailPageProps) {
  const router = useRouter();
  const [work, setWork] = useState<Work | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [editorContent, setEditorContent] = useState<any>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);

  // 워크 데이터 로드
  useEffect(() => {
    const loadWork = async () => {
      try {
        setIsLoading(true);
        console.log('워크 데이터 로드 시작:', workId);
        
        const response = await fetch(`/api/works/${workId}`);
        console.log('API 응답 상태:', response.status, response.statusText);
        
        if (!response.ok) {
          // 응답 텍스트를 먼저 확인하고 JSON 파싱 시도
          const responseText = await response.text();
          console.error('API 오류 - 응답 본문:', responseText);
          
          let errorData: any = {};
          let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
          
          if (responseText) {
            try {
              errorData = JSON.parse(responseText);
              errorMessage = errorData.error || errorMessage;
            } catch (parseError) {
              console.error('JSON 파싱 실패:', parseError);
              errorMessage = `서버 오류 (${response.status}): ${responseText.substring(0, 100)}`;
            }
          }
          
          console.error('API 오류 응답:', {
            status: response.status,
            statusText: response.statusText,
            responseText: responseText.substring(0, 200),
            parsedError: errorData,
            finalMessage: errorMessage
          });
          
          // 401 오류의 경우 특별 처리
          if (response.status === 401) {
            errorMessage = '로그인이 만료되었습니다. 다시 로그인해 주세요.';
          }
          
          throw new Error(errorMessage);
        }

        const responseData = await response.json();
        console.log('워크 데이터 로드 성공:', responseData);
        
        if (!responseData.data) {
          throw new Error('워크 데이터가 응답에 포함되지 않았습니다.');
        }
        
        setWork(responseData.data);
        // editor content 설정 (JSON 형태로 저장된 경우 파싱, 아니면 빈 문서)
        try {
          const content = responseData.data.descriptionMarkdown || responseData.data.description;
          if (content) {
            // 기존 마크다운이나 텍스트를 JSON으로 변환
            setEditorContent({
              type: 'doc',
              content: [
                {
                  type: 'paragraph',
                  content: [{ type: 'text', text: content }]
                }
              ]
            });
          }
        } catch (error) {
          console.warn('콘텐츠 파싱 오류:', error);
          setEditorContent(null);
        }
        
      } catch (error) {
        console.error('워크 로드 오류:', error);
        
        // 사용자에게 구체적인 오류 메시지 표시
        if (error instanceof Error) {
          // TODO: 실제 토스트 알림으로 교체
          alert(`오류: ${error.message}`);
        }
      } finally {
        setIsLoading(false);
      }
    };

    if (workId && workId !== 'undefined' && workId !== 'null') {
      loadWork();
    } else {
      console.error('유효하지 않은 workId:', workId);
      setIsLoading(false);
    }
  }, [workId]);

  // 외부 클릭 시 메뉴 닫기
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (showMoreMenu) {
        setShowMoreMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showMoreMenu]);

  // 워크 업데이트
  const handleUpdateWork = async (updates: UpdateWorkDto) => {
    if (!work) return;

    try {
      setIsSaving(true);
      
      const response = await fetch(`/api/works/${work.id}`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          ...updates,
          // editor 내용을 JSON으로 저장
          descriptionMarkdown: JSON.stringify(editorContent)
        })
      });

      if (!response.ok) {
        throw new Error('업데이트에 실패했습니다.');
      }

      const { data } = await response.json();
      setWork(data);
      setHasChanges(false);

    } catch (error) {
      console.error('워크 업데이트 오류:', error);
      // TODO: 에러 토스트 표시
    } finally {
      setIsSaving(false);
    }
  };

  // 뒤로가기
  const handleGoBack = () => {
    if (hasChanges) {
      // TODO: 변경사항 저장 확인 모달
    }
    router.back();
  };

  // 워크 삭제
  const handleDeleteWork = async () => {
    if (!work) return;
    
    try {
      setIsDeleting(true);
      
      const response = await fetch(`/api/works/${work.id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || '삭제에 실패했습니다.');
      }

      // 삭제 성공 시 메인 페이지로 리다이렉트
      router.push('/');
      
    } catch (error) {
      console.error('워크 삭제 오류:', error);
      alert(error instanceof Error ? error.message : '워크 삭제 중 오류가 발생했습니다.');
    } finally {
      setIsDeleting(false);
      setShowDeleteModal(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">워크를 불러오는 중...</p>
        </div>
      </div>
    );
  }

  if (!work && !isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-6">
          <div className="mb-4">
            <svg className="mx-auto h-16 w-16 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">워크를 찾을 수 없습니다</h2>
          <p className="text-gray-600 mb-4">
            요청하신 워크 ID: <code className="bg-gray-100 px-2 py-1 rounded text-sm">{workId}</code>
          </p>
          <p className="text-sm text-gray-500 mb-6">
            워크가 삭제되었거나 접근 권한이 없을 수 있습니다.
          </p>
          <button 
            onClick={handleGoBack}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            워크 목록으로 돌아가기
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50/50">
      {/* 헤더 - 뒤로가기 및 저장 버튼 */}
      <div className="bg-white/95 backdrop-blur-sm border-b border-gray-100 sticky top-0 z-10">
        <MainContainer className="py-5 flex items-center justify-between">
          <button
            onClick={handleGoBack}
            className="flex items-center gap-2 text-gray-600 hover:text-gray-900 hover:bg-gray-50 px-3 py-2 rounded-lg transition-all"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            뒤로가기
          </button>

          <div className="flex items-center gap-4">
            {hasChanges && (
              <span className="text-sm text-amber-600 bg-amber-50 px-3 py-1 rounded-full">저장되지 않은 변경사항</span>
            )}
            
            <button
              onClick={() => handleUpdateWork({})}
              disabled={!hasChanges || isSaving}
              className={`
                px-5 py-2.5 rounded-xl font-medium transition-all
                ${hasChanges && !isSaving
                  ? 'bg-blue-600 text-white hover:bg-blue-700 shadow-sm'
                  : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                }
              `}
            >
              {isSaving ? '저장 중...' : '저장하기'}
            </button>

            {/* 더보기 메뉴 */}
            <div className="relative">
              <button
                onClick={() => setShowMoreMenu(!showMoreMenu)}
                className="p-2.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                aria-label="더보기 메뉴"
              >
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z"/>
                </svg>
              </button>

              {showMoreMenu && (
                <>
                  <div 
                    className="fixed inset-0 z-10" 
                    onClick={() => setShowMoreMenu(false)}
                  />
                  <div className="absolute right-0 top-full mt-2 w-48 bg-white rounded-xl shadow-lg border border-gray-100 z-20 py-2">
                    <button
                      onClick={() => {
                        setShowDeleteModal(true);
                        setShowMoreMenu(false);
                      }}
                      className="w-full text-left px-4 py-3 text-sm text-red-600 hover:bg-red-50 transition-colors flex items-center gap-2"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                      삭제하기
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </MainContainer>
      </div>

      {/* 메인 컨텐츠 */}
      <MainContainer className="py-10">
        {/* 속성 편집 섹션 - 노션 스타일 */}
        {work && (
          <WorkDetailHeader 
            work={work}
            onUpdate={handleUpdateWork}
            onHasChanges={setHasChanges}
          />
        )}

        {/* 심플 에디터 섹션 */}  
        <div className="mt-10 bg-white rounded-xl border border-gray-100 min-h-[600px] p-6">
          <textarea
            value={editorContent?.content?.[0]?.content?.[0]?.text || typeof editorContent === 'string' ? editorContent : ''}
            onChange={(e) => {
              setEditorContent(e.target.value);
              setHasChanges(true);
            }}
            placeholder="여기에 업무 내용을 작성하세요..."
            className="w-full h-[550px] resize-none outline-none text-gray-800 leading-relaxed"
          />
        </div>
      </MainContainer>

      {/* 삭제 확인 모달 */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                </svg>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">워크 삭제</h3>
                <p className="text-sm text-gray-600">이 작업은 되돌릴 수 없습니다</p>
              </div>
            </div>

            <div className="mb-6">
              <p className="text-gray-700">
                정말로 <strong>"{work?.title}"</strong> 워크를 삭제하시겠습니까?
              </p>
              <p className="text-sm text-gray-500 mt-2">
                모든 데이터와 노트가 영구적으로 삭제됩니다.
              </p>
            </div>

            <div className="flex items-center gap-3 justify-end">
              <button
                onClick={() => setShowDeleteModal(false)}
                disabled={isDeleting}
                className="px-4 py-2.5 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg font-medium transition-colors disabled:opacity-50"
              >
                취소
              </button>
              <button
                onClick={handleDeleteWork}
                disabled={isDeleting}
                className="px-4 py-2.5 bg-red-600 text-white hover:bg-red-700 rounded-lg font-medium transition-colors disabled:opacity-50 flex items-center gap-2"
              >
                {isDeleting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    삭제 중...
                  </>
                ) : (
                  '삭제하기'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * 워크 속성 편집 헤더 컴포넌트
 * - 인라인 편집 가능한 제목
 * - 드롭다운으로 상태, 우선순위 변경
 * - 날짜 픽커, 태그 에디터
 */
interface WorkDetailHeaderProps {
  work: Work;
  onUpdate: (updates: UpdateWorkDto) => void;
  onHasChanges: (hasChanges: boolean) => void;
}

function WorkDetailHeader({ work, onUpdate, onHasChanges }: WorkDetailHeaderProps) {
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [title, setTitle] = useState(work.title);

  const handleTitleSave = () => {
    if (title.trim() !== work.title) {
      onUpdate({ title: title.trim() });
    }
    setIsEditingTitle(false);
  };

  return (
    <div className="bg-white rounded-xl border border-gray-100 p-6 space-y-8">
      {/* 제목 섹션 */}
      <div className="space-y-1">
        {isEditingTitle ? (
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={handleTitleSave}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleTitleSave();
              if (e.key === 'Escape') {
                setTitle(work.title);
                setIsEditingTitle(false);
              }
            }}
            className="text-3xl font-semibold text-gray-900 w-full border-none outline-none bg-transparent resize-none"
            placeholder="워크 제목을 입력하세요"
            autoFocus
          />
        ) : (
          <h1
            onClick={() => setIsEditingTitle(true)}
            className="text-3xl font-semibold text-gray-900 cursor-pointer hover:bg-gray-50/50 rounded-lg px-3 py-2 -mx-3 -my-2 transition-colors"
          >
            {work.title}
          </h1>
        )}
      </div>

      {/* 디스크립션 에디터 */}
      <div className="border-b border-gray-50 pb-8">
        <PropertyDescriptionEditor
          label="설명"
          description={work.description || ''}
          onChange={(description) => onUpdate({ description })}
        />
      </div>

      {/* 속성 그리드 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {/* 상태 */}
        <PropertySelector
          label="상태"
          value={work.status}
          options={[
            { value: 'todo', label: 'Todo', color: 'bg-gray-100 text-gray-800' },
            { value: 'on-hold', label: 'On Hold', color: 'bg-amber-100 text-amber-800' },
            { value: 'completed', label: 'Completed', color: 'bg-emerald-100 text-emerald-800' }
          ]}
          onChange={(status) => onUpdate({ status: status as WorkStatus })}
        />

        {/* 우선순위 */}
        <PropertySelector
          label="우선순위"
          value={work.priority}
          options={[
            { value: 'low', label: 'Low', color: 'bg-gray-100 text-gray-800' },
            { value: 'medium', label: 'Medium', color: 'bg-blue-100 text-blue-800' },
            { value: 'high', label: 'High', color: 'bg-orange-100 text-orange-800' },
            { value: 'urgent', label: 'Urgent', color: 'bg-red-100 text-red-800' }
          ]}
          onChange={(priority) => onUpdate({ priority: priority as WorkPriority })}
        />

        {/* 마감일 */}
        <PropertyDatePicker
          label="마감일"
          value={work.dueDate}
          onChange={(dueDate) => onUpdate({ dueDate })}
        />

        {/* 담당자 */}
        <PropertyAssigneeSelector
          label="담당자"
          assigneeId={work.assigneeId}
          assignee={work.assignee}
          onChange={(assigneeId) => onUpdate({ assigneeId })}
        />

        {/* 워크스페이스 */}
        <PropertyWorkspaceSelector
          label="워크스페이스"
          workspaceId={work.workspaceId}
          workspace={work.workspace}
          onChange={(workspaceId) => onUpdate({ workspaceId })}
        />

      </div>

      {/* 태그 에디터 */}
      <div className="border-t border-gray-50 pt-8">
        <PropertyTagEditor
          label="태그"
          tags={work.tags || []}
          onChange={(tags) => onUpdate({ tags })}
        />
      </div>
    </div>
  );
}

/**
 * 범용 속성 선택 컴포넌트
 */
interface PropertySelectorProps {
  label: string;
  value: string;
  options: Array<{ value: string; label: string; color: string }>;
  onChange: (value: string) => void;
}

function PropertySelector({ label, value, options, onChange }: PropertySelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const currentOption = options.find(opt => opt.value === value);

  return (
    <div className="relative">
      <label className="block text-sm font-medium text-gray-600 mb-2">
        {label}
      </label>
      
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full text-left px-4 py-3 rounded-xl border border-gray-100 hover:border-gray-200 hover:bg-gray-50/50 transition-all flex items-center justify-between group"
      >
        <span className={`px-3 py-1.5 rounded-lg text-sm font-medium ${currentOption?.color || 'bg-gray-100 text-gray-800'}`}>
          {currentOption?.label || value}
        </span>
        <svg className="w-4 h-4 text-gray-400 group-hover:text-gray-600 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setIsOpen(false)} />
          <div className="absolute top-full mt-2 w-full bg-white rounded-xl shadow-lg border border-gray-100 z-20 py-2">
            {options.map((option) => (
              <button
                key={option.value}
                onClick={() => {
                  onChange(option.value);
                  setIsOpen(false);
                }}
                className="w-full text-left px-4 py-3 hover:bg-gray-50 transition-colors flex items-center"
              >
                <span className={`px-3 py-1.5 rounded-lg text-sm font-medium ${option.color}`}>
                  {option.label}
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/**
 * 날짜 선택 컴포넌트
 */
interface PropertyDatePickerProps {
  label: string;
  value?: string;
  onChange: (date?: string) => void;
}

function PropertyDatePicker({ label, value, onChange }: PropertyDatePickerProps) {
  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '날짜 없음';
    
    const date = new Date(dateStr);
    return date.toLocaleDateString('ko-KR', { 
      year: 'numeric',
      month: 'short', 
      day: 'numeric'
    });
  };

  return (
    <div>
      <label className="block text-sm font-medium text-gray-600 mb-2">
        {label}
      </label>
      
      <div className="flex items-center gap-3">
        <input
          type="date"
          value={value ? value.split('T')[0] : ''}
          onChange={(e) => onChange(e.target.value ? `${e.target.value}T00:00:00.000Z` : undefined)}
          className="flex-1 px-4 py-3 rounded-xl border border-gray-100 hover:border-gray-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all"
        />
        
        {value && (
          <button
            onClick={() => onChange(undefined)}
            className="p-3 text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded-xl transition-colors"
            title="날짜 제거"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>
      
      {value && (
        <p className="text-xs text-gray-500 mt-2">{formatDate(value)}</p>
      )}
    </div>
  );
}

/**
 * 태그 에디터 컴포넌트
 */
interface PropertyTagEditorProps {
  label: string;
  tags: string[];
  onChange: (tags: string[]) => void;
}

function PropertyTagEditor({ label, tags, onChange }: PropertyTagEditorProps) {
  const [inputValue, setInputValue] = useState('');
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [isComposing, setIsComposing] = useState(false);

  const handleAddTag = () => {
    const newTag = inputValue.trim();
    if (newTag && !tags.includes(newTag)) {
      onChange([...tags, newTag]);
      setInputValue('');
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    onChange(tags.filter(tag => tag !== tagToRemove));
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    // 한글 입력 중일 때는 Enter 처리하지 않음
    if (isComposing) return;
    
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      handleAddTag();
    } else if (e.key === 'Backspace' && inputValue === '' && tags.length > 0) {
      handleRemoveTag(tags[tags.length - 1]);
    }
  };

  const handleCompositionStart = () => {
    setIsComposing(true);
  };

  const handleCompositionEnd = () => {
    setIsComposing(false);
  };

  return (
    <div>
      <label className="block text-sm font-medium text-gray-600 mb-2">
        {label}
      </label>
      
      <div className={`
        flex flex-wrap items-center gap-2 p-4 rounded-xl border transition-all min-h-[52px]
        ${isInputFocused ? 'border-blue-500 bg-blue-50/30 ring-2 ring-blue-500/20' : 'border-gray-100 hover:border-gray-200'}
      `}>
        {tags.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 text-gray-800 text-sm rounded-lg hover:bg-gray-200 transition-colors"
          >
            {tag}
            <button
              onClick={() => handleRemoveTag(tag)}
              className="text-gray-500 hover:text-gray-700 transition-colors"
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </span>
        ))}
        
        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={handleKeyDown}
          onCompositionStart={handleCompositionStart}
          onCompositionEnd={handleCompositionEnd}
          onFocus={() => setIsInputFocused(true)}
          onBlur={() => {
            setIsInputFocused(false);
            // 한글 입력 중이 아닐 때만 태그 추가
            if (!isComposing && inputValue.trim()) {
              setTimeout(() => handleAddTag(), 100); // 약간의 지연으로 조합 완료 보장
            }
          }}
          placeholder={tags.length === 0 ? "태그를 입력하세요 (Enter 또는 쉼표로 구분)" : "태그 추가..."}
          className="flex-1 min-w-[140px] outline-none bg-transparent placeholder-gray-400 text-sm"
        />
      </div>
      
      <p className="text-xs text-gray-500 mt-2">
        Enter 키나 쉼표로 태그를 추가할 수 있습니다
      </p>
    </div>
  );
}

/**
 * 담당자 선택 컴포넌트
 * - 현재: 본인이 기본 담당자
 * - 추후: 다른 사람에게 위임 가능
 */
interface PropertyAssigneeSelectorProps {
  label: string;
  assigneeId?: string;
  assignee?: {
    id: string;
    name: string;
    email: string;
    avatar?: string;
  };
  onChange: (assigneeId?: string) => void;
}

function PropertyAssigneeSelector({ label, assigneeId, assignee, onChange }: PropertyAssigneeSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  
  // 현재는 본인만 표시 (추후 확장)
  const currentUser = assignee || {
    id: assigneeId || '',
    name: '나',
    email: '현재 사용자',
    avatar: undefined
  };

  return (
    <div className="relative">
      <label className="block text-sm font-medium text-gray-600 mb-2">
        {label}
      </label>
      
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full text-left px-4 py-3 rounded-xl border border-gray-100 hover:border-gray-200 hover:bg-gray-50/50 transition-all flex items-center justify-between group"
      >
        <div className="flex items-center gap-2.5">
          {/* 아바타 */}
          <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center">
            {currentUser.avatar ? (
              <img
                src={currentUser.avatar}
                alt={currentUser.name}
                className="w-6 h-6 rounded-full object-cover"
              />
            ) : (
              <span className="text-xs font-semibold text-blue-700">
                {currentUser.name.charAt(0).toUpperCase()}
              </span>
            )}
          </div>
          
          <div className="flex flex-col">
            <span className="text-sm font-medium text-gray-900">
              {currentUser.name}
            </span>
            {currentUser.email !== '현재 사용자' && (
              <span className="text-xs text-gray-500">
                {currentUser.email}
              </span>
            )}
          </div>
        </div>
        
        <svg className="w-4 h-4 text-gray-400 group-hover:text-gray-600 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* 추후 확장용 드롭다운 */}
      {isOpen && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setIsOpen(false)} />
          <div className="absolute top-full mt-2 w-full bg-white rounded-xl shadow-lg border border-gray-100 z-20 py-2">
            <div className="px-4 py-3 text-sm text-gray-500 border-b border-gray-100">
              담당자 위임 기능은 곧 추가됩니다
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="w-full text-left px-4 py-3 hover:bg-gray-50 transition-colors flex items-center gap-2.5"
            >
              <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center">
                <span className="text-xs font-semibold text-blue-700">
                  {currentUser.name.charAt(0).toUpperCase()}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-medium text-gray-900">
                  {currentUser.name} (현재)
                </span>
                <span className="text-xs text-gray-500">
                  담당자
                </span>
              </div>
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/**
 * 워크스페이스 선택 컴포넌트
 * - 현재: 선택사항 (없을 수 있음)
 * - 추후: 워크스페이스 기능 개발 예정
 */
interface PropertyWorkspaceSelectorProps {
  label: string;
  workspaceId?: string;
  workspace?: {
    id: string;
    name: string;
    description?: string;
  };
  onChange: (workspaceId?: string) => void;
}

function PropertyWorkspaceSelector({ label, workspaceId, workspace, onChange }: PropertyWorkspaceSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="relative">
      <label className="block text-sm font-medium text-gray-600 mb-2">
        {label}
      </label>
      
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full text-left px-4 py-3 rounded-xl border border-gray-100 hover:border-gray-200 hover:bg-gray-50/50 transition-all flex items-center justify-between group"
      >
        <div className="flex items-center gap-2.5">
          {workspace ? (
            <>
              {/* 워크스페이스 아이콘 */}
              <div className="w-6 h-6 rounded bg-gradient-to-br from-purple-100 to-blue-100 flex items-center justify-center">
                <svg className="w-3.5 h-3.5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-2m-2 0H9m10 0V9a2 2 0 00-2-2H9a2 2 0 00-2 2v10M9 21v-2a2 2 0 012-2h2a2 2 0 012 2v2M9 9h2v2H9V9z" />
                </svg>
              </div>
              
              <div className="flex flex-col">
                <span className="text-sm font-medium text-gray-900">
                  {workspace.name}
                </span>
                {workspace.description && (
                  <span className="text-xs text-gray-500 truncate">
                    {workspace.description}
                  </span>
                )}
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2.5">
              <div className="w-6 h-6 rounded bg-gray-100 flex items-center justify-center">
                <svg className="w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-2m-2 0H9m10 0V9a2 2 0 00-2-2H9a2 2 0 00-2 2v10M9 21v-2a2 2 0 012-2h2a2 2 0 012 2v2M9 9h2v2H9V9z" />
                </svg>
              </div>
              <span className="text-sm text-gray-500">
                워크스페이스 선택
              </span>
            </div>
          )}
        </div>
        
        <svg className="w-4 h-4 text-gray-400 group-hover:text-gray-600 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* 추후 확장용 드롭다운 */}
      {isOpen && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setIsOpen(false)} />
          <div className="absolute top-full mt-2 w-full bg-white rounded-xl shadow-lg border border-gray-100 z-20 py-2">
            <div className="px-4 py-3 text-sm text-gray-500 border-b border-gray-100">
              워크스페이스 기능은 곧 추가됩니다
            </div>
            
            {workspace ? (
              <button
                onClick={() => {
                  onChange(undefined);
                  setIsOpen(false);
                }}
                className="w-full text-left px-4 py-3 hover:bg-gray-50 transition-colors flex items-center gap-2.5"
              >
                <div className="w-6 h-6 rounded bg-gray-100 flex items-center justify-center">
                  <svg className="w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </div>
                <span className="text-sm text-gray-700">
                  워크스페이스 해제
                </span>
              </button>
            ) : (
              <div className="px-4 py-3 text-sm text-gray-400">
                연결할 워크스페이스가 없습니다
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

/**
 * 디스크립션 에디터 컴포넌트
 * - 멀티라인 텍스트 입력
 * - 자동 크기 조정
 * - 실시간 저장
 */
interface PropertyDescriptionEditorProps {
  label: string;
  description: string;
  onChange: (description: string) => void;
}

function PropertyDescriptionEditor({ label, description, onChange }: PropertyDescriptionEditorProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [localValue, setLocalValue] = useState(description);
  const [isFocused, setIsFocused] = useState(false);

  // description이 외부에서 변경될 때 로컬 상태 동기화
  React.useEffect(() => {
    setLocalValue(description);
  }, [description]);

  const handleSave = () => {
    if (localValue.trim() !== description) {
      onChange(localValue.trim());
    }
    setIsEditing(false);
  };

  const handleCancel = () => {
    setLocalValue(description);
    setIsEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      handleCancel();
    }
    // Ctrl/Cmd + Enter로 저장
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleSave();
    }
  };

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-gray-600">
        {label}
      </label>
      
      {isEditing ? (
        <div className="space-y-3">
          <textarea
            value={localValue}
            onChange={(e) => setLocalValue(e.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            placeholder="워크에 대한 간단한 설명을 입력하세요..."
            className={`
              w-full px-4 py-3 rounded-xl border transition-all resize-none
              ${isFocused ? 'border-blue-500 bg-blue-50/30 ring-2 ring-blue-500/20' : 'border-gray-200 hover:border-gray-300'}
              focus:outline-none
            `}
            rows={3}
            autoFocus
          />
          
          <div className="flex items-center gap-2 justify-end">
            <button
              onClick={handleCancel}
              className="px-3 py-1.5 text-sm text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors"
            >
              취소
            </button>
            <button
              onClick={handleSave}
              className="px-3 py-1.5 text-sm bg-blue-600 text-white hover:bg-blue-700 rounded-lg transition-colors"
            >
              저장
            </button>
          </div>
          
          <p className="text-xs text-gray-500">
            Ctrl+Enter로 저장, ESC로 취소
          </p>
        </div>
      ) : (
        <div
          onClick={() => setIsEditing(true)}
          className={`
            w-full px-4 py-3 rounded-xl border border-gray-100 hover:border-gray-200 hover:bg-gray-50/50 
            transition-all cursor-pointer min-h-[60px] flex items-start
            ${description ? 'text-gray-900' : 'text-gray-500'}
          `}
        >
          <div className="flex-1 py-1">
            {description ? (
              <div className="whitespace-pre-wrap break-words leading-relaxed">
                {description}
              </div>
            ) : (
              <div className="text-gray-500">
                워크에 대한 간단한 설명을 입력하세요...
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

