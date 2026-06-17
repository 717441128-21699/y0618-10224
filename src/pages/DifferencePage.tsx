import { useState, useMemo } from 'react'
import {
  Search,
  Minus,
  ChevronDown,
  Check,
  SlidersHorizontal,
  LineChart,
  ScanLine,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useSpectrumStore } from '@/store/useSpectrumStore'
import SpectrumCanvas from '@/components/spectrum/SpectrumCanvas'
import type { SpectrumData, SpectrumPoint } from '@/types/spectrum'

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
  const { spectra } = useSpectrumStore()

  const [mixtureId, setMixtureId] = useState<string | null>(null)
  const [selectedComponents, setSelectedComponents] = useState<SelectedComponent[]>([])
  const [showComponentDropdown, setShowComponentDropdown] = useState(false)
  const [baselineMode, setBaselineMode] = useState<'translate' | 'warp'>('translate')
  const [autoPeakDetection, setAutoPeakDetection] = useState(true)
  const [isSearching, setIsSearching] = useState(false)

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

  const handleSearchResidue = () => {
    setIsSearching(true)
    setTimeout(() => setIsSearching(false), 2000)
  }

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
        <div className="flex flex-wrap items-center gap-6">
          <div className="flex items-center gap-3">
            <label className="label mb-0">基线对齐方式</label>
            <div className="flex bg-slate-900 rounded-lg p-0.5 border border-slate-700">
              {(['translate', 'warp'] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setBaselineMode(mode)}
                  className={cn(
                    'px-3 py-1.5 text-xs font-medium rounded-md transition-all',
                    baselineMode === mode
                      ? 'bg-brand-500 text-white shadow-glow-sm'
                      : 'text-slate-400 hover:text-white'
                  )}
                >
                  {mode === 'translate' ? '平移' : '弯曲'}
                </button>
              ))}
            </div>
          </div>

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

          <div className="flex-1" />

          <button
            onClick={handleSearchResidue}
            disabled={!differenceSpectrum || isSearching}
            className="btn-primary"
          >
            <Search size={16} className={cn(isSearching && 'animate-spin')} />
            {isSearching ? '检索中...' : '对剩余成分进行检索'}
          </button>
        </div>
      </div>
    </div>
  )
}
