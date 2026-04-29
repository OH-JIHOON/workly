/**
 * Centralized API module
 * Re-exports from all active API modules
 */

// Core API modules
export * from './api/client'
export * from './api/auth.api'
export * from './api/profiles.api'
export * from './api/works.api'

// Workspace APIs
export * from './api/workspaces.api'

// Centralized API client instance
import { apiClient } from './api/client'
import { workspaces } from './api/workspaces.api'

export const api = {
  client: apiClient,
  workspaces,
}