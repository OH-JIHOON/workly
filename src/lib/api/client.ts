import type { Database } from '@/types/supabase'
import { createClient } from '@/lib/supabase/client'

export class WorklyApiClient {
  private supabase = createClient()

  constructor() {}

  async query<T>(
    queryFn: (client: typeof this.supabase) => Promise<{ data: T | null; error: any }>,
  ) {
    try {
      const { data, error } = await queryFn(this.supabase)
      if (error) throw error
      return { data, error: null }
    } catch (error: any) {
      return { data: null, error: error.message || 'API Error' }
    }
  }

  getSupabaseClient() {
    return this.supabase
  }
}

export const apiClient = new WorklyApiClient()
export default apiClient