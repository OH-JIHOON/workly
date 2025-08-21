import { createBrowserClient } from '@supabase/ssr'
import type { Database } from '@/types/supabase'
import type { 
  ApiResponse, 
  PaginatedResponse, 
  PaginationOptions, 
  FilterOptions, 
  SortOptions,
  ApiError
} from '@/types/workly-api.types'
import { 
  WorklyApiError, 
  createApiError, 
  withRetry,
  type RetryOptions,
  validateRequired,
  validateData
} from '@/lib/utils/error-handler'
import { apiLogger, withPerformanceLogging } from '@/lib/utils/logger'

/**
 * 타입 안전한 API 클라이언트 클래스
 * Supabase 클라이언트를 래핑하여 일관된 API 인터페이스를 제공
 */
export class WorklyApiClient {
  private supabase = createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  private readonly defaultRetryOptions: RetryOptions = {
    maxAttempts: 3,
    baseDelay: 1000,
    maxDelay: 10000,
    backoffMultiplier: 2
  }

  constructor() {
    this.setupGlobalErrorHandlers()
  }

  /**
   * 전역 에러 핸들러 설정
   */
  private setupGlobalErrorHandlers(): void {
    // Supabase 인증 상태 변경 모니터링
    this.supabase.auth.onAuthStateChange((event, session) => {
      apiLogger.info(`Auth state changed: ${event}`, {
        event,
        userId: session?.user?.id,
        sessionId: session?.access_token?.substring(0, 8)
      })
    })
  }

  /**
   * 요청 ID 생성
   */
  private generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  /**
   * 현재 사용자 정보 가져오기
   */
  private async getCurrentUserContext(): Promise<{ userId?: string; sessionId?: string }> {
    try {
      const { data: { session } } = await this.supabase.auth.getSession()
      return {
        userId: session?.user?.id,
        sessionId: session?.access_token?.substring(0, 8)
      }
    } catch (error) {
      return {}
    }
  }

  /**
   * 강화된 기본 쿼리 실행 메소드 (에러 핸들링, 로깅, 재시도 포함)
   */
  async query<T>(
    queryFn: (client: typeof this.supabase) => Promise<{ data: T | null; error: any }>,
    operation: string = 'unknown',
    retryOptions?: Partial<RetryOptions>
  ): Promise<ApiResponse<T>> {
    const requestId = this.generateRequestId()
    const startTime = performance.now()
    
    try {
      const userContext = await this.getCurrentUserContext()
      
      // 성능 로깅과 함께 재시도 로직 적용
      const result = await withPerformanceLogging(
        `api.${operation}`,
        () => withRetry(
          async () => {
            apiLogger.debug(`Starting API operation: ${operation}`, {
              operation,
              requestId,
              ...userContext
            })

            const { data, error } = await queryFn(this.supabase)
            
            if (error) {
              const apiError = createApiError(error, requestId)
              
              // API 에러 로깅
              await apiLogger.logApiError(operation, apiError, {
                ...userContext,
                requestId
              })
              
              throw apiError
            }

            // 성공 로깅
            await apiLogger.logApiSuccess(operation, performance.now() - startTime, {
              ...userContext,
              requestId
            })

            return { data, error: null, loading: false }
          },
          { ...this.defaultRetryOptions, ...retryOptions }
        ),
        apiLogger
      )

      return result
    } catch (error) {
      const apiError = error instanceof WorklyApiError ? error : createApiError(error, requestId)
      
      return {
        data: null,
        error: apiError.getUserFriendlyMessage(),
        loading: false
      }
    }
  }

  /**
   * 검증이 포함된 쿼리 실행 메소드
   */
  async queryWithValidation<T, TInput = any>(
    queryFn: (client: typeof this.supabase) => Promise<{ data: T | null; error: any }>,
    operation: string,
    inputData?: TInput,
    requiredFields?: (keyof TInput)[],
    validators?: Partial<Record<keyof TInput, (value: any) => boolean | string>>,
    retryOptions?: Partial<RetryOptions>
  ): Promise<ApiResponse<T>> {
    // 입력 데이터 검증
    if (inputData && requiredFields) {
      validateRequired(inputData, requiredFields, `${operation} 요청`)
    }
    
    if (inputData && validators) {
      validateData(inputData, validators, `${operation} 요청`)
    }

    return this.query(queryFn, operation, retryOptions)
  }

