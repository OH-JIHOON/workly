import { WorkspaceType } from '@/types/workspace.types'

export interface WorkspaceTheme {
  name: string
  primary: {
    50: string
    100: string
    500: string
    600: string
    700: string
    900: string
  }
  text: {
    primary: string
    secondary: string
    contrast: string
  }
  background: {
    primary: string
    secondary: string
    hover: string
    active: string
  }
  border: {
    default: string
    hover: string
    focus: string
  }
  gradient: string
}

export const WORKSPACE_THEMES: Record<WorkspaceType, WorkspaceTheme> = {
  [WorkspaceType.PROJECT]: {
    name: 'Slate',
    primary: {
      50: '#f8fafc',
      100: '#f1f5f9',
      500: '#64748b',
      600: '#475569',
      700: '#334155',
      900: '#0f172a'
    },
    text: {
      primary: 'text-slate-700',
      secondary: 'text-slate-500',
      contrast: 'text-slate-100'
    },
    background: {
      primary: 'bg-slate-50',
      secondary: 'bg-slate-100',
      hover: 'hover:bg-slate-100',
      active: 'bg-slate-200'
    },
    border: {
      default: 'border-slate-200',
      hover: 'hover:border-slate-300',
      focus: 'focus:border-slate-400'
    },
    gradient: 'from-slate-500 to-slate-700'
  },

  [WorkspaceType.CHAT]: {
    name: 'Blue',
    primary: {
      50: '#eff6ff',
      100: '#dbeafe',
      500: '#3b82f6',
      600: '#2563eb',
      700: '#1d4ed8',
      900: '#1e3a8a'
    },
    text: {
      primary: 'text-blue-700',
      secondary: 'text-blue-500',
      contrast: 'text-blue-100'
    },
    background: {
      primary: 'bg-blue-50',
      secondary: 'bg-blue-100',
      hover: 'hover:bg-blue-100',
      active: 'bg-blue-200'
    },
    border: {
      default: 'border-blue-200',
      hover: 'hover:border-blue-300',
      focus: 'focus:border-blue-400'
    },
    gradient: 'from-blue-500 to-blue-700'
  },

  [WorkspaceType.DOCUMENT]: {
    name: 'Amber',
    primary: {
      50: '#fffbeb',
      100: '#fef3c7',
      500: '#f59e0b',
      600: '#d97706',
      700: '#b45309',
      900: '#78350f'
    },
    text: {
      primary: 'text-amber-700',
      secondary: 'text-amber-500',
      contrast: 'text-amber-100'
    },
    background: {
      primary: 'bg-amber-50',
      secondary: 'bg-amber-100',
      hover: 'hover:bg-amber-100',
      active: 'bg-amber-200'
    },
    border: {
      default: 'border-amber-200',
      hover: 'hover:border-amber-300',
      focus: 'focus:border-amber-400'
    },
    gradient: 'from-amber-500 to-amber-700'
  },

  [WorkspaceType.KNOWLEDGE_BASE]: {
    name: 'Emerald',
    primary: {
      50: '#ecfdf5',
      100: '#d1fae5',
      500: '#10b981',
      600: '#059669',
      700: '#047857',
      900: '#064e3b'
    },
    text: {
      primary: 'text-emerald-700',
      secondary: 'text-emerald-500',
      contrast: 'text-emerald-100'
    },
    background: {
      primary: 'bg-emerald-50',
      secondary: 'bg-emerald-100',
      hover: 'hover:bg-emerald-100',
      active: 'bg-emerald-200'
    },
    border: {
      default: 'border-emerald-200',
      hover: 'hover:border-emerald-300',
      focus: 'focus:border-emerald-400'
    },
    gradient: 'from-emerald-500 to-emerald-700'
  }
}

// 유틸리티 함수들
export const getWorkspaceTheme = (type: WorkspaceType): WorkspaceTheme => {
  return WORKSPACE_THEMES[type] || WORKSPACE_THEMES[WorkspaceType.PROJECT]
}

export const getWorkspaceGradient = (type: WorkspaceType): string => {
  const theme = getWorkspaceTheme(type)
  return `bg-gradient-to-br ${theme.gradient}`
}

export const getWorkspaceAccentColor = (type: WorkspaceType): string => {
  const theme = getWorkspaceTheme(type)
  return theme.primary[600]
}

// 다크모드 지원을 위한 확장된 테마
export const getWorkspaceDarkTheme = (type: WorkspaceType) => {
  const baseTheme = getWorkspaceTheme(type)
  
  return {
    ...baseTheme,
    background: {
      primary: baseTheme.background.primary.replace('-50', '-900/20'),
      secondary: baseTheme.background.secondary.replace('-100', '-800/30'),
      hover: baseTheme.background.hover.replace('hover:bg-', 'hover:bg-').replace('-100', '-800/40'),
      active: baseTheme.background.active.replace('-200', '-700/50')
    },
    text: {
      primary: baseTheme.text.primary.replace('-700', '-300'),
      secondary: baseTheme.text.secondary.replace('-500', '-400'),
      contrast: baseTheme.text.contrast.replace('-100', '-100')
    },
    border: {
      default: baseTheme.border.default.replace('-200', '-700'),
      hover: baseTheme.border.hover.replace('hover:border-', 'hover:border-').replace('-300', '-600'),
      focus: baseTheme.border.focus.replace('focus:border-', 'focus:border-').replace('-400', '-500')
    }
  }
}

// CSS 변수로 테마 색상 내보내기 (동적 테마 변경용)
export const generateThemeCSS = (type: WorkspaceType): Record<string, string> => {
  const theme = getWorkspaceTheme(type)
  
  return {
    '--workspace-primary-50': theme.primary[50],
    '--workspace-primary-100': theme.primary[100],
    '--workspace-primary-500': theme.primary[500],
    '--workspace-primary-600': theme.primary[600],
    '--workspace-primary-700': theme.primary[700],
    '--workspace-primary-900': theme.primary[900],
  }
}

// 워크스페이스 타입별 표시명
export const WORKSPACE_TYPE_LABELS: Record<WorkspaceType, string> = {
  [WorkspaceType.PROJECT]: '프로젝트',
  [WorkspaceType.CHAT]: '채팅',
  [WorkspaceType.DOCUMENT]: '문서',
  [WorkspaceType.KNOWLEDGE_BASE]: '지식베이스'
}

export const getWorkspaceTypeLabel = (type: WorkspaceType): string => {
  return WORKSPACE_TYPE_LABELS[type] || '워크스페이스'
}