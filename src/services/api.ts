export interface ApiResponse<T = unknown> {
  data: T
  message?: string
  success: boolean
}

export interface RequestOptions extends RequestInit {
  params?: Record<string, string | number | boolean | undefined>
  timeout?: number
}

class ApiClient {
  private baseUrl: string
  private defaultTimeout: number = 10000

  constructor(baseUrl: string = '') {
    this.baseUrl = baseUrl
  }

  private buildUrl(url: string, params?: RequestOptions['params']): string {
    const fullUrl = this.baseUrl + url
    if (!params) return fullUrl

    const searchParams = new URLSearchParams()
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        searchParams.append(key, String(value))
      }
    })

    const queryString = searchParams.toString()
    return queryString ? `${fullUrl}?${queryString}` : fullUrl
  }

  private async request<T>(
    url: string,
    options: RequestOptions = {}
  ): Promise<ApiResponse<T>> {
    const { params, timeout = this.defaultTimeout, headers, ...rest } = options

    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), timeout)

    try {
      const response = await fetch(this.buildUrl(url, params), {
        ...rest,
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
        signal: controller.signal,
      })

      clearTimeout(timeoutId)

      const result = await response.json()

      if (!response.ok) {
        return {
          data: null as T,
          message: result.message || `HTTP Error: ${response.status}`,
          success: false,
        }
      }

      return {
        data: result.data ?? result,
        message: result.message,
        success: true,
      }
    } catch (error) {
      clearTimeout(timeoutId)

      if (error instanceof Error && error.name === 'AbortError') {
        return {
          data: null as T,
          message: '请求超时',
          success: false,
        }
      }

      return {
        data: null as T,
        message: error instanceof Error ? error.message : '网络请求失败',
        success: false,
      }
    }
  }

  get<T>(url: string, options?: RequestOptions): Promise<ApiResponse<T>> {
    return this.request<T>(url, { ...options, method: 'GET' })
  }

  post<T>(
    url: string,
    body?: unknown,
    options?: RequestOptions
  ): Promise<ApiResponse<T>> {
    return this.request<T>(url, {
      ...options,
      method: 'POST',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  }

  put<T>(
    url: string,
    body?: unknown,
    options?: RequestOptions
  ): Promise<ApiResponse<T>> {
    return this.request<T>(url, {
      ...options,
      method: 'PUT',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  }

  patch<T>(
    url: string,
    body?: unknown,
    options?: RequestOptions
  ): Promise<ApiResponse<T>> {
    return this.request<T>(url, {
      ...options,
      method: 'PATCH',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  }

  delete<T>(url: string, options?: RequestOptions): Promise<ApiResponse<T>> {
    return this.request<T>(url, { ...options, method: 'DELETE' })
  }

  async upload<T>(
    url: string,
    file: File | FormData,
    options?: RequestOptions
  ): Promise<ApiResponse<T>> {
    const formData = file instanceof FormData ? file : new FormData()
    if (!(file instanceof FormData)) {
      formData.append('file', file)
    }

    const { headers, ...rest } = options || {}

    return this.request<T>(url, {
      ...rest,
      method: 'POST',
      body: formData as BodyInit,
      headers,
    })
  }
}

const baseUrl = import.meta.env.VITE_API_BASE_URL || '/api'

export const api = new ApiClient(baseUrl)
export default api
