import { useState, useMemo } from 'react'
import {
  Layers,
  Grid3X3,
  ChevronDown,
  Check,
  GitCompare,
  X,
  Columns,
  Pin,
  Highlighter,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useSpectrumStore } from '@/store/useSpectrumStore'
import SpectrumCanvas from '@/components/spectrum/SpectrumCanvas'
import type { SpectrumData, SpectrumPoint } from '@/types/spectrum'

type DisplayMode = 'side' | 'overlay'

interface DbSpectrumMeta {
  id: string
  name: string
  type: string
  formula: string
  molecularWeight: number
  casNumber: string
  source: string
  dataFile: string
}

const DB_SPECTRA: DbSpectrumMeta[] = [
  { id: 'sp-001', name: 'Ethanol (IR)', type: 'IR', formula: 'C2H6O', molecularWeight: 46.07, casNumber: '64-17-5', source: 'NIST', dataFile: 'ethanol_ir' },
  { id: 'sp-002', name: 'Ethanol (RAMAN)', type: 'RAMAN', formula: 'C2H6O', molecularWeight: 46.07, casNumber: '64-17-5', source: 'NIST', dataFile: 'ethanol_raman' },
  { id: 'sp-004', name: 'Benzene (IR)', type: 'IR', formula: 'C6H6', molecularWeight: 78.11, casNumber: '71-43-2', source: 'NIST', dataFile: 'benzene_ir' },
  { id: 'sp-005', name: 'Benzene (RAMAN)', type: 'RAMAN', formula: 'C6H6', molecularWeight: 78.11, casNumber: '71-43-2', source: 'NIST', dataFile: 'benzene_raman' },
  { id: 'sp-007', name: 'Toluene (IR)', type: 'IR', formula: 'C7H8', molecularWeight: 92.14, casNumber: '108-88-3', source: 'NIST', dataFile: 'toluene_ir' },
  { id: 'sp-008', name: 'Toluene (RAMAN)', type: 'RAMAN', formula: 'C7H8', molecularWeight: 92.14, casNumber: '108-88-3', source: 'NIST', dataFile: 'toluene_raman' },
  { id: 'sp-010', name: 'Caffeine (IR)', type: 'IR', formula: 'C8H10N4O2', molecularWeight: 194.19, casNumber: '58-08-2', source: 'NIST', dataFile: 'caffeine_ir' },
  { id: 'sp-013', name: 'Glucose (IR)', type: 'IR', formula: 'C6H12O6', molecularWeight: 180.16, casNumber: '50-99-7', source: 'NIST', dataFile: 'glucose_ir' },
  { id: 'sp-016', name: 'Methanol (IR)', type: 'IR', formula: 'CH4O', molecularWeight: 32.04, casNumber: '67-56-1', source: 'NIST', dataFile: 'methanol_ir' },
  { id: 'sp-018', name: 'Acetone (IR)', type: 'IR', formula: 'C3H6O', molecularWeight: 58.08, casNumber: '67-64-1', source: 'NIST', dataFile: 'acetone_ir' },
  { id: 'sp-021', name: 'Water (IR)', type: 'IR', formula: 'H2O', molecularWeight: 18.02, casNumber: '7732-18-5', source: 'NIST', dataFile: 'water_ir' },
  { id: 'sp-023', name: 'Aspirin (IR)', type: 'IR', formula: 'C9H8O4', molecularWeight: 180.16, casNumber: '50-78-2', source: 'NIST', dataFile: 'aspirin_ir' },
  { id: 'sp-025', name: 'Sucrose (IR)', type: 'IR', formula: 'C12H22O11', molecularWeight: 342.30, casNumber: '57-50-1', source: 'NIST', dataFile: 'sucrose_ir' },
  { id: 'sp-027', name: 'Chloroform (IR)', type: 'IR', formula: 'CHCl3', molecularWeight: 119.38, casNumber: '67-66-3', source: 'NIST', dataFile: 'chloroform_ir' },
  { id: 'sp-029', name: 'Acetic Acid (IR)', type: 'IR', formula: 'C2H4O2', molecularWeight: 60.05, casNumber: '64-19-7', source: 'NIST', dataFile: 'acetic_acid_ir' },
  { id: 'sp-032', name: 'Paracetamol (IR)', type: 'IR', formula: 'C8H9NO2', molecularWeight: 151.16, casNumber: '103-90-2', source: 'NIST', dataFile: 'paracetamol_ir' },
]

