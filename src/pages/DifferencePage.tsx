import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Search,
  Minus,
  ChevronDown,
  Check,
  SlidersHorizontal,
  LineChart,
  ScanLine,
  X,
  AlertCircle,
  Trophy,
  Hash,
  Beaker,
  ListChecks,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useSpectrumStore } from '@/store/useSpectrumStore'
import type { SearchResult } from '@/store/useSpectrumStore'
import SpectrumCanvas from '@/components/spectrum/SpectrumCanvas'
import { SimilarityBar } from '@/components/ui/SimilarityBar'
import { ConfidenceBadge, type ConfidenceLevel } from '@/components/ui/ConfidenceBadge'
import { SpectrumTypeBadge, type SpectrumType } from '@/components/ui/SpectrumTypeBadge'
import type { SpectrumData, SpectrumPoint } from '@/types/spectrum'
import { searchLibrary, type LibrarySearchHit } from '@/services/libraryService'

type MatchingMethodKey = 'cosine' | 'euclidean' | 'pearson' | 'dot_product'

const spectrumTypes: { value: SpectrumType; label: string }[] = [
  { value: 'IR', label: '红外光谱' },
  { value: 'RAMAN', label: '拉曼光谱' },
  { value: 'MS', label: '质谱' },
]

const matchingMethods: { value: MatchingMethodKey; label: string; desc: string }[] = [
  { value: 'cosine', label: '余弦相似度', desc: 'Cosine Similarity' },
  { value: 'euclidean', label: '欧氏距离', desc: 'Euclidean Distance' },
  { value: 'pearson', label: '皮尔逊相关', desc: 'Pearson Correlation' },
  { value: 'dot_product', label: '点积', desc: 'Dot Product' },
]

function getConfidenceLevel(similarity: number): ConfidenceLevel {
  if (similarity >= 0.85) return 'high'
  if (similarity >= 0.6) return 'medium'
  return 'low'
}

interface SelectedComponent {
  id: string
  coefficient: number
}

function storeToSpectrumData(
  s: ReturnType<typeof useSpectrumStore.getState>['spectra'][number]
): SpectrumData {
  const points: SpectrumPoint[] = s.wavelength.map((w, i) => ({
    x: w,
    y: s.intensity[i],
  }))
  return {
    id: s.id,
    name: s.name,
    points,
    metadata: {
      title: s.name,
      xUnits: 'Wavenumber',
      yUnits: 'Intensity',
      nPoints: points.length,
      ...(s.metadata as Record<string, string | number>),
    },
    createdAt: s.uploadedAt.getTime(),
    updatedAt: s.uploadedAt.getTime(),
  }
}

