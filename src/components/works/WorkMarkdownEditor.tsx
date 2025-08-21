'use client';

import React, { useRef, forwardRef, useState, useCallback } from 'react';
import { 
  MDXEditor, 
  type MDXEditorMethods,
  type MDXEditorProps,
  headingsPlugin,
  listsPlugin,
  quotePlugin,
  thematicBreakPlugin,
  markdownShortcutPlugin,
  linkPlugin,
  linkDialogPlugin,
  imagePlugin,
  tablePlugin,
  codeBlockPlugin,
  codeMirrorPlugin,
  diffSourcePlugin,
  toolbarPlugin,
  KitchenSinkToolbar,
  UndoRedo,
  BoldItalicUnderlineToggles,
  BlockTypeSelect,
  CreateLink,
  InsertImage,
  InsertTable,
  InsertThematicBreak,
  ListsToggle,
  Separator
} from '@mdxeditor/editor';
import '@mdxeditor/editor/style.css';

interface WorkMarkdownEditorProps {
  content: string;
  onChange: (content: string) => void;
  placeholder?: string;
  className?: string;
}

/**
 * 워클리용 마크다운 에디터 컴포넌트
 * - @mdxeditor/editor 기반 노션 스타일 에디터
 * - 실시간 WYSIWYG 편집
 * - 마크다운 소스 보기/편집 지원
 * - 워클리 디자인 시스템 통합
 */
export function WorkMarkdownEditor({ 
  content, 
  onChange, 
  placeholder = "마크다운으로 자유롭게 작성하세요...",
  className = "" 
}: WorkMarkdownEditorProps) {
  const [isSourceMode, setIsSourceMode] = useState(false);
  
  return (
    <div className={`work-markdown-editor bg-white rounded-xl border border-gray-100 ${className}`}>
      {/* 에디터 헤더 */}
      <div className="border-b border-gray-50 p-6 flex items-center justify-between">
        <div>
          <h3 className="text-xl font-semibold text-gray-900">노트</h3>
          <p className="text-sm text-gray-600 mt-1">마크다운으로 자유롭게 작성하세요</p>
        </div>
        
        <div className="flex items-center gap-3">
          {/* 소스 모드 토글 */}
          <button
            onClick={() => setIsSourceMode(!isSourceMode)}
            className={`
              px-4 py-2 text-sm font-medium rounded-lg transition-all
              ${isSourceMode
                ? 'bg-blue-100 text-blue-800 border border-blue-200'
                : 'bg-gray-100 text-gray-700 border border-gray-200 hover:bg-gray-200'
              }
            `}
          >
            {isSourceMode ? '편집 모드' : '소스 모드'}
          </button>
          
          {/* 도움말 버튼 */}
          <button
            className="p-2.5 text-gray-500 hover:text-gray-700 transition-colors rounded-lg hover:bg-gray-100"
            title="마크다운 도움말"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </button>
        </div>
      </div>

      {/* 메인 에디터 */}
      <div className="min-h-[500px]">
        <MDXEditorComponent
          markdown={content}
          onChange={onChange}
          placeholder={placeholder}
        />
      </div>

      {/* 에디터 풋터 - 팁 */}
      <div className="border-t border-gray-50 p-4 bg-gray-50/30">
        <div className="flex items-center gap-4 text-xs text-gray-500">
          <span><strong>팁:</strong></span>
          <span># 헤딩</span>
          <span>**굵게**</span>  
          <span>*기울임*</span>
          <span>- 리스트</span>
          <span>```코드```</span>
          <span>[링크](url)</span>
        </div>
      </div>
    </div>
  );
}

/**
 * MDX 에디터 래퍼 컴포넌트
 * - 클라이언트 사이드에서만 렌더링
 * - 플러그인 및 도구모음 구성
 */
interface MDXEditorComponentProps {
  markdown: string;
  onChange: (content: string) => void;
  placeholder: string;
}

function MDXEditorComponent({ markdown, onChange, placeholder }: MDXEditorComponentProps) {
  const editorRef = useRef<MDXEditorMethods>(null);

  // 이미지 업로드 핸들러 (추후 Supabase Storage 연동)
  const handleImageUpload = useCallback(async (file: File): Promise<string> => {
    // TODO: Supabase Storage에 이미지 업로드 구현
    console.log('이미지 업로드 요청:', file.name);
    
    // 임시: 로컬 URL 반환
    return URL.createObjectURL(file);
  }, []);

  return (
    <div className="prose max-w-none p-4" style={{ 
      '--mdx-editor-background': 'transparent',
      '--mdx-editor-border': 'transparent'
    } as React.CSSProperties}>
      <MDXEditor
        ref={editorRef}
        markdown={markdown}
        onChange={onChange}
        placeholder={placeholder}
        contentEditableClassName="prose max-w-none min-h-[400px] p-4 focus:outline-none"
        plugins={[
          // 기본 마크다운 기능
          headingsPlugin(),
          listsPlugin(),
          quotePlugin(),
          thematicBreakPlugin(),
          markdownShortcutPlugin(),
          
          // 링크 기능
          linkPlugin(),
          linkDialogPlugin(),
          
          // 이미지 기능
          imagePlugin({
            imageUploadHandler: handleImageUpload,
            imageAutocompleteSuggestions: []
          }),
          
          // 표 기능
          tablePlugin(),
          
          // 코드 블록 기능
          codeBlockPlugin({ defaultCodeBlockLanguage: 'javascript' }),
          codeMirrorPlugin({ 
            codeBlockLanguages: {
              js: 'JavaScript',
              javascript: 'JavaScript',
              ts: 'TypeScript', 
              typescript: 'TypeScript',
              python: 'Python',
              bash: 'Bash',
              sql: 'SQL',
              json: 'JSON',
              html: 'HTML',
              css: 'CSS',
              markdown: 'Markdown'
            }
          }),
          
          // 소스 모드
          diffSourcePlugin({
            viewMode: 'rich-text'
          }),
          
          // 도구모음
          toolbarPlugin({
            toolbarContents: () => (
              <WorklyMarkdownToolbar />
            )
          })
        ]}
      />
    </div>
  );
}

