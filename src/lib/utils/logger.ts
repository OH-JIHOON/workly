import type { WorklyApiError } from './error-handler'

// 로그 레벨 정의
export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3,
  FATAL = 4
}

// 로그 항목 인터페이스
export interface LogEntry {
  timestamp: string
  level: LogLevel
  message: string
  context?: string
  data?: any
  error?: WorklyApiError
  requestId?: string
  userId?: string
  workspaceId?: string
  url?: string
  userAgent?: string
  sessionId?: string
}

// 로그 전송자 인터페이스
export interface LogTransport {
  log(entry: LogEntry): Promise<void> | void
}

// 콘솔 로그 전송자
class ConsoleTransport implements LogTransport {
  log(entry: LogEntry): void {
    const { timestamp, level, message, context, data, error } = entry
    const levelName = LogLevel[level].toLowerCase()
    const contextStr = context ? `[${context}] ` : ''
    
    const logMessage = `${timestamp} [${levelName.toUpperCase()}] ${contextStr}${message}`
    
    switch (level) {
      case LogLevel.DEBUG:
        console.debug(logMessage, data, error)
        break
      case LogLevel.INFO:
        console.info(logMessage, data)
        break
      case LogLevel.WARN:
        console.warn(logMessage, data, error)
        break
      case LogLevel.ERROR:
      case LogLevel.FATAL:
        console.error(logMessage, data, error)
        break
    }
  }
}

// 로컬 스토리지 로그 전송자 (클라이언트 사이드)
class LocalStorageTransport implements LogTransport {
  private readonly maxEntries = 1000
  private readonly storageKey = 'workly_logs'

  log(entry: LogEntry): void {
    if (typeof window === 'undefined') return

    try {
      const existingLogs = this.getLogs()
      const newLogs = [...existingLogs, entry].slice(-this.maxEntries)
      
      localStorage.setItem(this.storageKey, JSON.stringify(newLogs))
    } catch (error) {
      // localStorage 오류는 무시 (용량 초과 등)
      console.warn('Failed to save log to localStorage:', error)
    }
  }

  getLogs(): LogEntry[] {
    if (typeof window === 'undefined') return []

    try {
      const logs = localStorage.getItem(this.storageKey)
      return logs ? JSON.parse(logs) : []
    } catch (error) {
      console.warn('Failed to retrieve logs from localStorage:', error)
      return []
    }
  }

  clearLogs(): void {
    if (typeof window === 'undefined') return
    localStorage.removeItem(this.storageKey)
  }

  exportLogs(): string {
    const logs = this.getLogs()
    return JSON.stringify(logs, null, 2)
  }
}

// 원격 로그 전송자 (향후 확장용)
class RemoteTransport implements LogTransport {
  private readonly endpoint: string
  private readonly batchSize = 10
  private readonly flushInterval = 30000 // 30초
  private buffer: LogEntry[] = []
  private flushTimer?: NodeJS.Timeout

  constructor(endpoint: string) {
    this.endpoint = endpoint
    this.scheduleFlush()
  }

  log(entry: LogEntry): void {
    this.buffer.push(entry)
    
    if (this.buffer.length >= this.batchSize) {
      this.flush()
    }
  }

  private async flush(): Promise<void> {
    if (this.buffer.length === 0) return

    const logs = [...this.buffer]
    this.buffer = []

    try {
      await fetch(this.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ logs })
      })
    } catch (error) {
      // 원격 전송 실패 시 콘솔로 기록
      console.error('Failed to send logs to remote endpoint:', error)
      // 실패한 로그들을 다시 버퍼에 추가 (선택사항)
    }
  }

  private scheduleFlush(): void {
    this.flushTimer = setTimeout(() => {
      this.flush().finally(() => this.scheduleFlush())
    }, this.flushInterval)
  }

  destroy(): void {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer)
    }
    this.flush() // 마지막으로 남은 로그들 전송
  }
}

// 로거 클래스
export class Logger {
  private transports: LogTransport[] = []
  private minLevel: LogLevel = LogLevel.INFO
  private context?: string
  private defaultMetadata: Partial<LogEntry> = {}

  constructor(context?: string) {
    this.context = context
    
    // 기본 전송자 추가
    this.addTransport(new ConsoleTransport())
    
    // 프로덕션이 아닌 경우에만 로컬 스토리지에 저장
    if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') {
      this.addTransport(new LocalStorageTransport())
    }

