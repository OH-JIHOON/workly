'use client'

import { useState, useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { NAVIGATION_ITEMS } from '@/constants/navigation'
import { useAuth } from '@/lib/stores/auth.store'
import BrandHeader from './BrandHeader'
import PureNavigation from './PureNavigation'
import UtilityMenu from './UtilityMenu'

export type NavigationLayout = 'desktop' | 'mobile'

export interface UnifiedLayoutProps {
  children: React.ReactNode
  layout?: NavigationLayout
  hideNavigation?: boolean
}

export default function UnifiedLayout({ 
  children, 
  layout: layoutProp,
  hideNavigation = false 
}: UnifiedLayoutProps) {
  const pathname = usePathname()
  const { isAuthenticated: isLoggedIn } = useAuth()
  
  const [detectedLayout, setDetectedLayout] = useState<NavigationLayout>('desktop')
  
  useEffect(() => {
    const checkLayout = () => {
      setDetectedLayout(window.innerWidth < 768 ? 'mobile' : 'desktop')
    }
    
    checkLayout()
    window.addEventListener('resize', checkLayout)
    return () => window.removeEventListener('resize', checkLayout)
  }, [])
  
  const layout = layoutProp || detectedLayout
  const isAuthPage = pathname?.startsWith('/auth')
  const shouldHideNavigation = hideNavigation || isAuthPage
  
  if (shouldHideNavigation) {
    return (
      <div className="min-h-screen bg-background">
        {children}
      </div>
    )
  }
  
  if (layout === 'desktop') {
    return (
      <div className="min-h-screen bg-background">
        <aside className="fixed left-0 top-0 h-screen w-[76px] bg-background border-r border-border flex-col items-center py-5 z-50 flex">
          <BrandHeader layout="desktop" />
          <PureNavigation 
            layout="desktop"
            items={NAVIGATION_ITEMS as any}
            currentPath={pathname || '/'}
          />
          <UtilityMenu layout="desktop" isAuthenticated={isLoggedIn} />
        </aside>
        
        <div className="md:ml-[76px]">
          {children}
        </div>
      </div>
    )
  }
  
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 h-[60px] bg-background z-30 w-full border-b border-border">
        <div className="w-full max-w-[720px] mx-auto h-full flex items-center px-6 relative">
          <UtilityMenu layout="mobile" isAuthenticated={isLoggedIn} />
          <div className="absolute left-1/2 transform -translate-x-1/2">
            <BrandHeader layout="mobile" />
          </div>
        </div>
      </header>
      
      <div className="pb-20">
        {children}
      </div>
      
      <nav className="fixed bottom-0 left-0 right-0 h-[60px] bg-card border-t border-border z-50">
        <PureNavigation 
          layout="mobile"
          items={NAVIGATION_ITEMS as any}
          currentPath={pathname || '/'}
        />
      </nav>
    </div>
  )
}