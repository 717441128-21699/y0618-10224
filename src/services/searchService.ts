import api, { type ApiResponse } from './api'
import type { SearchResult, MatchParams } from '@/store/useSpectrumStore'

export interface SearchRequest {
  spectrumId: string
  params?: Partial<MatchParams>
}

export interface SearchByDataRequest {
  wavelength: number[]
  intensity: number[]
  params?: Partial<MatchParams>
}

export interface SearchHistoryItem {
  id: string
  queryType: 'id' | 'data'
  createdAt: string
  resultCount: number
  topSimilarity: number
}

class SearchService {
  private readonly basePath = '/search'

  async searchById(
    request: SearchRequest
  ): Promise<ApiResponse<SearchResult[]>> {
    const { spectrumId, params } = request
    return api.post<SearchResult[]>(`${this.basePath}/by-id`, {
      spectrumId,
      ...params,
    })
  }

  async searchByData(
    request: SearchByDataRequest
  ): Promise<ApiResponse<SearchResult[]>> {
    const { wavelength, intensity, params } = request
    return api.post<SearchResult[]>(`${this.basePath}/by-data`, {
      wavelength,
      intensity,
      ...params,
    })
  }

  async search(
    spectrumId: string,
    params?: Partial<MatchParams>
  ): Promise<ApiResponse<SearchResult[]>> {
    return this.searchById({ spectrumId, params })
  }

  async getSearchHistory(): Promise<ApiResponse<SearchHistoryItem[]>> {
    return api.get<SearchHistoryItem[]>(`${this.basePath}/history`)
  }

  async clearSearchHistory(): Promise<ApiResponse<void>> {
    return api.delete<void>(`${this.basePath}/history`)
  }

  async getSearchHistoryItem(
    id: string
  ): Promise<ApiResponse<SearchResult[]>> {
    return api.get<SearchResult[]>(`${this.basePath}/history/${id}`)
  }

  async deleteSearchHistoryItem(id: string): Promise<ApiResponse<void>> {
    return api.delete<void>(`${this.basePath}/history/${id}`)
  }

  async getLibraryInfo(): Promise<
    ApiResponse<{
      total: number
      lastUpdated: string
      categories: string[]
    }>
  > {
    return api.get<{
      total: number
      lastUpdated: string
      categories: string[]
    }>(`${this.basePath}/library/info`)
  }

  async getLibraryCategories(): Promise<ApiResponse<string[]>> {
    return api.get<string[]>(`${this.basePath}/library/categories`)
  }

  async searchLibraryByName(
    name: string,
    category?: string
  ): Promise<
    ApiResponse<
      Array<{
        id: string
        name: string
        category?: string
        metadata?: Record<string, unknown>
      }>
    >
  > {
    return api.get<
      Array<{
        id: string
        name: string
        category?: string
        metadata?: Record<string, unknown>
      }>
    >(`${this.basePath}/library/search`, {
      params: { name, category },
    })
  }
}

export const searchService = new SearchService()
export default searchService
