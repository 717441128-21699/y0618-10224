import { create } from 'zustand'
import type {
  BaselineMethod,
  ALSParams,
  PolynomialParams,
  SmoothingMethod,
  SavitzkyGolayParams,
  MovingAverageParams,
  NormalizationMethod,
  PeakDetectionParams,
  ProcessingStep,
  SpectrumData as SpectrumDataType,
} from '../types/spectrum'

export interface SpectrumStoreData {
  id: string
  name: string
  wavelength: number[]
  intensity: number[]
  uploadedAt: Date
  metadata?: Record<string, unknown>
}

export interface BaselineConfig {
  enabled: boolean
  method: BaselineMethod
  alsParams: Required<ALSParams>
  polynomialParams: Required<PolynomialParams>
}

export interface SmoothingConfig {
  enabled: boolean
  method: SmoothingMethod
  sgParams: Required<SavitzkyGolayParams>
  maParams: Required<Omit<MovingAverageParams, 'mode'>>
}

export interface NormalizationConfig {
  enabled: boolean
  method: NormalizationMethod | 'SNV'
}

export interface PeakConfig {
  enabled: boolean
  params: Required<Omit<PeakDetectionParams, 'minWidth' | 'maxWidth' | 'minProminence'>>
}

export interface PreprocessConfig {
  baseline: BaselineConfig
  smoothing: SmoothingConfig
  normalization: NormalizationConfig
  peak: PeakConfig
}

export interface SavedPipeline {
  id: string
  name: string
  config: PreprocessConfig
  steps: ProcessingStep[]
  createdAt: number
}

export interface MatchParams {
  similarityThreshold: number
  topK: number
  method: 'cosine' | 'euclidean' | 'pearson' | 'dot_product'
}

export interface SearchResult {
  id: string
  spectrumId: string
  name: string
  similarity: number
  metadata?: Record<string, unknown>
}

export interface HistoryState {
  past: SpectrumStoreData[][]
  future: SpectrumStoreData[][]
}

interface SpectrumStore {
  spectra: SpectrumStoreData[]
  preprocessConfig: PreprocessConfig
  selectedSpectrumId: string | null
  searchResults: SearchResult[]
  matchParams: MatchParams
  history: HistoryState
  processingSteps: ProcessingStep[]
  savedPipelines: SavedPipeline[]
  addSpectrum: (spectrum: SpectrumStoreData) => void
  removeSpectrum: (id: string) => void
  updateSpectrum: (id: string, data: Partial<SpectrumStoreData>) => void
  setSelectedSpectrum: (id: string | null) => void
  setBaselineConfig: (config: Partial<BaselineConfig>) => void
  setSmoothingConfig: (config: Partial<SmoothingConfig>) => void
  setNormalizationConfig: (config: Partial<NormalizationConfig>) => void
  setPeakConfig: (config: Partial<PeakConfig>) => void
  setMatchParams: (params: Partial<MatchParams>) => void
  setSearchResults: (results: SearchResult[]) => void
  clearSearchResults: () => void
  addProcessingStep: (step: ProcessingStep) => void
  clearProcessingSteps: () => void
  savePipeline: (name: string) => void
  deletePipeline: (id: string) => void
  loadPipeline: (id: string) => void
  undo: () => void
  redo: () => void
  canUndo: () => boolean
  canRedo: () => boolean
}

const defaultALSParams: Required<ALSParams> = {
  lambda: 1e6,
  p: 0.05,
  maxIterations: 50,
  tolerance: 1e-6,
}

const defaultPolynomialParams: Required<PolynomialParams> = {
  order: 3,
  quantile: 0.1,
}

const defaultSGParams: Required<SavitzkyGolayParams> = {
  windowSize: 5,
  order: 2,
  derivativeOrder: 0,
}

const defaultMAParams: Required<Omit<MovingAverageParams, 'mode'>> = {
  windowSize: 5,
}

const defaultPeakParams: Required<Omit<PeakDetectionParams, 'minWidth' | 'maxWidth' | 'minProminence'>> = {
  minHeight: 0,
  minDistance: 1,
  threshold: 0,
}

const defaultPreprocessConfig: PreprocessConfig = {
  baseline: {
    enabled: false,
    method: 'ALS',
    alsParams: { ...defaultALSParams },
    polynomialParams: { ...defaultPolynomialParams },
  },
  smoothing: {
    enabled: false,
    method: 'SAVITZKY_GOLAY',
    sgParams: { ...defaultSGParams },
    maParams: { ...defaultMAParams },
  },
  normalization: {
    enabled: false,
    method: 'MIN_MAX',
  },
  peak: {
    enabled: false,
    params: { ...defaultPeakParams },
  },
}

const defaultMatchParams: MatchParams = {
  similarityThreshold: 0.8,
  topK: 10,
  method: 'cosine',
}