  /**
   * 강화된 페이지네이션 쿼리 실행
   */
  async paginatedQuery<T>(
    table: keyof Database['public']['Tables'],
    options: {
      filter?: FilterOptions
      sort?: SortOptions
      pagination?: PaginationOptions
      select?: string
    } = {}
  ): Promise<PaginatedResponse<T>> {
    const operation = `paginated_${table}_query`
    const requestId = this.generateRequestId()
    
    const { 
      filter = {}, 
      sort, 
      pagination = { limit: 20, offset: 0 },
      select = '*'
    } = options

    // 페이지네이션 파라미터 검증
    const { limit = 20, offset = 0 } = pagination
    if (limit < 1 || limit > 1000) {
      throw new WorklyApiError(
        'limit은 1과 1000 사이의 값이어야 합니다',
        'VALIDATION_ERROR' as any,
        400
      )
    }
    if (offset < 0) {
      throw new WorklyApiError(
        'offset은 0 이상이어야 합니다',
        'VALIDATION_ERROR' as any,
        400
      )
    }
    
    try {
      const userContext = await this.getCurrentUserContext()

      const result = await withRetry(
        async () => {
          apiLogger.debug(`Starting paginated query: ${table}`, {
            operation,
            table,
            filter,
            sort,
            pagination,
            requestId,
            ...userContext
          })

          let query = this.supabase
            .from(table)
            .select(select, { count: 'exact' })
          
          // 필터 적용
          Object.entries(filter).forEach(([key, value]) => {
            if (value !== undefined && value !== null) {
              if (Array.isArray(value)) {
                query = query.in(key, value)
              } else if (typeof value === 'string' && value.includes('%')) {
                query = query.like(key, value)
              } else {
                query = query.eq(key, value)
              }
            }
          })
          
          // 정렬 적용
          if (sort) {
            query = query.order(sort.column, { ascending: sort.ascending ?? true })
          }
          
          // 페이지네이션 적용
          query = query.range(offset, offset + limit - 1)
          
          const { data, error, count } = await query
          
          if (error) {
            const apiError = createApiError(error, requestId)
            await apiLogger.logApiError(operation, apiError, { ...userContext, requestId })
            throw apiError
          }

          const result = {
            data: (data as T[]) || [],
            count: count || 0,
            hasMore: (count || 0) > offset + limit,
            nextCursor: (count || 0) > offset + limit ? String(offset + limit) : undefined
          }

          // 성공 로깅
          await apiLogger.info(`Paginated query successful: ${table}`, {
            operation,
            table,
            resultCount: result.data.length,
            totalCount: result.count,
            hasMore: result.hasMore,
            requestId,
            ...userContext
          })

          return result
        },
        this.defaultRetryOptions
      )

      return result
    } catch (error) {
      const apiError = error instanceof WorklyApiError ? error : createApiError(error, requestId)
      throw apiError
    }
  }

  /**
   * 실시간 구독 설정
   */
  subscribeToTable(
    table: keyof Database['public']['Tables'],
    callback: (payload: any) => void,
    filter?: { column: string; value: string }
  ) {
    const channel = this.supabase
      .channel(`${table}_changes`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: table as string,
          ...(filter && { filter: `${filter.column}=eq.${filter.value}` })
        },
        callback
      )
      .subscribe()

