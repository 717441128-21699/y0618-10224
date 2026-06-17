import api, { type ApiResponse } from './api'
import type { SpectrumData, PreprocessParams } from '@/store/useSpectrumStore'

export interface UploadSpectrumResponse {
  id: string
  name: string
  wavelength: number[]
  intensity: number[]
  uploadedAt: string
  metadata?: Record<string, unknown>
}

export interface SpectrumListItem {
  id: string
  name: string
  uploadedAt: string
  wavelengthCount: number
  metadata?: Record<string, unknown>
}

export interface PreprocessOptions extends PreprocessParams {
  spectrumId: string
}

class SpectrumService {
  private readonly basePath = '/spectra'

  async uploadSpectrum(
    file: File
  ): Promise<ApiResponse<SpectrumData>> {
    const response = await api.upload<UploadSpectrumResponse>(
      `${this.basePath}/upload`,
      file
    )

    if (!response.success || !response.data) {
      return {
        data: null as unknown as SpectrumData,
        message: response.message || '上传失败',
        success: false,
      }
    }

    return {
      data: this.toSpectrumData(response.data),
      message: response.message,
      success: true,
    }
  }

  async uploadMultiple(
    files: File[]
  ): Promise<ApiResponse<SpectrumData[]>> {
    const formData = new FormData()
    files.forEach((file) => {
      formData.append('files', file)
    })

    const response = await api.upload<UploadSpectrumResponse[]>(
      `${this.basePath}/upload-multiple`,
      formData
    )

    if (!response.success || !response.data) {
      return {
        data: [],
        message: response.message || '批量上传失败',
        success: false,
      }
    }

    return {
      data: response.data.map((item) => this.toSpectrumData(item)),
      message: response.message,
      success: true,
    }
  }

  async getSpectrumList(): Promise<ApiResponse<SpectrumListItem[]>> {
    return api.get<SpectrumListItem[]>(`${this.basePath}`)
  }

  async getSpectrumById(id: string): Promise<ApiResponse<SpectrumData>> {
    const response = await api.get<UploadSpectrumResponse>(
      `${this.basePath}/${id}`
    )

    if (!response.success || !response.data) {
      return {
        data: null as unknown as SpectrumData,
        message: response.message || '获取谱图失败',
        success: false,
      }
    }

    return {
      data: this.toSpectrumData(response.data),
      message: response.message,
      success: true,
    }
  }

  async deleteSpectrum(id: string): Promise<ApiResponse<void>> {
    return api.delete<void>(`${this.basePath}/${id}`)
  }

  async preprocessSpectrum(
    options: PreprocessOptions
  ): Promise<ApiResponse<SpectrumData>> {
    const { spectrumId, ...params } = options
    const response = await api.post<UploadSpectrumResponse>(
      `${this.basePath}/${spectrumId}/preprocess`,
      params
    )

    if (!response.success || !response.data) {
      return {
        data: null as unknown as SpectrumData,
        message: response.message || '预处理失败',
        success: false,
      }
    }

    return {
      data: this.toSpectrumData(response.data),
      message: response.message,
      success: true,
    }
  }

  async downloadSpectrum(
    id: string,
    format: 'csv' | 'json' = 'csv'
  ): Promise<ApiResponse<Blob>> {
    try {
      const response = await fetch(`/api${this.basePath}/${id}/download?format=${format}`)
      if (!response.ok) {
        return {
          data: null as unknown as Blob,
          message: `下载失败: ${response.status}`,
          success: false,
        }
      }
      const blob = await response.blob()
      return {
        data: blob,
        success: true,
      }
    } catch (error) {
      return {
        data: null as unknown as Blob,
        message: error instanceof Error ? error.message : '下载失败',
        success: false,
      }
    }
  }

  private toSpectrumData(response: UploadSpectrumResponse): SpectrumData {
    return {
      id: response.id,
      name: response.name,
      wavelength: response.wavelength,
      intensity: response.intensity,
      uploadedAt: new Date(response.uploadedAt),
      metadata: response.metadata as Record<string, unknown>,
    }
  }
}

export const spectrumService = new SpectrumService()
export default spectrumService
