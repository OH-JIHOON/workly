import { useCallback, useState } from 'react'
import { WorklyApiError, ErrorCode } from '../utils/error-handler'
import { uiLogger } from '../utils/logger'

// 에러 상태 인터페이스
export interface ErrorState {
  error: WorklyApiError | null
  isError: boolean
  errorMessage: string | null
  userFriendlyMessage: string | null
  isRetryable: boolean
}

// 초기 에러 상태
const initialErrorState: ErrorState = {
  error: null,
  isError: false,
  errorMessage: null,
  userFriendlyMessage: null,
  isRetryable: false
}

// 에러 핸들러 훅
export function useErrorHandler() {
  const [errorState, setErrorState] = useState<ErrorState>(initialErrorState)

  // 에러 설정
  const setError = useCallback((error: unknown, context?: string) => {
    const apiError = error instanceof WorklyApiError 
      ? error 
      : new WorklyApiError(
          error instanceof Error ? error.message : '알 수 없는 오류가 발생했습니다',
          ErrorCode.UNKNOWN_ERROR
        )

    // UI 에러 로깅
    uiLogger.error('UI Error occurred', apiError, { context })

    setErrorState({
      error: apiError,
      isError: true,
      errorMessage: apiError.message,
      userFriendlyMessage: apiError.getUserFriendlyMessage(),
      isRetryable: apiError.retryable
    })
  }, [])

  // 에러 클리어
  const clearError = useCallback(() => {
    setErrorState(initialErrorState)
  }, [])

  // 특정 에러 코드 확인
  const hasErrorCode = useCallback((code: ErrorCode) => {
    return errorState.error?.code === code
  }, [errorState.error])

  // 네트워크 에러인지 확인
  const isNetworkError = useCallback(() => {
    return hasErrorCode(ErrorCode.NETWORK_ERROR) || 
           hasErrorCode(ErrorCode.CONNECTION_FAILED) || 
           hasErrorCode(ErrorCode.TIMEOUT)
  }, [hasErrorCode])

  // 인증 에러인지 확인
  const isAuthError = useCallback(() => {
    return hasErrorCode(ErrorCode.UNAUTHORIZED) || 
           hasErrorCode(ErrorCode.FORBIDDEN) || 
           hasErrorCode(ErrorCode.TOKEN_EXPIRED)
  }, [hasErrorCode])

  // 검증 에러인지 확인
  const isValidationError = useCallback(() => {
    return hasErrorCode(ErrorCode.VALIDATION_ERROR) || 
           hasErrorCode(ErrorCode.MISSING_REQUIRED_FIELD) || 
           hasErrorCode(ErrorCode.INVALID_INPUT)
  }, [hasErrorCode])

  // 에러 재시도 함수
  const retry = useCallback(async (
    operation: () => Promise<void>,
    maxAttempts: number = 3
  ) => {
    if (!errorState.isRetryable) {
      throw new WorklyApiError(
        '이 오류는 재시도할 수 없습니다',
        ErrorCode.UNKNOWN_ERROR
      )
    }

    clearError()

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        await operation()
        return // 성공
      } catch (error) {
        if (attempt === maxAttempts) {
          setError(error, 'retry')
          throw error
        }
        
        // 지수 백오프 적용
        const delay = Math.min(1000 * Math.pow(2, attempt - 1), 10000)
        await new Promise(resolve => setTimeout(resolve, delay))
      }
    }
  }, [errorState.isRetryable, clearError, setError])

  return {
    ...errorState,
    setError,
    clearError,
    hasErrorCode,
    isNetworkError,
    isAuthError,
    isValidationError,
    retry
  }
}

// 전역 에러 핸들러 훅
export function useGlobalErrorHandler() {
  const { setError } = useErrorHandler()

  // 전역 에러 리스너 설정
  const setupGlobalHandlers = useCallback(() => {
    const handleError = (event: ErrorEvent) => {
      uiLogger.error('Global error', undefined, {
        message: event.message,
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
        error: event.error
      })
    }

    const handleRejection = (event: PromiseRejectionEvent) => {
      uiLogger.error('Unhandled promise rejection', undefined, {
        reason: event.reason
      })
      
      setError(event.reason, 'unhandled_rejection')
    }

    window.addEventListener('error', handleError)
    window.addEventListener('unhandledrejection', handleRejection)

    return () => {
      window.removeEventListener('error', handleError)
      window.removeEventListener('unhandledrejection', handleRejection)
    }
  }, [setError])

  return { setupGlobalHandlers }
}

// API 호출용 에러 핸들러 훅
export function useApiErrorHandler() {
  const { setError, clearError } = useErrorHandler()

  const handleApiCall = useCallback(async <T>(
    apiCall: () => Promise<T>,
    context?: string
  ): Promise<T> => {
    try {
      clearError()
      const result = await apiCall()
      return result
    } catch (error) {
      setError(error, context)
      throw error
    }
  }, [setError, clearError])

  return { handleApiCall }
}

// 에러 토스트 표시용 훅
export function useErrorToast() {
  const showError = useCallback((
    error: WorklyApiError | Error | string,
    options?: {
      duration?: number
      position?: 'top' | 'bottom'
      showRetry?: boolean
      onRetry?: () => void
    }
  ) => {
    const message = error instanceof WorklyApiError 
      ? error.getUserFriendlyMessage()
      : error instanceof Error 
      ? error.message 
      : error

    // 여기서 실제 토스트 라이브러리와 연동
    // 예: toast.error(message, options)
    console.error('[Error Toast]', message, options)
    
    // UI 로깅
    uiLogger.error('Error toast displayed', undefined, {
      message,
      options
    })
  }, [])

  const showSuccess = useCallback((message: string) => {
    // 여기서 실제 토스트 라이브러리와 연동
    // 예: toast.success(message)
    console.log('[Success Toast]', message)
    
    uiLogger.info('Success toast displayed', { message })
  }, [])

  return { showError, showSuccess }
}

// 에러 바운더리용 에러 핸들러
export function createErrorBoundaryHandler() {
  return (error: Error, errorInfo: { componentStack: string }) => {
    const apiError = new WorklyApiError(
      error.message,
      ErrorCode.UNKNOWN_ERROR,
      500,
      { 
        componentStack: errorInfo.componentStack,
        stack: error.stack 
      }
    )

    uiLogger.error('React Error Boundary caught error', apiError, {
      componentStack: errorInfo.componentStack
    })

    // 에러 리포팅 서비스로 전송 (선택사항)
    // reportErrorToService(apiError)
  }
}