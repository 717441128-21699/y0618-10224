import api from './api'
import { searchSpectrumLibrary } from '@/utils/spectrum/matching'
import type {
  SpectrumPoint,
  SpectrumData as SpectrumDataType,
  MatchingMethod,
} from '@/types/spectrum'
import type { SpectrumType } from '@/components/ui/SpectrumTypeBadge'

export interface LibraryEntry {
  id: string
  name: string
  type: SpectrumType
  formula: string
  molecularWeight: number
  casNumber: string
  description: string
  source: string
  x: number[]
  y: number[]
  xLabel?: string
  yLabel?: string
}

export interface LibrarySearchHit {
  id: string
  spectrumId: string
  name: string
  similarity: number
  metadata: Record<string, unknown>
}

const cache = new Map<string, LibraryEntry[]>()

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api'

function toSpectrumData(entry: LibraryEntry): SpectrumDataType {
  return {
    id: entry.id,
    name: entry.name,
    points: entry.x.map((x, i) => ({ x, y: entry.y[i] }) as SpectrumPoint),
    metadata: {},
  }
}

function methodKeyToEnum(method: string): MatchingMethod {
  switch (method) {
    case 'euclidean':
      return 'EUCLIDEAN'
    case 'pearson':
      return 'PEARSON'
    case 'dot_product':
      return 'DOT_PRODUCT'
    case 'cosine':
    default:
      return 'COSINE'
  }
}

export async function loadLibrary(type?: SpectrumType): Promise<LibraryEntry[]> {
  const key = type || 'ALL'
  const cached = cache.get(key)
  if (cached) return cached

  const resp = await api.get<LibraryEntry[]>('/spectra/library', {
    params: { type: type || undefined },
  })
  if (!resp.success || !resp.data) {
    throw new Error(resp.message || '加载谱库失败')
  }
  const entries = (resp.data as LibraryEntry[]).filter(
    (e) => Array.isArray(e.x) && e.x.length > 0,
  )
  cache.set(key, entries)
  return entries
}

export function clearLibraryCache(): void {
  cache.clear()
}

export async function searchLibrary(
  queryPoints: SpectrumPoint[],
  method: string,
  topN: number,
  type?: SpectrumType,
): Promise<LibrarySearchHit[]> {
  const library = await loadLibrary(type)
  if (library.length === 0) return []

  const querySpectrum: SpectrumDataType = {
    id: 'query',
    name: 'query',
    points: queryPoints,
    metadata: {},
  }
  const libraryData = library.map(toSpectrumData)

  const results = searchSpectrumLibrary(
    querySpectrum,
    libraryData,
    methodKeyToEnum(method),
    Math.max(1, topN),
  )

  const entryMap = new Map(library.map((e) => [e.id, e]))
  return results.map((r) => {
    const entry = entryMap.get(r.spectrum.id)
    const score = Math.max(0, Math.min(1, r.match.score))
    return {
      id: r.spectrum.id,
      spectrumId: r.spectrum.id,
      name: entry?.name || r.spectrum.name,
      similarity: score,
      metadata: {
        casNumber: entry?.casNumber || '',
        formula: entry?.formula || '',
        spectrumType: entry?.type || type,
        molecularWeight: entry?.molecularWeight || 0,
        source: entry?.source || '',
        description: entry?.description || '',
        wavelength: entry?.x || [],
        intensity: entry?.y || [],
        rank: r.rank,
        method,
        distance: r.match.distance,
      },
    } as LibrarySearchHit
  })
}

export interface ImportLog {
  filename: string
  status: 'success' | 'error'
  message: string
  id?: string
}

export interface ImportResult {
  logs: ImportLog[]
  successCount: number
  total: number
}

export async function importSpectraFiles(
  files: File[],
  type: SpectrumType,
): Promise<ImportResult> {
  const formData = new FormData()
  files.forEach((f) => formData.append('files', f))
  formData.append('type', type)

  const resp = await fetch(`${API_BASE}/spectra/import`, {
    method: 'POST',
    body: formData,
  })
  const json = await resp.json()
  if (!resp.ok || !json.success) {
    throw new Error(json.error || '导入失败')
  }
  clearLibraryCache()
  return json.data as ImportResult
}
