/**
 * Centralized API module
 * Re-exports from all active API modules
 */

// Core API modules
export * from './api/client'
export * from './api/auth.api'
export * from './api/profiles.api'
export * from './api/works.api'

// Workspace & Collaboration APIs
export * from './api/workspaces.api'
export * from './api/workspace-members.api'

// Notion-Slack Integration APIs
export * from './api/messages.api'
export * from './api/content-blocks.api'

// Centralized API client instance
import { apiClient } from './api/client'
import { workspaces } from './api/workspaces.api'
import { workspaceMembers } from './api/workspace-members.api'
import { messages, messageReactions } from './api/messages.api'
import { contentBlocks, contentComments } from './api/content-blocks.api'

export const api = {
  // Core client
  client: apiClient,
  
  // Workspace management
  workspaces,
  workspaceMembers,
  
  // Communication & collaboration
  messages,
  messageReactions,
  contentBlocks,
  contentComments
}