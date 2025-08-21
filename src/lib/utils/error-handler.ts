import type { ApiError } from '@/types/workly-api.types'

// 확장된 에러 코드 정의
export enum ErrorCode {
  // 네트워크 관련
  NETWORK_ERROR = 'NETWORK_ERROR',
  TIMEOUT = 'TIMEOUT',
  CONNECTION_FAILED = 'CONNECTION_FAILED',
  
  // 인증 관련
  UNAUTHORIZED = 'UNAUTHORIZED',
  FORBIDDEN = 'FORBIDDEN',
  TOKEN_EXPIRED = 'TOKEN_EXPIRED',
  INVALID_CREDENTIALS = 'INVALID_CREDENTIALS',
  
  // 데이터 관련
  NOT_FOUND = 'NOT_FOUND',
  CONSTRAINT_VIOLATION = 'CONSTRAINT_VIOLATION',
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  DUPLICATE_ENTRY = 'DUPLICATE_ENTRY',
  
  // 서버 관련
  INTERNAL_SERVER_ERROR = 'INTERNAL_SERVER_ERROR',
  SERVICE_UNAVAILABLE = 'SERVICE_UNAVAILABLE',
  RATE_LIMITED = 'RATE_LIMITED',
  
  // 클라이언트 관련
  INVALID_INPUT = 'INVALID_INPUT',
  MISSING_REQUIRED_FIELD = 'MISSING_REQUIRED_FIELD',
  UNKNOWN_ERROR = 'UNKNOWN_ERROR'
}

// 확장된 ApiError 클래스
export class WorklyApiError extends Error implements ApiError {
  public readonly code: ErrorCode
  public readonly status: number
  public readonly details?: any
  public readonly timestamp: string
  public readonly requestId?: string
  public readonly retryable: boolean

  constructor(
    message: string,
    code: ErrorCode = ErrorCode.UNKNOWN_ERROR,
    status: number = 500,
    details?: any,
    requestId?: string
  ) {
    super(message)
    this.name = 'WorklyApiError'
    this.code = code
    this.status = status
    this.details = details
    this.requestId = requestId
    this.timestamp = new Date().toISOString()
    this.retryable = this.isRetryable()
    
    // Stack trace를 올바르게 설정
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, WorklyApiError)
    }
  }

  private isRetryable(): boolean {
    const retryableCodes = [
      ErrorCode.NETWORK_ERROR,
      ErrorCode.TIMEOUT,
      ErrorCode.CONNECTION_FAILED,
      ErrorCode.INTERNAL_SERVER_ERROR,
      ErrorCode.SERVICE_UNAVAILABLE,
      ErrorCode.RATE_LIMITED
    ]
    return retryableCodes.includes(this.code) || this.status >= 500
  }

  // 사용자 친화적 메시지 생성
  getUserFriendlyMessage(): string {
    const messages = {
      [ErrorCode.NETWORK_ERROR]: '네트워크 연결을 확인해주세요.',
      [ErrorCode.TIMEOUT]: '요청 시간이 초과되었습니다. 다시 시도해주세요.',
      [ErrorCode.CONNECTION_FAILED]: '서버에 연결할 수 없습니다.',
      [ErrorCode.UNAUTHORIZED]: '로그인이 필요합니다.',
      [ErrorCode.FORBIDDEN]: '이 작업을 수행할 권한이 없습니다.',
      [ErrorCode.TOKEN_EXPIRED]: '로그인이 만료되었습니다. 다시 로그인해주세요.',
      [ErrorCode.INVALID_CREDENTIALS]: '이메일 또는 비밀번호가 올바르지 않습니다.',
      [ErrorCode.NOT_FOUND]: '요청하신 정보를 찾을 수 없습니다.',
      [ErrorCode.CONSTRAINT_VIOLATION]: '데이터 제약 조건을 위반했습니다.',
      [ErrorCode.VALIDATION_ERROR]: '입력하신 정보가 올바르지 않습니다.',
      [ErrorCode.DUPLICATE_ENTRY]: '이미 존재하는 데이터입니다.',
      [ErrorCode.INTERNAL_SERVER_ERROR]: '서버에 오류가 발생했습니다. 잠시 후 다시 시도해주세요.',
      [ErrorCode.SERVICE_UNAVAILABLE]: '서비스가 일시적으로 사용할 수 없습니다.',
      [ErrorCode.RATE_LIMITED]: '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.',
      [ErrorCode.INVALID_INPUT]: '입력값이 올바르지 않습니다.',
      [ErrorCode.MISSING_REQUIRED_FIELD]: '필수 항목을 입력해주세요.',
      [ErrorCode.UNKNOWN_ERROR]: '알 수 없는 오류가 발생했습니다.'
    }

    return messages[this.code] || this.message
  }

  // JSON 직렬화
  toJSON() {
    return {
      name: this.name,
      message: this.message,
      code: this.code,
      status: this.status,
      details: this.details,
      timestamp: this.timestamp,
      requestId: this.requestId,
      retryable: this.retryable,
      userFriendlyMessage: this.getUserFriendlyMessage()
    }
  }
}