/**
 * 워클리 커스텀 도구모음
 * - 워클리 디자인 시스템에 맞는 심플한 도구모음
 * - 자주 사용하는 기능만 노출
 */
function WorklyMarkdownToolbar() {
  return (
    <div className="flex items-center gap-1 p-2 border-b border-gray-200 bg-gray-50/50">
      {/* 실행 취소/다시 실행 */}
      <div className="flex items-center gap-1">
        <UndoRedo />
      </div>
      
      <Separator />
      
      {/* 텍스트 서식 */}
      <div className="flex items-center gap-1">
        <BoldItalicUnderlineToggles />
      </div>
      
      <Separator />
      
      {/* 블록 타입 */}
      <div className="flex items-center gap-1">
        <BlockTypeSelect />
      </div>
      
      <Separator />
      
      {/* 리스트 */}
      <div className="flex items-center gap-1">
        <ListsToggle />
      </div>
      
      <Separator />
      
      {/* 링크 및 미디어 */}
      <div className="flex items-center gap-1">
        <CreateLink />
        <InsertImage />
      </div>
      
      <Separator />
      
      {/* 고급 기능 */}
      <div className="flex items-center gap-1">
        <InsertTable />
        <InsertThematicBreak />
      </div>
    </div>
  );
}

/**
 * 마크다운 에디터 전용 스타일
 * - 워클리 디자인 시스템 통합
 * - 노션 스타일 UI 커스터마이징
 */
export const workMarkdownEditorStyles = `
  /* 워클리 마크다운 에디터 커스텀 스타일 */
  .work-markdown-editor .mdx-editor {
    background: transparent !important;
    border: none !important;
  }
  
  .work-markdown-editor .mdx-editor-toolbar {
    background: #f9fafb !important;
    border-color: #e5e7eb !important;
    border-radius: 0 !important;
  }
  
  .work-markdown-editor .mdx-editor-content {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
    line-height: 1.6;
    color: #1f2937;
  }
  
  /* 프로즈 스타일 커스터마이징 */
  .work-markdown-editor .prose h1 {
    font-size: 1.875rem;
    font-weight: 700;
    color: #1f2937;
    margin-top: 2rem;
    margin-bottom: 1rem;
  }
  
  .work-markdown-editor .prose h2 {
    font-size: 1.5rem;
    font-weight: 600;
    color: #374151;
    margin-top: 1.5rem;
    margin-bottom: 0.75rem;
  }
  
  .work-markdown-editor .prose h3 {
    font-size: 1.25rem;
    font-weight: 600;
    color: #374151;
    margin-top: 1.25rem;
    margin-bottom: 0.5rem;
  }
  
  .work-markdown-editor .prose blockquote {
    border-left: 4px solid #e5e7eb;
    background: #f9fafb;
    padding: 1rem;
    margin: 1rem 0;
    border-radius: 0 0.375rem 0.375rem 0;
  }
  
  .work-markdown-editor .prose code {
    background: #f3f4f6;
    padding: 0.125rem 0.25rem;
    border-radius: 0.25rem;
    font-size: 0.875rem;
  }
  
  .work-markdown-editor .prose pre {
    background: #1f2937 !important;
    border-radius: 0.5rem;
    padding: 1rem;
    overflow-x: auto;
  }
  
  .work-markdown-editor .prose pre code {
    background: transparent;
    color: #e5e7eb;
    padding: 0;
  }
  
  /* 체크박스 스타일 */
  .work-markdown-editor .prose input[type="checkbox"] {
    margin-right: 0.5rem;
    transform: scale(1.1);
    accent-color: #3b82f6;
  }
  
  /* 표 스타일 */
  .work-markdown-editor .prose table {
    border-collapse: collapse;
    margin: 1rem 0;
  }
  
  .work-markdown-editor .prose th,
  .work-markdown-editor .prose td {
    border: 1px solid #e5e7eb;
    padding: 0.5rem 0.75rem;
    text-align: left;
  }
  
  .work-markdown-editor .prose th {
    background: #f9fafb;
    font-weight: 600;
  }
  
  /* 링크 스타일 */
  .work-markdown-editor .prose a {
    color: #3b82f6;
    text-decoration: underline;
    text-decoration-style: dotted;
  }
  
  .work-markdown-editor .prose a:hover {
    color: #1d4ed8;
    text-decoration-style: solid;
  }
`;

// 스타일을 전역에 추가
if (typeof document !== 'undefined') {
  const styleId = 'work-markdown-editor-styles';
  if (!document.getElementById(styleId)) {
    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = workMarkdownEditorStyles;
    document.head.appendChild(style);
  }
}