function generateDemoPoints(baseName: string): SpectrumPoint[] {
  const seed = baseName.split('').reduce((a, c) => a + c.charCodeAt(0), 0)
  const points: SpectrumPoint[] = []
  for (let x = 400; x <= 4000; x += 4) {
    const randomFactor = Math.sin(seed * 0.01 + x * 0.01) * 0.5 + Math.cos(seed * 0.02 + x * 0.005) * 0.3
    let y = 0.2 + Math.abs(randomFactor) * 0.6
    const peakCenters = [600, 1050, 1400, 1700, 2900, 3400]
    peakCenters.forEach((pc) => {
      const width = 50 + (seed % 30)
      y += Math.exp(-Math.pow(x - pc - (seed % 50), 2) / (2 * width * width)) * 0.5
    })
    points.push({ x, y: Math.min(1, y) })
  }
  return points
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

function dbToSpectrumData(db: DbSpectrumMeta): SpectrumData {
  const points = generateDemoPoints(db.dataFile)
  return {
    id: db.id,
    name: db.name,
    points,
    metadata: {
      title: db.name,
      dataType: db.type,
      xUnits: 'Wavenumber (cm⁻¹)',
      yUnits: 'Transmittance',
      nPoints: points.length,
      formula: db.formula,
      molecularWeight: db.molecularWeight,
      casNumber: db.casNumber,
    },
    sourceFormat: 'JCAMP-DX',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  }
}

export default function ComparePage() {
  const { spectra } = useSpectrumStore()

  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [showDropdown, setShowDropdown] = useState(false)
  const [displayMode, setDisplayMode] = useState<DisplayMode>('side')
  const [columns, setColumns] = useState(3)
  const [showCommonPeaks, setShowCommonPeaks] = useState(true)
  const [highlightDifferences, setHighlightDifferences] = useState(true)

  const uploadedSpectra = useMemo(() => spectra.map(storeToSpectrumData), [spectra])
  const dbSpectraData = useMemo(() => DB_SPECTRA.map(dbToSpectrumData), [])
  const allSpectra = useMemo(() => [...uploadedSpectra, ...dbSpectraData], [uploadedSpectra, dbSpectraData])

  const selectedSpectra = useMemo(
    () => allSpectra.filter((s) => selectedIds.includes(s.id)),
    [allSpectra, selectedIds]
  )

  const availableSpectra = useMemo(
    () => allSpectra.filter((s) => !selectedIds.includes(s.id)),
    [allSpectra, selectedIds]
  )

  const handleToggle = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    )
  }

  const handleRemove = (id: string) => {
    setSelectedIds((prev) => prev.filter((i) => i !== id))
  }

  const gridCols = useMemo(() => {
    if (selectedSpectra.length <= 1) return 1
    return Math.min(columns, selectedSpectra.length)
  }, [columns, selectedSpectra.length])

  const gridClass = useMemo(() => {
    switch (gridCols) {
      case 1: return 'grid-cols-1'
      case 2: return 'grid-cols-2'
      case 3: return 'grid-cols-3'
      case 4: return 'grid-cols-4'
      case 5: return 'grid-cols-5'
      case 6: return 'grid-cols-6'
      default: return 'grid-cols-3'
    }
  }, [gridCols])

  const canvasHeight = useMemo(() => {
    if (displayMode === 'overlay') return 500
    if (gridCols <= 2) return 350
    if (gridCols === 3) return 280
    return 220
  }, [displayMode, gridCols])

  return (
    <div className="flex flex-col h-full gap-4 p-6 overflow-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-3">
            <GitCompare className="text-brand-400" />
            多谱图对比
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            横向或叠加对比多张谱图，识别公共特征与差异区域
          </p>
        </div>
      </div>

      <div className="card p-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex-1 min-w-[280px] relative">
            <label className="label">谱图选择</label>
            <button
              onClick={() => setShowDropdown(!showDropdown)}
              className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-slate-200 text-left flex items-center justify-between hover:border-slate-600 transition-colors"
            >
              <span className={selectedIds.length === 0 ? 'text-slate-500' : ''}>
                {selectedIds.length === 0
                  ? '选择要对比的谱图（已上传 / 数据库）...'
                  : `已选择 ${selectedIds.length} 张谱图`}
              </span>
              <ChevronDown
                size={16}
                className={cn('text-slate-500 transition-transform', showDropdown && 'rotate-180')}
              />
            </button>

            {showDropdown && (
              <div className="absolute z-30 top-full left-0 right-0 mt-1 bg-slate-900 border border-slate-700 rounded-lg shadow-xl max-h-80 overflow-auto">
                {availableSpectra.length === 0 ? (
                  <div className="px-3 py-4 text-sm text-slate-500 text-center">
                    暂无可选谱图
                  </div>
                ) : (
                  availableSpectra.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => handleToggle(s.id)}
                      className="w-full px-3 py-2 text-left text-sm hover:bg-slate-800 flex items-center justify-between transition-colors"
                    >
                      <div>
                        <span className="text-slate-200">{s.name}</span>
                        <span className="ml-2 text-xs text-slate-500">
                          {s.metadata.dataType || 'IR'}
                        </span>
                      </div>
                      <Check size={14} className="text-brand-400 opacity-0 hover:opacity-100" />
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {selectedIds.length > 0 && (
            <div className="flex flex-wrap gap-2 flex-1 min-w-[200px]">
              {selectedSpectra.map((s) => (
                <div
                  key={s.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-brand-500/15 border border-brand-500/30 rounded-md text-xs text-brand-300"
                >
                  <span className="truncate max-w-[140px]">{s.name}</span>
                  <button
                    onClick={() => handleRemove(s.id)}
                    className="text-brand-400 hover:text-white transition-colors"
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="divider" />

        <div className="flex flex-wrap items-center gap-6">
          <div className="flex items-center gap-3">
            <label className="label mb-0">显示模式</label>
            <div className="flex bg-slate-900 rounded-lg p-0.5 border border-slate-700">
              <button
                onClick={() => setDisplayMode('side')}
                className={cn(
                  'px-3 py-1.5 text-xs font-medium rounded-md transition-all flex items-center gap-1.5',
                  displayMode === 'side'
                    ? 'bg-brand-500 text-white shadow-glow-sm'
                    : 'text-slate-400 hover:text-white'
                )}
              >
                <Grid3X3 size={14} />
                并排
              </button>
              <button
                onClick={() => setDisplayMode('overlay')}
                className={cn(
                  'px-3 py-1.5 text-xs font-medium rounded-md transition-all flex items-center gap-1.5',
                  displayMode === 'overlay'
                    ? 'bg-brand-500 text-white shadow-glow-sm'
                    : 'text-slate-400 hover:text-white'
                )}
              >
                <Layers size={14} />
                叠加
              </button>
            </div>
          </div>

          {displayMode === 'side' && (
            <div className="flex items-center gap-3">
              <label className="label mb-0 flex items-center gap-1.5">
                <Columns size={14} />
                列数
              </label>
              <div className="flex bg-slate-900 rounded-lg p-0.5 border border-slate-700">
                {[2, 3, 4, 5, 6].map((n) => (
                  <button
                    key={n}
                    onClick={() => setColumns(n)}
                    className={cn(
                      'px-3 py-1.5 text-xs font-medium rounded-md transition-all w-9',
                      columns === n
                        ? 'bg-brand-500 text-white shadow-glow-sm'
                        : 'text-slate-400 hover:text-white'
                    )}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center gap-3">
            <label className="label mb-0 flex items-center gap-1.5">
              <Pin size={14} />
              公共峰位
            </label>
            <button
              onClick={() => setShowCommonPeaks(!showCommonPeaks)}
              className={cn(
                'relative w-11 h-6 rounded-full transition-colors',
                showCommonPeaks ? 'bg-brand-500' : 'bg-slate-700'
              )}
            >
              <span
                className={cn(
                  'absolute top-0.5 w-5 h-5 rounded-full bg-white transition-transform shadow-md',
                  showCommonPeaks ? 'left-[22px]' : 'left-0.5'
                )}
              />
            </button>
          </div>

          <div className="flex items-center gap-3">
            <label className="label mb-0 flex items-center gap-1.5">
              <Highlighter size={14} />
              差异高亮
            </label>
            <button
              onClick={() => setHighlightDifferences(!highlightDifferences)}
              className={cn(
                'relative w-11 h-6 rounded-full transition-colors',
                highlightDifferences ? 'bg-brand-500' : 'bg-slate-700'
              )}
            >
              <span
                className={cn(
                  'absolute top-0.5 w-5 h-5 rounded-full bg-white transition-transform shadow-md',
                  highlightDifferences ? 'left-[22px]' : 'left-0.5'
                )}
              />
            </button>
          </div>
        </div>
      </div>

      <div className="card p-4 flex-1 min-h-0 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-slate-300">
            {displayMode === 'side' ? `并排对比视图（${selectedSpectra.length} 张）` : '叠加对比视图'}
          </h2>
          {(showCommonPeaks || highlightDifferences) && selectedSpectra.length > 1 && (
            <div className="flex items-center gap-3 text-xs">
              {showCommonPeaks && (
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-emerald-400" />
                  <span className="text-slate-400">公共峰位</span>
                </div>
              )}
              {highlightDifferences && (
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-amber-400/30 border border-amber-400/50" />
                  <span className="text-slate-400">差异区域</span>
                </div>
              )}
            </div>
          )}
        </div>

        {selectedSpectra.length === 0 ? (
          <div className="flex-1 flex items-center justify-center text-slate-500">
            请选择至少一张谱图进行对比
          </div>
        ) : displayMode === 'overlay' ? (
          <div className="flex-1 min-h-0">
            <SpectrumCanvas
              spectrumData={selectedSpectra}
              showPeaks={showCommonPeaks}
              xLabel="Wavenumber (cm⁻¹)"
              yLabel="Intensity"
              height={canvasHeight}
              className="border-0 rounded-none h-full"
            />
          </div>
        ) : (
          <div className={cn('grid gap-3 flex-1 min-h-0 overflow-auto', gridClass)}>
            {selectedSpectra.map((s) => (
              <div
                key={s.id}
                className="card overflow-hidden flex flex-col border-slate-700/50"
              >
                <div className="px-3 py-2 border-b border-slate-700/50 bg-slate-900/50 flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-300 truncate">{s.name}</span>
                  <span className="text-xs text-slate-500 font-mono">
                    {s.metadata.dataType || 'IR'}
                  </span>
                </div>
                <div className="flex-1 min-h-0">
                  <SpectrumCanvas
                    spectrumData={[s]}
                    showPeaks={showCommonPeaks}
                    xLabel="Wavenumber (cm⁻¹)"
                    yLabel="Intensity"
                    height={canvasHeight}
                    className="border-0 rounded-none h-full"
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
