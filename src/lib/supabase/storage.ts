/**
 * Supabase Storage 서비스
 * 
 * 채팅 파일 첨부 및 기타 파일 업로드/다운로드 기능을 제공합니다.
 */

import { createClient } from './client'

export interface UploadOptions {
  bucket: string
  path: string
  file: File
  onProgress?: (progress: number) => void
}

export interface UploadResult {
  success: boolean
  url?: string
  path?: string
  error?: string
}

/**
 * Supabase Storage 클라이언트 서비스
 */
class SupabaseStorageService {
  private client = createClient()

  /**
   * 파일을 Supabase Storage에 업로드
   */
  async uploadFile({
    bucket,
    path,
    file,
    onProgress
  }: UploadOptions): Promise<UploadResult> {
    try {
      // 파일 업로드
      const { data, error } = await this.client.storage
        .from(bucket)
        .upload(path, file, {
          cacheControl: '3600',
          upsert: false
        })

      if (error) {
        console.error('Storage upload error:', error)
        return {
          success: false,
          error: error.message
        }
      }

      // 공개 URL 생성
      const { data: publicUrlData } = this.client.storage
        .from(bucket)
        .getPublicUrl(data.path)

      return {
        success: true,
        url: publicUrlData.publicUrl,
        path: data.path
      }
    } catch (error: any) {
      console.error('File upload failed:', error)
      return {
        success: false,
        error: error.message || '파일 업로드 중 오류가 발생했습니다.'
      }
    }
  }

  /**
   * 채팅 파일 업로드 (특화된 경로 생성)
   */
  async uploadChatFile(
    workspaceId: string,
    userId: string,
    file: File,
    onProgress?: (progress: number) => void
  ): Promise<UploadResult> {
    // 고유한 파일 경로 생성
    const timestamp = Date.now()
    const randomId = Math.random().toString(36).substring(2, 8)
    const fileExtension = file.name.split('.').pop() || 'unknown'
    const fileName = `${timestamp}-${randomId}.${fileExtension}`
    const filePath = `workspaces/${workspaceId}/chat/${userId}/${fileName}`

    return this.uploadFile({
      bucket: 'chat-attachments',
      path: filePath,
      file,
      onProgress
    })
  }

  /**
   * 파일 삭제
   */
  async deleteFile(bucket: string, path: string): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await this.client.storage
        .from(bucket)
        .remove([path])

      if (error) {
        return {
          success: false,
          error: error.message
        }
      }