// Supabase 에러를 WorklyApiError로 변환하는 헬퍼 함수
export function createApiError(error: any, requestId?: string): WorklyApiError {
  if (error instanceof WorklyApiError) {
    return error
  }

  let code: ErrorCode
  let status: number
  let message: string

  // Supabase 에러 코드 매핑
  if (error?.code) {
    switch (error.code) {
      case 'PGRST301':
        code = ErrorCode.UNAUTHORIZED
        status = 401
        message = '권한이 없습니다'
        break
      case 'PGRST116':
        code = ErrorCode.NOT_FOUND
        status = 404
        message = '요청된 리소스를 찾을 수 없습니다'
        break
      case '23505': // Unique violation
        code = ErrorCode.DUPLICATE_ENTRY
        status = 409
        message = '이미 존재하는 데이터입니다'
        break
      case '23503': // Foreign key violation
      case '23502': // Not null violation
      case '23514': // Check violation
        code = ErrorCode.CONSTRAINT_VIOLATION
        status = 400
        message = '데이터 제약 조건 위반'
        break
      case 'invalid_grant':
      case 'invalid_request':
        code = ErrorCode.INVALID_CREDENTIALS
        status = 401
        message = '인증 정보가 올바르지 않습니다'
        break
      default:
        if (error.code.startsWith('23')) {
          code = ErrorCode.CONSTRAINT_VIOLATION
          status = 400
          message = '데이터 제약 조건 위반'
        } else {
          code = ErrorCode.UNKNOWN_ERROR
          status = 500
          message = error.message || '알 수 없는 오류가 발생했습니다'
        }
    }
  } else if (error?.name) {
    switch (error.name) {
      case 'NetworkError':
        code = ErrorCode.NETWORK_ERROR
        status = 0
        message = '네트워크 연결 오류'
        break
      case 'TimeoutError':
        code = ErrorCode.TIMEOUT
        status = 408
        message = '요청 시간 초과'
        break
      case 'AbortError':
        code = ErrorCode.TIMEOUT
        status = 408
        message = '요청이 취소되었습니다'
        break
      default:
        code = ErrorCode.UNKNOWN_ERROR
        status = 500
        message = error.message || '알 수 없는 오류가 발생했습니다'
    }
  } else {
    code = ErrorCode.UNKNOWN_ERROR
    status = 500
    message = error?.message || '알 수 없는 오류가 발생했습니다'
  }

  return new WorklyApiError(message, code, status, error, requestId)
}

// 재시도 옵션
export interface RetryOptions {
  maxAttempts: number
  baseDelay: number
  maxDelay: number
  backoffMultiplier: number
  retryCondition?: (error: WorklyApiError, attempt: number) => boolean
}

// 기본 재시도 옵션
export const DEFAULT_RETRY_OPTIONS: RetryOptions = {
  maxAttempts: 3,
  baseDelay: 1000, // 1초
  maxDelay: 10000, // 10초
  backoffMultiplier: 2,
  retryCondition: (error, attempt) => error.retryable && attempt < 3
}

// 지수 백오프로 재시도하는 함수
export async function withRetry<T>(
  operation: () => Promise<T>,
  options: Partial<RetryOptions> = {}
): Promise<T> {
  const opts = { ...DEFAULT_RETRY_OPTIONS, ...options }
  let lastError: WorklyApiError | null = null

  for (let attempt = 1; attempt <= opts.maxAttempts; attempt++) {
    try {
      return await operation()
    } catch (error) {
      const apiError = error instanceof WorklyApiError ? error : createApiError(error)
      lastError = apiError

      // 재시도 조건 확인
      if (!opts.retryCondition || !opts.retryCondition(apiError, attempt)) {
        throw apiError
      }

      // 마지막 시도인 경우 에러 던지기
      if (attempt === opts.maxAttempts) {
        throw apiError
      }

      // 백오프 딜레이 계산
      const delay = Math.min(
        opts.baseDelay * Math.pow(opts.backoffMultiplier, attempt - 1),
        opts.maxDelay
      )

      // 지터 추가 (±25%)
      const jitter = delay * 0.25 * (Math.random() * 2 - 1)
      const finalDelay = Math.max(0, delay + jitter)

      await new Promise(resolve => setTimeout(resolve, finalDelay))
    }
  }

  throw lastError
}

// 타입 검증 유틸리티
export function validateRequired<T>(
  data: any,
  fields: (keyof T)[],
  context: string = '데이터'
): void {
  const missingFields: string[] = []

  fields.forEach(field => {
    const value = data[field as string]
    if (value === null || value === undefined || value === '') {
      missingFields.push(String(field))
    }
  })

  if (missingFields.length > 0) {
    throw new WorklyApiError(
      `${context}에서 필수 필드가 누락되었습니다: ${missingFields.join(', ')}`,
      ErrorCode.MISSING_REQUIRED_FIELD,
      400,
      { missingFields, context }
    )
  }
}

// 이메일 형식 검증
export function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return emailRegex.test(email)
}

// UUID 형식 검증
export function validateUUID(uuid: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
  return uuidRegex.test(uuid)
}

// 타입 안전한 데이터 검증 함수
export function validateData<T>(
  data: any,
  validators: Partial<Record<keyof T, (value: any) => boolean | string>>,
  context: string = '데이터'
): void {
  const errors: string[] = []

  Object.entries(validators).forEach(([field, validator]) => {
    const value = data[field]
    if (value !== undefined && value !== null) {
      const result = validator!(value)
      if (result === false) {
        errors.push(`${field} 형식이 올바르지 않습니다`)
      } else if (typeof result === 'string') {
        errors.push(result)
      }
    }
  })

  if (errors.length > 0) {
    throw new WorklyApiError(
      `${context} 유효성 검증 실패: ${errors.join(', ')}`,
      ErrorCode.VALIDATION_ERROR,
      400,
      { errors, context }
    )
  }
}