    return () => {
      this.supabase.removeChannel(channel)
    }
  }

  /**
   * 배치 업데이트 (여러 레코드 동시 수정) - 강화된 버전
   */
  async batchUpdate<T>(
    table: keyof Database['public']['Tables'],
    updates: Array<{ id: string; data: Partial<T> }>
  ): Promise<ApiResponse<T[]>> {
    if (!updates || updates.length === 0) {
      return {
        data: [],
        error: null,
        loading: false
      }
    }

    // ID 유효성 검증
    updates.forEach((update, index) => {
      if (!update.id || typeof update.id !== 'string') {
        throw new WorklyApiError(
          `배치 업데이트 항목 ${index + 1}의 ID가 유효하지 않습니다`,
          'VALIDATION_ERROR' as any,
          400
        )
      }
    })

    const operations = updates.map((update, index) => ({
      operation: `update_${table}_${update.id}`,
      queryFn: (client: typeof this.supabase) => 
        client
          .from(table)
          .update(update.data as any)
          .eq('id', update.id)
          .select()
    }))

    const result = await this.batchOperation<T[]>(operations)
    
    if (result.data) {
      // 결과를 평면화
      const flatData = result.data.flatMap(item => Array.isArray(item) ? item : [item])
      return {
        ...result,
        data: flatData
      }
    }

    return result
  }

  /**
   * 트랜잭션 지원 (RPC 함수 사용) - 강화된 버전
   */
  async transaction<T>(
    rpcFunction: string,
    params: any = {},
    retryOptions?: Partial<RetryOptions>
  ): Promise<ApiResponse<T>> {
    // RPC 함수명 검증
    if (!rpcFunction || typeof rpcFunction !== 'string') {
      throw new WorklyApiError(
        'RPC 함수명이 유효하지 않습니다',
        'VALIDATION_ERROR' as any,
        400
      )
    }

    return this.query(
      async (client) => client.rpc(rpcFunction, params),
      `rpc_${rpcFunction}`,
      retryOptions
    )
  }

  /**
   * 강화된 파일 업로드
   */
  async uploadFile(
    bucket: string,
    path: string,
    file: File,
    options?: {
      cacheControl?: string
      contentType?: string
      upsert?: boolean
    }
  ): Promise<ApiResponse<{ path: string; publicUrl: string }>> {
    // 입력 검증
    if (!bucket || !path || !file) {
      throw new WorklyApiError(
        '필수 매개변수가 누락되었습니다 (bucket, path, file)',
        'VALIDATION_ERROR' as any,
        400
      )
    }

    // 파일 크기 검증 (100MB 제한)
    const MAX_FILE_SIZE = 100 * 1024 * 1024 // 100MB
    if (file.size > MAX_FILE_SIZE) {
      throw new WorklyApiError(
        '파일 크기가 100MB를 초과할 수 없습니다',
        'VALIDATION_ERROR' as any,
        400
      )
    }

    return this.query(
      async (client) => {
        const { data, error } = await client.storage
          .from(bucket)
          .upload(path, file, options)

        if (error) {
          throw error
        }

        const { data: { publicUrl } } = client.storage
          .from(bucket)
          .getPublicUrl(data.path)

        return {
          data: {
            path: data.path,
            publicUrl
          },
          error: null
        }
      },
      `upload_file_${bucket}`,
      { maxAttempts: 1 } // 파일 업로드는 재시도하지 않음
    )
  }

  /**
   * 강화된 파일 삭제
   */
  async deleteFile(bucket: string, paths: string[]): Promise<ApiResponse<void>> {
    // 입력 검증
    if (!bucket || !paths || paths.length === 0) {
      throw new WorklyApiError(
        '필수 매개변수가 누락되었습니다 (bucket, paths)',
        'VALIDATION_ERROR' as any,
        400
      )
    }

    return this.query(
      async (client) => {
        const { error } = await client.storage
          .from(bucket)
          .remove(paths)

        if (error) {
          throw error
        }

        return { data: null, error: null }
      },
      `delete_files_${bucket}`,
      { maxAttempts: 2 } // 파일 삭제는 최대 2번까지 재시도
    )
  }

  /**
   * 강화된 검색 기능
   */
  async search<T>(
    table: keyof Database['public']['Tables'],
    searchColumn: string,
    searchTerm: string,
    options: {
      select?: string
      filter?: FilterOptions
      sort?: SortOptions
      pagination?: PaginationOptions
    } = {}
  ): Promise<PaginatedResponse<T>> {
    // 입력 검증
    if (!searchTerm || searchTerm.trim().length === 0) {
      return {
        data: [],
        count: 0,
        hasMore: false
      }
    }

    if (!searchColumn || typeof searchColumn !== 'string') {
      throw new WorklyApiError(
        '검색할 컬럼을 지정해야 합니다',
        'VALIDATION_ERROR' as any,
        400
      )
    }

    // 검색어 길이 제한 (너무 긴 검색어는 성능 이슈 야기)
    if (searchTerm.length > 1000) {
      throw new WorklyApiError(
        '검색어는 1000자를 초과할 수 없습니다',
        'VALIDATION_ERROR' as any,
        400
      )
    }

    // SQL 인젝션 방지를 위한 기본적인 검증
    const sanitizedSearchTerm = searchTerm.trim().replace(/[%_]/g, '\\$&')

    const searchOptions = {
      ...options,
      filter: {
        ...options.filter,
        [searchColumn]: `%${sanitizedSearchTerm}%`
      }
    }

    return this.paginatedQuery<T>(table, searchOptions)
  }

  /**
   * 강화된 인증 상태 확인
   */
  async getCurrentUser() {
    return withRetry(
      async () => {
        apiLogger.debug('Getting current user')
        
        const { data: { user }, error } = await this.supabase.auth.getUser()
        
        if (error) {
          const apiError = createApiError(error)
          await apiLogger.logApiError('get_current_user', apiError)
          throw apiError
        }

        await apiLogger.info('Successfully retrieved current user', {
          userId: user?.id,
          email: user?.email
        })

        return user
      },
      { maxAttempts: 2, baseDelay: 500 }
    )
  }

  /**
   * 강화된 세션 정보 가져오기
   */
  async getSession() {
    return withRetry(
      async () => {
        apiLogger.debug('Getting session')
        
        const { data: { session }, error } = await this.supabase.auth.getSession()
        
        if (error) {
          const apiError = createApiError(error)
          await apiLogger.logApiError('get_session', apiError)
          throw apiError
        }

        await apiLogger.info('Successfully retrieved session', {
          userId: session?.user?.id,
          expires: session?.expires_at
        })

        return session
      },
      { maxAttempts: 2, baseDelay: 500 }
    )
  }

  /**
   * 배치 연산을 위한 강화된 트랜잭션 메소드
   */
  async batchOperation<T>(
    operations: Array<{
      operation: string
      queryFn: (client: typeof this.supabase) => Promise<{ data: any; error: any }>
    }>
  ): Promise<ApiResponse<T[]>> {
    const requestId = this.generateRequestId()
    const userContext = await this.getCurrentUserContext()

    try {
      return await withRetry(
        async () => {
          apiLogger.info(`Starting batch operation with ${operations.length} operations`, {
            operationCount: operations.length,
            operations: operations.map(op => op.operation),
            requestId,
            ...userContext
          })

          const results = await Promise.allSettled(
            operations.map(async ({ operation, queryFn }) => {
              try {
                const { data, error } = await queryFn(this.supabase)
                if (error) {
                  throw createApiError(error, requestId)
                }
                return data
              } catch (error) {
                const apiError = error instanceof WorklyApiError ? error : createApiError(error, requestId)
                await apiLogger.logApiError(`batch.${operation}`, apiError, { ...userContext, requestId })
                throw apiError
              }
            })
          )

          // 실패한 연산 확인
          const failures = results
            .map((result, index) => ({ result, index }))
            .filter(({ result }) => result.status === 'rejected')

          if (failures.length > 0) {
            const errorMessages = failures.map(({ result, index }) => 
              `Operation ${index + 1}: ${(result as PromiseRejectedResult).reason.message}`
            )
            
            throw new WorklyApiError(
              `Batch operation failed: ${failures.length}/${operations.length} operations failed`,
              'BATCH_OPERATION_FAILED' as any,
              400,
              { failures: errorMessages }
            )
          }

          const data = results.map(result => (result as PromiseFulfilledResult<any>).value)
          
          await apiLogger.info(`Batch operation completed successfully`, {
            operationCount: operations.length,
            successCount: data.length,
            requestId,
            ...userContext
          })

          return {
            data: data as T[],
            error: null,
            loading: false
          }
        },
        this.defaultRetryOptions
      )
    } catch (error) {
      const apiError = error instanceof WorklyApiError ? error : createApiError(error, requestId)
      
      return {
        data: null,
        error: apiError.getUserFriendlyMessage(),
        loading: false
      }
    }
  }

  /**
   * 직접 Supabase 클라이언트 접근 (특수한 경우용)
   */
  getSupabaseClient() {
    return this.supabase
  }
}

// 싱글톤 인스턴스 생성
export const apiClient = new WorklyApiClient()

// 기본 내보내기
export default apiClient