export default function DifferencePage() {
  const navigate = useNavigate()
  const { spectra, matchParams, setMatchParams, setSearchResults } = useSpectrumStore()

  const [mixtureId, setMixtureId] = useState<string | null>(null)
  const [selectedComponents, setSelectedComponents] = useState<SelectedComponent[]>([])
  const [showComponentDropdown, setShowComponentDropdown] = useState(false)
  const [autoPeakDetection, setAutoPeakDetection] = useState(true)
  const [isSearching, setIsSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [searchHits, setSearchHits] = useState<LibrarySearchHit[]>([])
  const [spectrumType, setSpectrumType] = useState<SpectrumType>('IR')
  const [topN, setTopN] = useState(10)
  const [selectedHitId, setSelectedHitId] = useState<string | null>(null)

  const spectrumDataList = useMemo(() => spectra.map(storeToSpectrumData), [spectra])

  const mixtureSpectrum = useMemo(
    () => spectrumDataList.find((s) => s.id === mixtureId),
    [spectrumDataList, mixtureId]
  )

  const componentSpectra = useMemo(
    () =>
      selectedComponents
        .map((sc) => {
          const sp = spectrumDataList.find((s) => s.id === sc.id)
          return sp ? { spectrum: sp, coefficient: sc.coefficient } : null
        })
        .filter((x): x is { spectrum: SpectrumData; coefficient: number } => x !== null),
    [spectrumDataList, selectedComponents]
  )

  const differenceSpectrum = useMemo(() => {
    if (!mixtureSpectrum || componentSpectra.length === 0) return null

    const mixturePoints = mixtureSpectrum.points
    const xs = mixturePoints.map((p) => p.x)
    const ys = mixturePoints.map((p) => p.y)

    componentSpectra.forEach(({ spectrum, coefficient }) => {
      spectrum.points.forEach((pt) => {
        let closestIdx = 0
        let closestDist = Infinity
        xs.forEach((x, i) => {
          const dist = Math.abs(x - pt.x)
          if (dist < closestDist) {
            closestDist = dist
            closestIdx = i
          }
        })
        if (closestDist < 5) {
          ys[closestIdx] = Math.max(0, ys[closestIdx] - pt.y * coefficient)
        }
      })
    })

    const diffPoints: SpectrumPoint[] = xs.map((x, i) => ({ x, y: ys[i] }))

    return {
      id: 'difference-spectrum',
      name: '差谱结果',
      points: diffPoints,
      metadata: {
        title: '差谱结果 (剩余成分)',
        xUnits: mixtureSpectrum.metadata.xUnits || 'Wavenumber',
        yUnits: mixtureSpectrum.metadata.yUnits || 'Intensity',
      },
    } as SpectrumData
  }, [mixtureSpectrum, componentSpectra])

  const componentLines = useMemo(() => {
    return componentSpectra.map(({ spectrum, coefficient }) => ({
      id: spectrum.id,
      name: `${spectrum.name} (×${coefficient.toFixed(2)})`,
      data: spectrum.points.map((p) => ({ x: p.x, y: p.y * coefficient })),
    }))
  }, [componentSpectra])

  const availableComponents = spectrumDataList.filter(
    (s) => s.id !== mixtureId && !selectedComponents.some((sc) => sc.id === s.id)
  )

  const handleAddComponent = (id: string) => {
    setSelectedComponents((prev) => [...prev, { id, coefficient: 1.0 }])
    setShowComponentDropdown(false)
  }

  const handleRemoveComponent = (id: string) => {
    setSelectedComponents((prev) => prev.filter((sc) => sc.id !== id))
  }

  const handleCoefficientChange = (id: string, value: number) => {
    setSelectedComponents((prev) =>
      prev.map((sc) => (sc.id === id ? { ...sc, coefficient: value } : sc))
    )
  }

  const handleSearchResidue = async () => {
    if (!differenceSpectrum) return
    setIsSearching(true)
    setSearchError(null)
    setSearchHits([])
    setSelectedHitId(null)
    try {
      const hits = await searchLibrary(
        differenceSpectrum.points,
        matchParams.method,
        topN,
        spectrumType,
      )
      if (hits.length === 0) {
        setSearchError(
          `未在谱库中找到 ${spectrumType} 类型的可比对谱图，请先在谱库管理中导入该类型谱图。`,
        )
        return
      }
      setSearchHits(hits)
      setSelectedHitId(hits[0].id)
      const storeResults: SearchResult[] = hits.map((h) => ({
        id: h.id,
        spectrumId: h.spectrumId,
        name: h.name,
        similarity: h.similarity,
        metadata: h.metadata,
      }))
      setSearchResults(storeResults)
    } catch (e) {
      setSearchError(
        e instanceof Error ? e.message : '检索失败，请确认后端服务已启动',
      )
    } finally {
      setIsSearching(false)
    }
  }

  const candidates = useMemo(() => {
    return searchHits.map((h, idx) => ({
      id: h.id,
      name: h.name,
      similarity: h.similarity,
      casNumber: (h.metadata?.casNumber as string) || 'N/A',
      formula: (h.metadata?.formula as string) || 'N/A',
      spectrumType: (h.metadata?.spectrumType as SpectrumType) || spectrumType,
      rank: (h.metadata?.rank as number) || idx + 1,
    }))
  }, [searchHits, spectrumType])

  const selectedCandidate = useMemo(
    () => candidates.find((c) => c.id === selectedHitId) || candidates[0] || null,
    [candidates, selectedHitId]
  )

  return (
    <div className="flex flex-col h-full gap-4 p-6 overflow-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-3">
            <Minus className="text-brand-400" />
            差谱运算
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            从混合物谱图中扣除已知组分，分析剩余成分
          </p>
        </div>
      </div>

      <div className="card p-5">
        <div className="flex items-center gap-2 mb-4">
          <SlidersHorizontal size={18} className="text-brand-400" />
          <h2 className="text-lg font-semibold text-white">组分选择</h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div>
            <label className="label">混合物谱图</label>
            <div className="relative">
              <select
                className="select"
                value={mixtureId || ''}
                onChange={(e) => setMixtureId(e.target.value || null)}
              >
                <option value="">请选择混合物谱图...</option>
                {spectrumDataList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={16}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"
              />
            </div>
          </div>

          <div>
            <label className="label">已知组分谱图（可多选）</label>
            <div className="relative">
              <button
                onClick={() => setShowComponentDropdown(!showComponentDropdown)}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-slate-200 text-left flex items-center justify-between hover:border-slate-600 transition-colors"
              >
                <span className={selectedComponents.length === 0 ? 'text-slate-500' : ''}>
                  {selectedComponents.length === 0
                    ? '点击选择组分谱图...'
                    : `已选择 ${selectedComponents.length} 个组分`}
                </span>
                <ChevronDown
                  size={16}
                  className={cn(
                    'text-slate-500 transition-transform',
                    showComponentDropdown && 'rotate-180'
                  )}
                />
              </button>

              {showComponentDropdown && (
                <div className="absolute z-20 top-full left-0 right-0 mt-1 bg-slate-900 border border-slate-700 rounded-lg shadow-xl max-h-60 overflow-auto">
                  {availableComponents.length === 0 ? (
                    <div className="px-3 py-4 text-sm text-slate-500 text-center">
                      暂无可选谱图
                    </div>
                  ) : (
                    availableComponents.map((s) => (
                      <button
                        key={s.id}
                        onClick={() => handleAddComponent(s.id)}
                        className="w-full px-3 py-2 text-left text-sm text-slate-300 hover:bg-slate-800 hover:text-white flex items-center justify-between transition-colors"
                      >
                        <span>{s.name}</span>
                        <Check size={14} className="text-brand-400 opacity-0 hover:opacity-100" />
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {selectedComponents.length > 0 && (
          <div className="mt-4 space-y-2">
            {selectedComponents.map((sc) => {
              const sp = spectrumDataList.find((s) => s.id === sc.id)
              return (
                <div
                  key={sc.id}
                  className="flex items-center gap-4 p-3 bg-slate-900/50 border border-slate-700/50 rounded-lg"
                >
                  <div className="w-1 h-8 bg-brand-400 rounded-full" />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-white truncate">
                      {sp?.name || sc.id}
                    </div>
                    <div className="flex items-center gap-3 mt-2">
                      <input
                        type="range"
                        min={0}
                        max={2}
                        step={0.01}
                        value={sc.coefficient}
                        onChange={(e) => handleCoefficientChange(sc.id, parseFloat(e.target.value))}
                        className="slider flex-1"
                      />
                      <span className="font-mono text-sm text-brand-300 w-14 text-right">
                        ×{sc.coefficient.toFixed(2)}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => handleRemoveComponent(sc.id)}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                  >
                    <X size={16} />
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3 flex-1 min-h-0">
        <div className="flex items-center gap-2">
          <LineChart size={18} className="text-brand-400" />
          <h2 className="text-lg font-semibold text-white">谱图对比视图</h2>
        </div>

        <div className="grid grid-cols-1 gap-3 flex-1 min-h-0">
          <div className="card overflow-hidden flex flex-col">
            <div className="px-4 py-2.5 border-b border-slate-700/50 flex items-center justify-between bg-slate-900/50">
              <span className="text-sm font-medium text-slate-300">原始混合物谱图</span>
              {mixtureSpectrum && (
                <span className="text-xs text-brand-400 font-mono">{mixtureSpectrum.name}</span>
              )}
            </div>
            <div className="flex-1 min-h-[180px]">
              {mixtureSpectrum ? (
                <SpectrumCanvas
                  spectrumData={[mixtureSpectrum]}
                  showPeaks={autoPeakDetection}
                  xLabel="Wavenumber (cm⁻¹)"
                  yLabel="Intensity"
                  height={180}
                  className="border-0 rounded-none"
                />
              ) : (
                <div className="h-full flex items-center justify-center text-slate-500 text-sm">
                  请先选择混合物谱图
                </div>
              )}
            </div>
          </div>

          <div className="card overflow-hidden flex flex-col">
            <div className="px-4 py-2.5 border-b border-slate-700/50 flex items-center justify-between bg-slate-900/50">
              <span className="text-sm font-medium text-slate-300">已扣除组分谱图（叠加）</span>
              <span className="text-xs text-slate-500">{componentSpectra.length} 个组分</span>
            </div>
            <div className="flex-1 min-h-[180px]">
              {componentLines.length > 0 ? (
                <SpectrumCanvas
                  spectrumData={componentLines}
                  showPeaks={false}
                  xLabel="Wavenumber (cm⁻¹)"
                  yLabel="Intensity"
                  height={180}
                  className="border-0 rounded-none"
                />
              ) : (
                <div className="h-full flex items-center justify-center text-slate-500 text-sm">
                  请添加组分谱图
                </div>
              )}
            </div>
          </div>

          <div className="card overflow-hidden flex flex-col border-brand-500/30">
            <div className="px-4 py-2.5 border-b border-slate-700/50 flex items-center justify-between bg-brand-500/10">
              <span className="text-sm font-medium text-brand-300 flex items-center gap-2">
                <ScanLine size={14} />
                差谱结果（剩余成分）
              </span>
              <span className="text-xs text-brand-400 font-mono">
                {differenceSpectrum ? `${differenceSpectrum.points.length} points` : '-'}
              </span>
            </div>
            <div className="flex-1 min-h-[180px]">
              {differenceSpectrum ? (
                <SpectrumCanvas
                  spectrumData={[differenceSpectrum]}
                  showPeaks={autoPeakDetection}
                  xLabel="Wavenumber (cm⁻¹)"
                  yLabel="Intensity"
                  height={180}
                  className="border-0 rounded-none"
                />
              ) : (
                <div className="h-full flex items-center justify-center text-slate-500 text-sm">
                  差谱运算需要混合物和至少一个组分谱图
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="card p-5">
        <div className="flex items-center gap-2 mb-4">
          <Search size={18} className="text-brand-400" />
          <h2 className="text-lg font-semibold text-white">剩余成分检索参数</h2>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <div>
            <label className="label">光谱类型</label>
            <div className="grid grid-cols-3 gap-1.5">
              {spectrumTypes.map((type) => (
                <button
                  key={type.value}
                  onClick={() => setSpectrumType(type.value)}
                  className={cn(
                    'px-2 py-2 rounded-lg text-center transition-all border',
                    spectrumType === type.value
                      ? 'bg-brand-500/15 text-brand-300 border-brand-500/30'
                      : 'bg-slate-800/50 text-slate-400 border-slate-700/50 hover:bg-slate-700/50 hover:text-slate-200'
                  )}
                >
                  <div className="text-xs font-semibold">{type.value}</div>
                  <div className="text-[10px] opacity-75 mt-0.5">{type.label}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="label">匹配算法</label>
            <div className="space-y-1.5">
              {matchingMethods.map((method) => (
                <button
                  key={method.value}
                  onClick={() => setMatchParams({ method: method.value })}
                  className={cn(
                    'w-full px-3 py-1.5 rounded-lg text-left transition-all border flex items-center justify-between',
                    matchParams.method === method.value
                      ? 'bg-brand-500/10 text-brand-300 border-brand-500/20'
                      : 'bg-slate-800/50 text-slate-400 border-slate-700/50 hover:bg-slate-700/50 hover:text-slate-200'
                  )}
                >
                  <span className="text-xs font-medium">{method.label}</span>
                  <span className="text-[10px] text-slate-500 font-mono">{method.desc}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="label mb-0">返回结果数量 TopN</label>
              <span className="text-sm font-bold text-brand-400 tabular-nums">{topN}</span>
            </div>
            <input
              type="range"
              min={5}
              max={50}
              step={5}
              value={topN}
              onChange={(e) => {
                const val = parseInt(e.target.value)
                setTopN(val)
                setMatchParams({ topK: val })
              }}
              className="slider w-full"
            />
            <div className="flex justify-between mt-1.5 text-[10px] text-slate-500">
              <span>5</span>
              <span>25</span>
              <span>50</span>
            </div>
          </div>

          <div className="flex flex-col justify-end gap-3">
            <div className="flex items-center gap-3">
              <label className="label mb-0">自动峰检测</label>
              <button
                onClick={() => setAutoPeakDetection(!autoPeakDetection)}
                className={cn(
                  'relative w-11 h-6 rounded-full transition-colors',
                  autoPeakDetection ? 'bg-brand-500' : 'bg-slate-700'
                )}
              >
                <span
                  className={cn(
                    'absolute top-0.5 w-5 h-5 rounded-full bg-white transition-transform shadow-md',
                    autoPeakDetection ? 'left-[22px]' : 'left-0.5'
                  )}
                />
              </button>
            </div>
            <button
              onClick={handleSearchResidue}
              disabled={!differenceSpectrum || isSearching}
              className="btn-primary w-full"
            >
              {isSearching ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <Search size={16} />
              )}
              {isSearching ? '检索中...' : '对剩余成分进行检索'}
            </button>
          </div>
        </div>

        {searchError && (
          <div className="mt-4 p-3 rounded-xl bg-red-500/5 border border-red-500/20 flex items-start gap-2">
            <AlertCircle size={16} className="text-red-400 mt-0.5 shrink-0" />
            <p className="text-xs text-red-300/90 leading-relaxed">{searchError}</p>
          </div>
        )}
      </div>

      {candidates.length > 0 && (
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <ListChecks size={18} className="text-brand-400" />
              <h2 className="text-lg font-semibold text-white">剩余成分候选命中列表</h2>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-500">Top {candidates.length} · {matchParams.method}</span>
              <button
                onClick={() => navigate('/results')}
                className="btn-secondary text-xs"
              >
                查看完整结果页
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-4">
            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {candidates.map((candidate) => {
                const isSelected = selectedCandidate?.id === candidate.id
                return (
                  <button
                    key={candidate.id}
                    onClick={() => setSelectedHitId(candidate.id)}
                    className={cn(
                      'w-full text-left p-4 rounded-xl border transition-all duration-200',
                      isSelected
                        ? 'bg-brand-500/10 border-brand-500/30 shadow-glow-sm'
                        : 'bg-slate-850 border-slate-700/50 hover:bg-slate-800/50 hover:border-slate-600/50'
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={cn(
                          'w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 text-sm font-bold',
                          candidate.rank === 1
                            ? 'bg-amber-500/20 text-amber-400'
                            : candidate.rank <= 3
                            ? 'bg-slate-700/50 text-slate-300'
                            : 'bg-slate-800 text-slate-500'
                        )}
                      >
                        {candidate.rank}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className="text-sm font-semibold text-slate-200 truncate">
                            {candidate.name}
                          </span>
                          <SpectrumTypeBadge type={candidate.spectrumType} />
                          <ConfidenceBadge
                            level={getConfidenceLevel(candidate.similarity)}
                          />
                        </div>

                        <div className="flex items-center gap-3 text-xs text-slate-500 mb-2">
                          <span className="flex items-center gap-1">
                            <Hash size={12} />
                            CAS: {candidate.casNumber}
                          </span>
                          <span className="flex items-center gap-1">
                            <Beaker size={12} />
                            {candidate.formula}
                          </span>
                        </div>

                        <SimilarityBar
                          value={candidate.similarity * 100}
                          showLabel={false}
                          height="sm"
                        />
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>

            <div className="bg-slate-900/40 rounded-xl p-4 border border-slate-700/50">
              {selectedCandidate ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <Trophy
                      size={20}
                      className={
                        selectedCandidate.rank === 1
                          ? 'text-amber-400'
                          : 'text-slate-500'
                      }
                    />
                    <h5 className="text-base font-bold text-slate-100">
                      {selectedCandidate.name}
                    </h5>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-slate-900/50 rounded-lg p-3">
                      <p className="text-xs text-slate-500 mb-1">CAS 号</p>
                      <p className="text-sm font-mono text-slate-200">
                        {selectedCandidate.casNumber}
                      </p>
                    </div>
                    <div className="bg-slate-900/50 rounded-lg p-3">
                      <p className="text-xs text-slate-500 mb-1">分子式</p>
                      <p className="text-sm font-mono text-slate-200">
                        {selectedCandidate.formula}
                      </p>
                    </div>
                  </div>

                  <div className="bg-slate-900/50 rounded-lg p-3">
                    <p className="text-xs text-slate-500 mb-2">整体相似度</p>
                    <SimilarityBar value={selectedCandidate.similarity * 100} height="lg" />
                    <p className="text-xs text-slate-400 mt-2 font-mono">
                      {(selectedCandidate.similarity * 100).toFixed(2)}%
                      <span className="ml-2 text-slate-500">
                        · 置信度: {getConfidenceLevel(selectedCandidate.similarity)}
                      </span>
                    </p>
                  </div>

                  <div className="bg-slate-900/50 rounded-lg p-3">
                    <p className="text-xs text-slate-500 mb-1">匹配排名</p>
                    <p className="text-sm font-semibold text-slate-200">
                      #{selectedCandidate.rank} / {candidates.length}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-500 text-center py-8">
                  请选择候选化合物查看详情
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
