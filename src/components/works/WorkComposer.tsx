'use client';

import React, { useState, useRef, KeyboardEvent, useEffect } from 'react';
import { useWorks } from '@/hooks/useWorks';
import { useAdvancedWorks } from '@/hooks/useAdvancedWorks';
import { useAuth } from '@/lib/stores/auth.store';
import { WorkPriority } from '@/types/work.types';
import { PaperAirplaneIcon, HashtagIcon } from '@heroicons/react/24/outline';

interface WorkComposerProps {
  worksState: ReturnType<typeof useWorks> | ReturnType<typeof useAdvancedWorks>;
}

export function WorkComposer({ worksState }: WorkComposerProps) {
  const { createWork, createLoading, fetchWorks } = worksState;
  const { isAuthenticated } = useAuth();
  
  // works 속성이 있는지 확인 (useWorks와 useAdvancedWorks 모두 지원)
  const works = 'works' in worksState ? worksState.works : [];
  const [title, setTitle] = useState('');
  const [showTagSuggestions, setShowTagSuggestions] = useState(false);
  const [currentTag, setCurrentTag] = useState('');
  const [selectedSuggestionIndex, setSelectedSuggestionIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);

  // 기존 태그 목록 수집
  const getAllTags = () => {
    const allTags = new Set<string>();
    works.forEach(work => {
      work.tags?.forEach(tag => allTags.add(tag));
    });
    return Array.from(allTags);
  };

  // 제목에서 태그 추출
  const extractTags = (text: string): string[] => {
    const tagRegex = /#(\w+)/g;
    const tags: string[] = [];
    let match;
    while ((match = tagRegex.exec(text)) !== null) {
      tags.push(match[1]);
    }
    return tags;
  };

  // 제목에서 태그 제거
  const removeTags = (text: string): string => {
    return text.replace(/#\w+/g, '').trim().replace(/\s+/g, ' ');
  };

  // 태그 제안 필터링
  const getTagSuggestions = (query: string) => {
    const allTags = getAllTags();
    return allTags.filter(tag => 
      tag.toLowerCase().includes(query.toLowerCase()) && 
      tag.toLowerCase() !== query.toLowerCase()
    ).slice(0, 5);
  };

  // 입력 텍스트 변경 처리
  const handleTitleChange = (value: string) => {
    setTitle(value);
    
    // # 문자 후 태그 입력 감지
    const lastHashIndex = value.lastIndexOf('#');
    if (lastHashIndex !== -1) {
      const afterHash = value.substring(lastHashIndex + 1);
      const spaceIndex = afterHash.indexOf(' ');
      
      if (spaceIndex === -1) {
        // 아직 태그 입력 중
        setCurrentTag(afterHash);
        setShowTagSuggestions(true);
        setSelectedSuggestionIndex(-1);
      } else {
        // 태그 입력 완료
        setShowTagSuggestions(false);
        setCurrentTag('');
      }
    } else {
      setShowTagSuggestions(false);
      setCurrentTag('');
    }
  };

  // 태그 제안 선택
  const selectTagSuggestion = (tag: string) => {
    const lastHashIndex = title.lastIndexOf('#');
    if (lastHashIndex !== -1) {
      const beforeHash = title.substring(0, lastHashIndex);
      const afterHash = title.substring(lastHashIndex + 1);
      const spaceIndex = afterHash.indexOf(' ');
      const afterTag = spaceIndex !== -1 ? afterHash.substring(spaceIndex) : '';
      
      setTitle(`${beforeHash}#${tag} ${afterTag}`.trim());
    }
    setShowTagSuggestions(false);
    setCurrentTag('');
    setSelectedSuggestionIndex(-1);
    inputRef.current?.focus();
  };

  const handleSubmit = async () => {
    if (!title.trim() || !isAuthenticated || createLoading) {
      return;
    }

    try {
      const tags = extractTags(title);
      const cleanTitle = removeTags(title);
      
      const newWork = await createWork({
        title: cleanTitle,
        tags: tags,
        priority: WorkPriority.MEDIUM,
      });
      
      setTitle('');
      setShowTagSuggestions(false);
      setCurrentTag('');
      
      // Optimistic Updates로 인해 fetchWorks 호출 불필요
      // 생성 완료 후 입력창에 다시 포커스
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    } catch (err) {
      console.error('워크 생성 실패:', err);
      alert('워크 생성에 실패했습니다.');
    }
  };

  const handleKeyPress = async (e: KeyboardEvent<HTMLInputElement>) => {
    if (showTagSuggestions) {
      const suggestions = getTagSuggestions(currentTag);
      
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedSuggestionIndex(prev => 
          prev < suggestions.length - 1 ? prev + 1 : prev
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedSuggestionIndex(prev => prev > 0 ? prev - 1 : -1);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (selectedSuggestionIndex >= 0 && suggestions[selectedSuggestionIndex]) {
          selectTagSuggestion(suggestions[selectedSuggestionIndex]);
        } else if (title.trim()) {
          await handleSubmit();
        }
        return;
      } else if (e.key === 'Escape') {
        setShowTagSuggestions(false);
        setCurrentTag('');
        setSelectedSuggestionIndex(-1);
      }
    } else if (e.key === 'Enter' && title.trim()) {
      e.preventDefault();
      await handleSubmit();
    }
  };

  // 클릭 외부 영역 감지
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (suggestionsRef.current && !suggestionsRef.current.contains(event.target as Node)) {
        setShowTagSuggestions(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (!isAuthenticated) {
    return null;
  }

  const hasContent = title.trim().length > 0;
  const suggestions = showTagSuggestions ? getTagSuggestions(currentTag) : [];

  return (
    <>
      {/* 데스크톱: 메인 컨텐츠 영역(720px) 하단에 fixed 고정 */}
      <div className="hidden md:block fixed bottom-4 left-[76px] right-0 z-[65]">
        <div className="w-full max-w-[720px] mx-auto relative">
          {/* 태그 제안 드롭다운 */}
          {showTagSuggestions && suggestions.length > 0 && (
            <div 
              ref={suggestionsRef}
              className="absolute bottom-full mb-2 left-4 right-4 bg-white rounded-lg shadow-lg border border-gray-200 py-2 z-10"
            >
              <div className="px-3 py-1 text-xs text-gray-500 border-b border-gray-100">
                태그 제안
              </div>
              {suggestions.map((tag, index) => (
                <button
                  key={tag}
                  onClick={() => selectTagSuggestion(tag)}
                  className={`
                    w-full text-left px-3 py-2 text-sm hover:bg-gray-100 flex items-center
                    ${index === selectedSuggestionIndex ? 'bg-blue-50 text-blue-600' : 'text-gray-700'}
                  `}
                >
                  <HashtagIcon className="w-4 h-4 mr-2" />
                  {tag}
                </button>
              ))}
            </div>
          )}
          
          <div className={`
            bg-white rounded-full shadow-lg border border-gray-200
            transition-all duration-200 ease-in-out hover:shadow-lg
            ${hasContent ? 'pr-2' : 'px-4'}
          `}>
            <div className="flex items-center">
              <div className="flex-1">
                <input
                  ref={inputRef}
                  type="text"
                  value={title}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  onKeyDown={handleKeyPress}
                  placeholder="새 워크를 추가하세요... (태그는 #으로 시작)"
                  disabled={createLoading}
                  className="w-full py-4 px-4 text-base bg-transparent border-none outline-none placeholder-gray-500 disabled:cursor-not-allowed"
                  style={{ fontSize: '16px' }}
                />
              </div>
              
              {hasContent && (
                <div className="flex items-center">
                  <button
                    onClick={handleSubmit}
                    disabled={createLoading}
                    className={`
                      flex items-center justify-center w-10 h-10 rounded-full
                      transition-all duration-200 ease-in-out
                      ${createLoading 
                        ? 'bg-gray-200 cursor-not-allowed' 
                        : 'bg-blue-500 hover:bg-blue-600 active:bg-blue-700 hover:scale-105 active:scale-95'
                      }
                      shadow-md hover:shadow-lg
                    `}
                    aria-label="워크 추가"
                  >
                    {createLoading ? (
                      <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                    ) : (
                      <PaperAirplaneIcon className="w-5 h-5 text-white" />
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      
      {/* 모바일: 하단 네비게이션 바로 위에 fixed 고정 */}
      <div className="md:hidden fixed left-0 right-0 bottom-16 bg-white border-t border-gray-200 px-4 pt-3 pb-4 z-[65]">
        <div className="relative">
          {/* 태그 제안 드롭다운 (모바일) */}
          {showTagSuggestions && suggestions.length > 0 && (
            <div 
              className="absolute bottom-full mb-2 left-0 right-0 bg-white rounded-lg shadow-lg border border-gray-200 py-2 z-10"
            >
              <div className="px-3 py-1 text-xs text-gray-500 border-b border-gray-100">
                태그 제안
              </div>
              {suggestions.map((tag, index) => (
                <button
                  key={tag}
                  onClick={() => selectTagSuggestion(tag)}
                  className={`
                    w-full text-left px-3 py-2 text-sm hover:bg-gray-100 flex items-center
                    ${index === selectedSuggestionIndex ? 'bg-blue-50 text-blue-600' : 'text-gray-700'}
                  `}
                >
                  <HashtagIcon className="w-4 h-4 mr-2" />
                  {tag}
                </button>
              ))}
            </div>
          )}
          
          <div className={`
            bg-white rounded-full shadow-lg border border-gray-200
            transition-all duration-200 ease-in-out hover:shadow-lg
            ${hasContent ? 'pr-2' : 'px-4'}
          `}>
            <div className="flex items-center">
              <div className="flex-1">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  onKeyDown={handleKeyPress}
                  placeholder="새 워크를 추가하세요... (태그는 #으로 시작)"
                  disabled={createLoading}
                  className="w-full py-4 px-4 text-base bg-transparent border-none outline-none placeholder-gray-500 disabled:cursor-not-allowed"
                  style={{ fontSize: '16px' }}
                />
              </div>
              
              {hasContent && (
                <div className="flex items-center">
                  <button
                    onClick={handleSubmit}
                    disabled={createLoading}
                    className={`
                      flex items-center justify-center w-10 h-10 rounded-full
                      transition-all duration-200 ease-in-out
                      ${createLoading 
                        ? 'bg-gray-200 cursor-not-allowed' 
                        : 'bg-blue-500 hover:bg-blue-600 active:bg-blue-700 hover:scale-105 active:scale-95'
                      }
                      shadow-md hover:shadow-lg
                    `}
                    aria-label="워크 추가"
                  >
                    {createLoading ? (
                      <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                    ) : (
                      <PaperAirplaneIcon className="w-5 h-5 text-white" />
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}