      return { success: true }
    } catch (error: any) {
      return {
        success: false,
        error: error.message || '파일 삭제 중 오류가 발생했습니다.'
      }
    }
  }

  /**
   * 파일 다운로드 URL 생성
   */
  getDownloadUrl(bucket: string, path: string): string {
    const { data } = this.client.storage
      .from(bucket)
      .getPublicUrl(path)

    return data.publicUrl
  }

  /**
   * 버킷 내 파일 목록 조회
   */
  async listFiles(
    bucket: string,
    prefix?: string,
    limit = 100
  ): Promise<{ success: boolean; files?: any[]; error?: string }> {
    try {
      const { data, error } = await this.client.storage
        .from(bucket)
        .list(prefix, {
          limit,
          sortBy: { column: 'created_at', order: 'desc' }
        })

      if (error) {
        return {
          success: false,
          error: error.message
        }
      }

      return {
        success: true,
        files: data || []
      }
    } catch (error: any) {
      return {
        success: false,
        error: error.message || '파일 목록 조회 중 오류가 발생했습니다.'
      }
    }
  }

  /**
   * 파일 크기 제한 검증
   */
  validateFileSize(file: File, maxSize: number): { valid: boolean; error?: string } {
    if (file.size > maxSize) {
      const maxSizeMB = Math.round(maxSize / (1024 * 1024))
      const fileSizeMB = Math.round(file.size / (1024 * 1024))
      
      return {
        valid: false,
        error: `파일 크기가 너무 큽니다. 최대 ${maxSizeMB}MB까지 업로드할 수 있습니다. (현재 파일: ${fileSizeMB}MB)`
      }
    }

    return { valid: true }
  }

  /**
   * 파일 타입 검증
   */
  validateFileType(
    file: File,
    allowedTypes: string[]
  ): { valid: boolean; error?: string } {
    const isAllowedType = allowedTypes.some(type => {
      if (type.includes('*')) {
        // MIME 타입 패턴 매칭 (예: image/*)
        return file.type.startsWith(type.replace('*', ''))
      }
      if (type.startsWith('.')) {
        // 파일 확장자 매칭
        return file.name.toLowerCase().endsWith(type.toLowerCase())
      }
      // 정확한 MIME 타입 매칭
      return file.type === type
    })

    if (!isAllowedType) {
      return {
        valid: false,
        error: `지원하지 않는 파일 형식입니다: ${file.name}`
      }
    }

    return { valid: true }
  }

  /**
   * 파일 메타데이터 추출
   */
  async getFileMetadata(file: File): Promise<{
    name: string
    size: number
    type: string
    extension: string
    isImage: boolean
    dimensions?: { width: number; height: number }
  }> {
    const extension = file.name.split('.').pop()?.toLowerCase() || ''
    const isImage = file.type.startsWith('image/')

    const metadata = {
      name: file.name,
      size: file.size,
      type: file.type,
      extension,
      isImage
    }

    // 이미지인 경우 차원 정보 추가
    if (isImage) {
      try {
        const dimensions = await this.getImageDimensions(file)
        return { ...metadata, dimensions }
      } catch (error) {
        console.warn('Failed to get image dimensions:', error)
      }
    }

    return metadata
  }

  /**
   * 이미지 차원 정보 추출
   */
  private getImageDimensions(file: File): Promise<{ width: number; height: number }> {
    return new Promise((resolve, reject) => {
      const img = new Image()
      const url = URL.createObjectURL(file)

      img.onload = () => {
        URL.revokeObjectURL(url)
        resolve({
          width: img.naturalWidth,
          height: img.naturalHeight
        })
      }

      img.onerror = () => {
        URL.revokeObjectURL(url)
        reject(new Error('Failed to load image'))
      }

      img.src = url
    })
  }
}

// 싱글톤 인스턴스 생성
export const storageService = new SupabaseStorageService()

/**
 * 채팅 파일 첨부를 위한 헬퍼 함수들
 */
export const chatFileHelpers = {
  /**
   * 지원되는 파일 타입 목록
   */
  ALLOWED_FILE_TYPES: [
    // 이미지
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp',
    'image/svg+xml',
    // 문서
    'application/pdf',
    'text/plain',
    'text/markdown',
    // Microsoft Office
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
    'application/vnd.openxmlformats-officedocument.presentationml.presentation', // .pptx
    'application/msword', // .doc
    'application/vnd.ms-excel', // .xls
    'application/vnd.ms-powerpoint', // .ppt
    // 압축 파일
    'application/zip',
    'application/x-rar-compressed',
    // 기타
    'application/json',
    'text/csv'
  ],

  /**
   * 최대 파일 크기 (10MB)
   */
  MAX_FILE_SIZE: 10 * 1024 * 1024,

  /**
   * 파일 타입별 아이콘 매핑
   */
  getFileIcon: (fileType: string, fileName?: string): string => {
    if (fileType.startsWith('image/')) return '🖼️'
    if (fileType.includes('pdf')) return '📄'
    if (fileType.includes('word') || fileName?.endsWith('.docx') || fileName?.endsWith('.doc')) return '📝'
    if (fileType.includes('excel') || fileName?.endsWith('.xlsx') || fileName?.endsWith('.xls')) return '📊'
    if (fileType.includes('powerpoint') || fileName?.endsWith('.pptx') || fileName?.endsWith('.ppt')) return '📊'
    if (fileType.includes('zip') || fileType.includes('rar')) return '🗜️'
    if (fileType.includes('text') || fileType.includes('json') || fileType.includes('csv')) return '📄'
    return '📎'
  },

  /**
   * 파일 크기를 읽기 쉬운 형태로 포맷
   */
  formatFileSize: (bytes: number): string => {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }
}

export default storageService