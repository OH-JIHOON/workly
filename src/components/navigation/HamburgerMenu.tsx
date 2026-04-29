'use client'

import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { 
  Bars3Icon,
  XMarkIcon,
  ArrowRightOnRectangleIcon,
  UserIcon,
  Cog6ToothIcon
} from '@heroicons/react/24/outline'
import { useAuth } from '@/lib/stores/auth.store'

interface HamburgerMenuProps {
  className?: string
}

export default function HamburgerMenu({ className = '' }: HamburgerMenuProps) {
  const router = useRouter()
  const [isOpen, setIsOpen] = useState(false)
  const { isAuthenticated, user, signOut } = useAuth()
  const [mounted, setMounted] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    function handleClickOutside(event: MouseEvent | TouchEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    if (isOpen) {
      const timer = setTimeout(() => {
        document.addEventListener('mousedown', handleClickOutside)
        document.addEventListener('touchstart', handleClickOutside)
      }, 100)
      
      return () => {
        clearTimeout(timer)
        document.removeEventListener('mousedown', handleClickOutside)
        document.removeEventListener('touchstart', handleClickOutside)
      }
    }
  }, [isOpen])

  const closeMenu = () => {
    setIsOpen(false)
  }

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      closeMenu()
    }
  }

  const handleLogout = async () => {
    if (confirm('로그아웃 하시겠습니까?')) {
      try {
        await signOut()
        closeMenu()
        router.push('/auth/login')
      } catch (error) {
        console.error('로그아웃 오류:', error)
      }
    }
  }

  const menuItems = [
    {
      label: '설정',
      icon: Cog6ToothIcon,
      onClick: () => {
        closeMenu()
        router.push('/settings')
      }
    }
  ]

  const getMenuPosition = () => {
    if (!buttonRef.current || !mounted) return { top: 0, left: 0, transform: '' }
    
    const buttonRect = buttonRef.current.getBoundingClientRect()
    const viewportWidth = window.innerWidth
    
    if (viewportWidth >= 768) {
      return {
        top: buttonRect.top,
        left: buttonRect.right,
        transform: 'translateY(-100%)'
      }
    }
    
    return {
      top: buttonRect.bottom + 8,
      left: Math.max(8, buttonRect.left),
      transform: ''
    }
  }

  const menuPosition = getMenuPosition()

  return (
    <>
      <button
        ref={buttonRef}
        onClick={() => setIsOpen(!isOpen)}
        className={`w-12 h-12 flex items-center justify-center text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-xl transition-colors ${className}`}
        aria-label={isOpen ? "메뉴 닫기" : "메뉴 열기"}
        aria-expanded={isOpen}
      >
        {isOpen ? (
          <XMarkIcon className="w-6 h-6" aria-hidden="true" />
        ) : (
          <Bars3Icon className="w-6 h-6" aria-hidden="true" />
        )}
      </button>

      {mounted && isOpen && createPortal(
        <div ref={menuRef}>
          <div 
            className="fixed inset-0 z-[9999] bg-black bg-opacity-25 md:hidden" 
            onClick={closeMenu}
            aria-hidden="true"
          />
          
          <div 
            id="hamburger-menu"
            role="menu"
            onKeyDown={handleKeyDown}
            className="fixed w-64 bg-white rounded-lg shadow-lg border z-[10000] max-w-[calc(100vw-2rem)]"
            style={{
              top: `${menuPosition.top}px`,
              left: `${menuPosition.left}px`,
              transform: menuPosition.transform,
            }}
          >
            {isAuthenticated && user && (
              <div className="p-4 border-b border-gray-100">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                    {user.user_metadata?.avatar_url ? (
                      <img 
                        src={user.user_metadata.avatar_url} 
                        alt="프로필" 
                        className="w-10 h-10 rounded-full object-cover"
                      />
                    ) : (
                      <UserIcon className="w-6 h-6 text-blue-600" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {user.user_metadata?.full_name || user.user_metadata?.name || user.email}
                    </p>
                    <p className="text-sm text-gray-500 truncate">
                      {user.email}
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="py-2" role="none">
              {menuItems.map((item, index) => {
                const Icon = item.icon
                return (
                  <button
                    key={index}
                    onClick={item.onClick}
                    role="menuitem"
                    className="w-full flex items-center px-4 py-3 text-left text-gray-700 hover:bg-gray-50 focus:bg-gray-50 transition-colors"
                  >
                    <Icon className="w-5 h-5 text-gray-400 mr-3" aria-hidden="true" />
                    <span className="text-sm font-medium">{item.label}</span>
                  </button>
                )
              })}

              {isAuthenticated ? (
                <button
                  onClick={handleLogout}
                  role="menuitem"
                  className="w-full flex items-center px-4 py-3 text-left text-red-600 hover:bg-red-50 focus:bg-red-50 transition-colors border-t border-gray-100 mt-2"
                >
                  <ArrowRightOnRectangleIcon className="w-5 h-5 text-red-500 mr-3" aria-hidden="true" />
                  <span className="text-sm font-medium">로그아웃</span>
                </button>
              ) : (
                <button
                  onClick={() => {
                    closeMenu()
                    router.push('/auth/login')
                  }}
                  role="menuitem"
                  className="w-full flex items-center px-4 py-3 text-left text-blue-600 hover:bg-blue-50 focus:bg-blue-50 transition-colors border-t border-gray-100 mt-2"
                >
                  <ArrowRightOnRectangleIcon className="w-5 h-5 text-blue-500 mr-3" aria-hidden="true" />
                  <span className="text-sm font-medium">로그인</span>
                </button>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  )
}