    // 환경별 로그 레벨 설정
    if (process.env.NODE_ENV === 'production') {
      this.minLevel = LogLevel.WARN
    } else if (process.env.NODE_ENV === 'development') {
      this.minLevel = LogLevel.DEBUG
    }
  }

  addTransport(transport: LogTransport): void {
    this.transports.push(transport)
  }

  setMinLevel(level: LogLevel): void {
    this.minLevel = level
  }

  setDefaultMetadata(metadata: Partial<LogEntry>): void {
    this.defaultMetadata = { ...this.defaultMetadata, ...metadata }
  }

  private async log(
    level: LogLevel,
    message: string,
    data?: any,
    error?: WorklyApiError,
    metadata?: Partial<LogEntry>
  ): Promise<void> {
    if (level < this.minLevel) return

    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      context: this.context,
      data,
      error,
      ...this.defaultMetadata,
      ...metadata
    }

    // 모든 전송자에게 로그 전달
    await Promise.allSettled(
      this.transports.map(transport => transport.log(entry))
    )
  }

  debug(message: string, data?: any, metadata?: Partial<LogEntry>): Promise<void> {
    return this.log(LogLevel.DEBUG, message, data, undefined, metadata)
  }

  info(message: string, data?: any, metadata?: Partial<LogEntry>): Promise<void> {
    return this.log(LogLevel.INFO, message, data, undefined, metadata)
  }

  warn(message: string, data?: any, error?: WorklyApiError, metadata?: Partial<LogEntry>): Promise<void> {
    return this.log(LogLevel.WARN, message, data, error, metadata)
  }

  error(message: string, error?: WorklyApiError, data?: any, metadata?: Partial<LogEntry>): Promise<void> {
    return this.log(LogLevel.ERROR, message, data, error, metadata)
  }

  fatal(message: string, error?: WorklyApiError, data?: any, metadata?: Partial<LogEntry>): Promise<void> {
    return this.log(LogLevel.FATAL, message, data, error, metadata)
  }

  // API 에러 전용 로깅 메소드
  logApiError(
    operation: string,
    error: WorklyApiError,
    context?: { userId?: string; workspaceId?: string; requestId?: string }
  ): Promise<void> {
    return this.error(
      `API operation failed: ${operation}`,
      error,
      {
        operation,
        errorCode: error.code,
        statusCode: error.status,
        retryable: error.retryable
      },
      context
    )
  }

  // API 성공 로깅 (선택사항)
  logApiSuccess(
    operation: string,
    duration?: number,
    context?: { userId?: string; workspaceId?: string; requestId?: string }
  ): Promise<void> {
    return this.info(
      `API operation succeeded: ${operation}`,
      {
        operation,
        duration
      },
      context
    )
  }

  // 사용자 액션 로깅
  logUserAction(
    action: string,
    details?: any,
    context?: { userId?: string; workspaceId?: string }
  ): Promise<void> {
    return this.info(
      `User action: ${action}`,
      {
        action,
        ...details
      },
      context
    )
  }

  // 성능 메트릭 로깅
  logPerformance(
    operation: string,
    duration: number,
    metadata?: any
  ): Promise<void> {
    const level = duration > 5000 ? LogLevel.WARN : LogLevel.INFO
    return this.log(
      level,
      `Performance: ${operation} took ${duration}ms`,
      {
        operation,
        duration,
        ...metadata
      }
    )
  }

  // 자식 로거 생성 (특정 컨텍스트용)
  child(context: string, metadata?: Partial<LogEntry>): Logger {
    const childLogger = new Logger(`${this.context ? this.context + ':' : ''}${context}`)
    childLogger.transports = this.transports
    childLogger.minLevel = this.minLevel
    childLogger.defaultMetadata = { ...this.defaultMetadata, ...metadata }
    return childLogger
  }
}

// 전역 로거 인스턴스들
export const logger = new Logger()
export const apiLogger = logger.child('api')
export const uiLogger = logger.child('ui')
export const authLogger = logger.child('auth')

// 브라우저 환경에서 전역 에러 핸들러 설정
if (typeof window !== 'undefined') {
  window.addEventListener('error', (event) => {
    logger.error('Uncaught error', undefined, {
      message: event.message,
      filename: event.filename,
      lineno: event.lineno,
      colno: event.colno,
      error: event.error
    })
  })

  window.addEventListener('unhandledrejection', (event) => {
    logger.error('Unhandled promise rejection', undefined, {
      reason: event.reason
    })
  })
}

// 성능 모니터링을 위한 유틸리티
export function withPerformanceLogging<T>(
  operation: string,
  fn: () => Promise<T>,
  logger: Logger = apiLogger
): Promise<T> {
  const start = performance.now()
  
  return fn()
    .then(result => {
      const duration = performance.now() - start
      logger.logPerformance(operation, duration)
      return result
    })
    .catch(error => {
      const duration = performance.now() - start
      logger.logPerformance(operation, duration, { failed: true })
      throw error
    })
}

export { LocalStorageTransport, RemoteTransport }