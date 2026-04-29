import React from 'react'
import { FolderIcon } from '@heroicons/react/24/outline'

export const getWorkspaceTypeTheme = (type: string) => {
  return {
    title: type || 'Workspace',
    color: 'text-blue-600',
    bgColor: 'bg-blue-50',
    borderColor: 'border-blue-100',
    hoverColor: 'hover:bg-blue-50'
  }
}

export const getWorkspaceTypeIcon = (type: string, className = 'w-5 h-5') => {
  return <FolderIcon className={className} />
}

export default function WorkspaceTypeSelector() {
  return null; // Not needed for UI right now, just providing the exported functions
}