export const useSpectrumStore = create<SpectrumStore>((set, get) => ({
  spectra: [],
  preprocessConfig: defaultPreprocessConfig,
  selectedSpectrumId: null,
  searchResults: [],
  matchParams: defaultMatchParams,
  history: {
    past: [],
    future: [],
  },
  processingSteps: [],
  savedPipelines: [],

  addSpectrum: (spectrum) => {
    const { spectra, history } = get()
    set({
      spectra: [...spectra, spectrum],
      history: {
        past: [...history.past, spectra],
        future: [],
      },
    })
  },

  removeSpectrum: (id) => {
    const { spectra, history, selectedSpectrumId } = get()
    const newSpectra = spectra.filter((s) => s.id !== id)
    set({
      spectra: newSpectra,
      selectedSpectrumId: selectedSpectrumId === id ? null : selectedSpectrumId,
      history: {
        past: [...history.past, spectra],
        future: [],
      },
    })
  },

  updateSpectrum: (id, data) => {
    const { spectra, history } = get()
    const newSpectra = spectra.map((s) =>
      s.id === id ? { ...s, ...data } : s
    )
    set({
      spectra: newSpectra,
      history: {
        past: [...history.past, spectra],
        future: [],
      },
    })
  },

  setSelectedSpectrum: (id) => {
    set({ selectedSpectrumId: id })
  },

  setBaselineConfig: (config) => {
    set((state) => ({
      preprocessConfig: {
        ...state.preprocessConfig,
        baseline: { ...state.preprocessConfig.baseline, ...config },
      },
    }))
  },

  setSmoothingConfig: (config) => {
    set((state) => ({
      preprocessConfig: {
        ...state.preprocessConfig,
        smoothing: { ...state.preprocessConfig.smoothing, ...config },
      },
    }))
  },

  setNormalizationConfig: (config) => {
    set((state) => ({
      preprocessConfig: {
        ...state.preprocessConfig,
        normalization: { ...state.preprocessConfig.normalization, ...config },
      },
    }))
  },

  setPeakConfig: (config) => {
    set((state) => ({
      preprocessConfig: {
        ...state.preprocessConfig,
        peak: {
          ...state.preprocessConfig.peak,
          ...config,
          params: { ...state.preprocessConfig.peak.params, ...config.params },
        },
      },
    }))
  },

  setMatchParams: (params) => {
    set((state) => ({
      matchParams: { ...state.matchParams, ...params },
    }))
  },

  setSearchResults: (results) => {
    set({ searchResults: results })
  },

  clearSearchResults: () => {
    set({ searchResults: [] })
  },

  addProcessingStep: (step) => {
    set((state) => ({
      processingSteps: [...state.processingSteps, step],
    }))
  },

  clearProcessingSteps: () => {
    set({ processingSteps: [] })
  },

  savePipeline: (name) => {
    const { preprocessConfig, processingSteps, savedPipelines } = get()
    const pipeline: SavedPipeline = {
      id: Math.random().toString(36).substring(2, 10),
      name,
      config: JSON.parse(JSON.stringify(preprocessConfig)),
      steps: JSON.parse(JSON.stringify(processingSteps)),
      createdAt: Date.now(),
    }
    set({ savedPipelines: [...savedPipelines, pipeline] })
  },

  deletePipeline: (id) => {
    const { savedPipelines } = get()
    set({ savedPipelines: savedPipelines.filter((p) => p.id !== id) })
  },

  loadPipeline: (id) => {
    const { savedPipelines } = get()
    const pipeline = savedPipelines.find((p) => p.id === id)
    if (pipeline) {
      set({
        preprocessConfig: JSON.parse(JSON.stringify(pipeline.config)),
        processingSteps: JSON.parse(JSON.stringify(pipeline.steps)),
      })
    }
  },

  undo: () => {
    const { history, spectra } = get()
    if (history.past.length === 0) return
    const previous = history.past[history.past.length - 1]
    const newPast = history.past.slice(0, -1)
    set({
      spectra: previous,
      history: {
        past: newPast,
        future: [spectra, ...history.future],
      },
    })
  },

  redo: () => {
    const { history, spectra } = get()
    if (history.future.length === 0) return
    const next = history.future[0]
    const newFuture = history.future.slice(1)
    set({
      spectra: next,
      history: {
        past: [...history.past, spectra],
        future: newFuture,
      },
    })
  },

  canUndo: () => get().history.past.length > 0,
  canRedo: () => get().history.future.length > 0,
}))

export interface PreprocessParams {
  smoothWindowSize: number
  baselineCorrection: boolean
  normalize: boolean
  derivativeOrder: 0 | 1 | 2
}

export type SpectrumData = SpectrumStoreData
