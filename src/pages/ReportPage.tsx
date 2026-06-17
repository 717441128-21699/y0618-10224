import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  FileText,
  FileDown,
  Printer,
  FileSpreadsheet,
  Check,
  Calendar,
  User,
  StickyNote,
  FlaskConical,
  Eye,
  ScanLine,
  ListChecks,
  GitCompare,
  Pin,
  BadgePercent,
  ScrollText,
  ArrowLeft,
} from 'lucide-react'
import { cn, formatDate, downloadAsCsv } from '@/lib/utils'
import SpectrumCanvas from '@/components/spectrum/SpectrumCanvas'
import type { SpectrumData, SpectrumPoint } from '@/types/spectrum'
import { detectPeaks } from '@/utils/spectrum/peakDetection'
import { useSpectrumStore, type SearchResult } from '@/store/useSpectrumStore'
import type { SpectrumType } from '@/components/ui/SpectrumTypeBadge'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'

type ReportTemplate = 'concise' | 'detailed'
type ExportFormat = 'pdf' | 'csv'

interface ReportContent {
  originalSpectrum: boolean
  preprocessedSpectrum: boolean
  candidateList: boolean
  comparisonChart: boolean
  matchedPeaks: boolean
  confidence: boolean
  operationLog: boolean
}

interface SampleInfo {
  sampleName: string
  submitter: string
  date: string
  notes: string
}

interface CandidateRow {
  rank: number
  name: string
  casNumber: string
  formula: string
  spectrumType: SpectrumType
  similarity: number
}

function confidenceLabel(similarity: number): string {
  if (similarity >= 0.85) return 'High'
  if (similarity >= 0.6) return 'Medium'
  return 'Low'
}

function buildCandidates(results: SearchResult[]): CandidateRow[] {
  return results.map((r, idx) => ({
    rank: (r.metadata?.rank as number) || idx + 1,
    name: r.name,
    casNumber: (r.metadata?.casNumber as string) || '-',
    formula: (r.metadata?.formula as string) || '-',
    spectrumType: (r.metadata?.spectrumType as SpectrumType) || 'IR',
    similarity: r.similarity,
  }))
}

export default function ReportPage() {
  const navigate = useNavigate()
  const searchResults = useSpectrumStore((s) => s.searchResults)
  const spectra = useSpectrumStore((s) => s.spectra)
  const matchParams = useSpectrumStore((s) => s.matchParams)
  const processingSteps = useSpectrumStore((s) => s.processingSteps)

  const [template, setTemplate] = useState<ReportTemplate>('detailed')
  const [format, setFormat] = useState<ExportFormat>('pdf')
  const [content, setContent] = useState<ReportContent>({
    originalSpectrum: true,
    preprocessedSpectrum: true,
    candidateList: true,
    comparisonChart: true,
    matchedPeaks: true,
    confidence: true,
    operationLog: true,
  })
  const [sampleInfo, setSampleInfo] = useState<SampleInfo>({
    sampleName: '未知样品 #2025-018',
    submitter: '张研究员',
    date: formatDate(new Date(), 'YYYY-MM-DD'),
    notes: '',
  })

  const querySpectrum = spectra[0]
  const candidates = useMemo(() => buildCandidates(searchResults), [searchResults])
  const topCandidate = candidates[0] || null
  const topCandidateMeta = searchResults[0]?.metadata as
    | { wavelength?: number[]; intensity?: number[] }
    | undefined

  const originalSpectrum = useMemo<SpectrumData | null>(() => {
    if (!querySpectrum) return null
    const points: SpectrumPoint[] = querySpectrum.wavelength.map((x, i) => ({
      x,
      y: querySpectrum.intensity[i],
    }))
    return {
      id: 'query-spectrum',
      name: querySpectrum.name,
      points,
      metadata: {},
    }
  }, [querySpectrum])

  const topCandidateSpectrum = useMemo<SpectrumData | null>(() => {
    const xs = topCandidateMeta?.wavelength
    const ys = topCandidateMeta?.intensity
    if (!xs || !ys || xs.length === 0) return null
    return {
      id: 'top-candidate',
      name: topCandidate?.name || '候选谱图',
      points: xs.map((x, i) => ({ x, y: ys[i] })),
      metadata: {},
    }
  }, [topCandidateMeta, topCandidate])

  const comparisonSpectra = useMemo<SpectrumData[]>(() => {
    const arr: SpectrumData[] = []
    if (originalSpectrum) arr.push(originalSpectrum)
    if (topCandidateSpectrum) arr.push(topCandidateSpectrum)
    return arr
  }, [originalSpectrum, topCandidateSpectrum])

  const matchedPeaks = useMemo(() => {
    if (!originalSpectrum || !topCandidateSpectrum) return []
    const qPeaks = detectPeaks(originalSpectrum.points, {
      minHeight: 0.1,
      minDistance: 5,
    })
    const cPeaks = detectPeaks(topCandidateSpectrum.points, {
      minHeight: 0.1,
      minDistance: 5,
    })
    const result: Array<{
      position: number
      intensity: number
      delta: number | null
      match: boolean
    }> = []
    qPeaks.forEach((qp) => {
      let best: number | null = null
      let bestDist = Infinity
      cPeaks.forEach((cp) => {
        const d = Math.abs(qp.x - cp.x)
        if (d < bestDist) {
          bestDist = d
          best = cp.x
        }
      })
      result.push({
        position: qp.x,
        intensity: qp.y,
        delta: best === null ? null : best - qp.x,
        match: bestDist < 20,
      })
    })
    return result.slice(0, 12)
  }, [originalSpectrum, topCandidateSpectrum])

  const handleToggleContent = (key: keyof ReportContent) => {
    setContent((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const buildTimestamp = () =>
    new Date()
      .toISOString()
      .replace(/[:T]/g, '-')
      .replace(/\..+/, '')

  const handleDownload = () => {
    if (candidates.length === 0) return
    const ts = buildTimestamp()

    if (format === 'csv') {
      const headers = [
        '排名',
        '化合物名称',
        'CAS号',
        '分子式',
        '光谱类型',
        '相似度',
        '置信度',
      ]
      const rows = candidates.map((c) => [
        c.rank,
        c.name,
        c.casNumber,
        c.formula,
        c.spectrumType,
        (c.similarity * 100).toFixed(2) + '%',
        confidenceLabel(c.similarity),
      ])
      downloadAsCsv(rows, `检索报告_${ts}.csv`, headers)
      return
    }

    const doc = new jsPDF({ unit: 'pt', format: 'a4' })
    const pageWidth = doc.internal.pageSize.getWidth()

    doc.setFontSize(18)
    doc.text('Spectrum Analysis Report', pageWidth / 2, 50, { align: 'center' })

    doc.setFontSize(10)
    doc.setTextColor(120)
    doc.text(
      `Generated: ${formatDate(new Date(), 'YYYY-MM-DD HH:mm')}`,
      pageWidth / 2,
      68,
      { align: 'center' },
    )
    doc.setTextColor(0)

    doc.setFontSize(11)
    let y = 100
    doc.text(`Sample: ${sampleInfo.sampleName}`, 40, y)
    y += 16
    doc.text(`Submitter: ${sampleInfo.submitter}`, 40, y)
    y += 16
    doc.text(`Date: ${sampleInfo.date}`, 40, y)
    y += 16
    doc.text(
      `Algorithm: ${matchParams.method} | TopN: ${matchParams.topK} | Total hits: ${candidates.length}`,
      40,
      y,
    )
    if (sampleInfo.notes) {
      y += 16
      doc.text(`Notes: ${sampleInfo.notes}`, 40, y)
    }

    autoTable(doc, {
      startY: y + 24,
      head: [['Rank', 'Compound', 'CAS', 'Formula', 'Type', 'Similarity', 'Confidence']],
      body: candidates.map((c) => [
        c.rank,
        c.name,
        c.casNumber,
        c.formula,
        c.spectrumType,
        (c.similarity * 100).toFixed(2) + '%',
        confidenceLabel(c.similarity),
      ]),
      styles: { fontSize: 9, cellPadding: 4 },
      headStyles: { fillColor: [14, 165, 233] },
      theme: 'grid',
    })

    const finalY = (doc as unknown as { lastAutoTable: { finalY: number } })
      .lastAutoTable
      ? (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable
          .finalY
      : y + 60
    doc.setFontSize(8)
    doc.setTextColor(150)
    doc.text(
      'This report was generated automatically by the Spectrum Analysis Platform.',
      pageWidth / 2,
      finalY + 30,
      { align: 'center' },
    )

    doc.save(`spectrum_report_${ts}.pdf`)
  }

  const handlePrint = () => {
    window.print()
  }

  const contentOptions: { key: keyof ReportContent; label: string; icon: React.ElementType }[] = [
    { key: 'originalSpectrum', label: '原始谱图', icon: ScanLine },
    { key: 'preprocessedSpectrum', label: '预处理谱图', icon: ScanLine },
    { key: 'candidateList', label: '候选列表', icon: ListChecks },
    { key: 'comparisonChart', label: '对比图', icon: GitCompare },
    { key: 'matchedPeaks', label: '匹配峰位', icon: Pin },
    { key: 'confidence', label: '置信度', icon: BadgePercent },
    { key: 'operationLog', label: '操作日志', icon: ScrollText },
  ]

  return (
    <div className="flex h-full overflow-hidden p-6 gap-4">
      <div className="w-80 flex-shrink-0 flex flex-col gap-4 overflow-auto">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-3">
            <FileText className="text-brand-400" />
            报告导出
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            配置并导出光谱分析报告
          </p>
        </div>

        {candidates.length === 0 && (
          <div className="card p-4 border-amber-500/20 bg-amber-500/5">
            <p className="text-xs text-amber-300/90 leading-relaxed">
              当前没有检索结果，报告将仅包含样品信息。请先在检索页面执行检索。
            </p>
            <button
              onClick={() => navigate('/search')}
              className="btn-secondary w-full mt-3 text-xs"
            >
              <ArrowLeft size={14} />
              去检索
            </button>
          </div>
        )}

        <div className="card p-4 space-y-4">
          <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
            <FileText size={14} className="text-brand-400" />
            报告模板
          </h3>
          <div className="flex bg-slate-900 rounded-lg p-0.5 border border-slate-700">
            {(['concise', 'detailed'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTemplate(t)}
                className={cn(
                  'flex-1 px-3 py-2 text-xs font-medium rounded-md transition-all',
                  template === t
                    ? 'bg-brand-500 text-white shadow-glow-sm'
                    : 'text-slate-400 hover:text-white'
                )}
              >
                {t === 'concise' ? '简洁版' : '详细版'}
              </button>
            ))}
          </div>
        </div>

        <div className="card p-4 space-y-3">
          <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
            <Eye size={14} className="text-brand-400" />
            包含内容
          </h3>
          <div className="space-y-2">
            {contentOptions.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => handleToggleContent(key)}
                className={cn(
                  'w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-all text-left',
                  content[key]
                    ? 'bg-brand-500/10 border border-brand-500/20 text-white'
                    : 'bg-slate-900/50 border border-slate-700/50 text-slate-400 hover:text-slate-200'
                )}
              >
                <div
                  className={cn(
                    'w-4 h-4 rounded flex items-center justify-center flex-shrink-0 border',
                    content[key]
                      ? 'bg-brand-500 border-brand-500'
                      : 'bg-transparent border-slate-600'
                  )}
                >
                  {content[key] && <Check size={10} className="text-white" />}
                </div>
                <Icon size={14} />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="card p-4 space-y-3">
          <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
            <FileDown size={14} className="text-brand-400" />
            导出格式
          </h3>
          <div className="flex bg-slate-900 rounded-lg p-0.5 border border-slate-700">
            {([
              { key: 'pdf', label: 'PDF', icon: FileText },
              { key: 'csv', label: 'CSV', icon: FileSpreadsheet },
            ] as const).map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setFormat(key)}
                className={cn(
                  'flex-1 px-3 py-2 text-xs font-medium rounded-md transition-all flex items-center justify-center gap-1.5',
                  format === key
                    ? 'bg-brand-500 text-white shadow-glow-sm'
                    : 'text-slate-400 hover:text-white'
                )}
              >
                <Icon size={14} />
                {label}
              </button>
            ))}
          </div>
          <p className="text-[10px] text-slate-500 leading-relaxed">
            PDF 生成包含样品信息与候选化合物列表的可打开文件；CSV 适合表格工具二次编辑。
          </p>
        </div>

        <div className="card p-4 space-y-3">
          <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
            <FlaskConical size={14} className="text-brand-400" />
            样品信息
          </h3>
          <div className="space-y-3">
            <div>
              <label className="label flex items-center gap-1.5">
                <FlaskConical size={11} />
                样品名称
              </label>
              <input
                type="text"
                className="input"
                value={sampleInfo.sampleName}
                onChange={(e) => setSampleInfo({ ...sampleInfo, sampleName: e.target.value })}
              />
            </div>
            <div>
              <label className="label flex items-center gap-1.5">
                <User size={11} />
                送检人
              </label>
              <input
                type="text"
                className="input"
                value={sampleInfo.submitter}
                onChange={(e) => setSampleInfo({ ...sampleInfo, submitter: e.target.value })}
              />
            </div>
            <div>
              <label className="label flex items-center gap-1.5">
                <Calendar size={11} />
                日期
              </label>
              <input
                type="date"
                className="input"
                value={sampleInfo.date}
                onChange={(e) => setSampleInfo({ ...sampleInfo, date: e.target.value })}
              />
            </div>
            <div>
              <label className="label flex items-center gap-1.5">
                <StickyNote size={11} />
                备注
              </label>
              <textarea
                className="input min-h-[80px] resize-y"
                placeholder="输入备注信息..."
                value={sampleInfo.notes}
                onChange={(e) => setSampleInfo({ ...sampleInfo, notes: e.target.value })}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 flex flex-col gap-4 min-w-0">
        <div className="card flex-1 overflow-auto min-h-0">
          <div className="p-8 max-w-4xl mx-auto" id="report-preview">
            <div className="text-center mb-8 pb-6 border-b border-slate-700">
              <div className="flex items-center justify-center gap-2 mb-3">
                <ScanLine size={24} className="text-brand-400" />
                <h1 className="text-2xl font-bold text-white">光谱分析报告</h1>
              </div>
              <p className="text-sm text-slate-400">
                {template === 'concise' ? '简洁版报告' : '详细版分析报告'} · 共 {candidates.length} 个候选结果
              </p>
            </div>

            <div className="mb-8">
              <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                <FlaskConical size={14} />
                样品信息
              </h2>
              <div className="grid grid-cols-2 gap-4 bg-slate-900/50 rounded-lg p-4 border border-slate-700/50">
                {[
                  ['样品名称', sampleInfo.sampleName || '-'],
                  ['送检人', sampleInfo.submitter || '-'],
                  ['检测日期', sampleInfo.date || '-'],
                  ['报告日期', formatDate(new Date(), 'YYYY-MM-DD HH:mm')],
                  ['匹配算法', matchParams.method],
                  ['TopN', String(matchParams.topK)],
                ].map(([k, v]) => (
                  <div key={k}>
                    <div className="text-xs text-slate-500 uppercase tracking-wider">{k}</div>
                    <div className="text-slate-200 mt-0.5">{v}</div>
                  </div>
                ))}
              </div>
              {sampleInfo.notes && (
                <div className="mt-3 bg-slate-900/50 rounded-lg p-4 border border-slate-700/50">
                  <div className="text-xs text-slate-500 uppercase tracking-wider">备注</div>
                  <div className="text-slate-300 text-sm mt-1">{sampleInfo.notes}</div>
                </div>
              )}
            </div>

            {content.originalSpectrum && originalSpectrum && (
              <div className="mb-8">
                <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <ScanLine size={14} />
                  原始谱图
                </h2>
                <div className="border border-slate-700/50 rounded-lg overflow-hidden">
                  <SpectrumCanvas
                    spectrumData={[originalSpectrum]}
                    showPeaks={false}
                    xLabel="Wavenumber (cm⁻¹)"
                    yLabel="Absorbance"
                    height={220}
                    className="border-0 rounded-none"
                  />
                </div>
              </div>
            )}

            {content.preprocessedSpectrum && originalSpectrum && (
              <div className="mb-8">
                <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <ScanLine size={14} />
                  预处理谱图
                </h2>
                <div className="border border-slate-700/50 rounded-lg overflow-hidden">
                  <SpectrumCanvas
                    spectrumData={[{ ...originalSpectrum, name: originalSpectrum.name + ' (预处理)' }]}
                    showPeaks={true}
                    xLabel="Wavenumber (cm⁻¹)"
                    yLabel="Absorbance"
                    height={220}
                    className="border-0 rounded-none"
                  />
                </div>
                <p className="text-xs text-slate-500 mt-2">
                  已应用 {processingSteps.length} 个预处理步骤
                </p>
              </div>
            )}

            {content.comparisonChart && comparisonSpectra.length > 0 && (
              <div className="mb-8">
                <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <GitCompare size={14} />
                  谱图对比（未知谱图 vs 最佳匹配）
                </h2>
                <div className="border border-slate-700/50 rounded-lg overflow-hidden">
                  <SpectrumCanvas
                    spectrumData={comparisonSpectra}
                    showPeaks={false}
                    xLabel="Wavenumber (cm⁻¹)"
                    yLabel="Absorbance"
                    height={240}
                    className="border-0 rounded-none"
                  />
                </div>
              </div>
            )}

            {content.matchedPeaks && template === 'detailed' && matchedPeaks.length > 0 && (
              <div className="mb-8">
                <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <Pin size={14} />
                  匹配峰位
                </h2>
                <div className="bg-slate-900/50 border border-slate-700/50 rounded-lg overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-800/50">
                      <tr className="border-b border-slate-700">
                        <th className="px-4 py-2 text-left text-xs font-semibold text-slate-400">#</th>
                        <th className="px-4 py-2 text-left text-xs font-semibold text-slate-400">峰位 (cm⁻¹)</th>
                        <th className="px-4 py-2 text-left text-xs font-semibold text-slate-400">强度</th>
                        <th className="px-4 py-2 text-left text-xs font-semibold text-slate-400">偏差</th>
                        <th className="px-4 py-2 text-center text-xs font-semibold text-slate-400">匹配</th>
                      </tr>
                    </thead>
                    <tbody>
                      {matchedPeaks.map((p, i) => (
                        <tr key={i} className="border-b border-slate-700/50 last:border-0">
                          <td className="px-4 py-2 text-slate-500 font-mono">{i + 1}</td>
                          <td className="px-4 py-2 text-slate-200 font-mono">{p.position.toFixed(1)}</td>
                          <td className="px-4 py-2 text-slate-300 font-mono">{(p.intensity * 100).toFixed(1)}%</td>
                          <td className="px-4 py-2 text-slate-300 font-mono">
                            {p.delta === null ? '-' : `${p.delta > 0 ? '+' : ''}${p.delta.toFixed(1)}`}
                          </td>
                          <td className="px-4 py-2 text-center">
                            {p.match ? (
                              <Check size={14} className="text-emerald-400 mx-auto" />
                            ) : (
                              <span className="text-slate-600">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {content.candidateList && (
              <div className="mb-8">
                <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <ListChecks size={14} />
                  候选匹配列表
                </h2>
                {candidates.length > 0 ? (
                  <div className="bg-slate-900/50 border border-slate-700/50 rounded-lg overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-800/50">
                        <tr className="border-b border-slate-700">
                          <th className="px-4 py-2 text-left text-xs font-semibold text-slate-400 w-12">排名</th>
                          <th className="px-4 py-2 text-left text-xs font-semibold text-slate-400">化合物</th>
                          <th className="px-4 py-2 text-left text-xs font-semibold text-slate-400">CAS 号</th>
                          <th className="px-4 py-2 text-left text-xs font-semibold text-slate-400">分子式</th>
                          {content.confidence && (
                            <th className="px-4 py-2 text-right text-xs font-semibold text-slate-400">相似度</th>
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {candidates.map((c) => (
                          <tr
                            key={c.rank}
                            className={cn(
                              'border-b border-slate-700/50 last:border-0',
                              c.rank === 1 && 'bg-brand-500/5'
                            )}
                          >
                            <td className="px-4 py-3">
                              <span
                                className={cn(
                                  'inline-flex w-6 h-6 items-center justify-center rounded-full text-xs font-bold',
                                  c.rank === 1
                                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                    : c.rank <= 3
                                    ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                                    : 'bg-slate-700/50 text-slate-400'
                                )}
                              >
                                {c.rank}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-slate-200 font-medium">{c.name}</td>
                            <td className="px-4 py-3 text-slate-400 font-mono text-xs">{c.casNumber}</td>
                            <td className="px-4 py-3 text-slate-400 font-mono text-xs">{c.formula}</td>
                            {content.confidence && (
                              <td className="px-4 py-3 text-right">
                                <div className="flex items-center justify-end gap-2">
                                  <div className="w-20 h-1.5 bg-slate-700 rounded-full overflow-hidden">
                                    <div
                                      className={cn(
                                        'h-full rounded-full',
                                        c.similarity >= 0.85
                                          ? 'bg-emerald-400'
                                          : c.similarity >= 0.6
                                          ? 'bg-amber-400'
                                          : 'bg-red-400'
                                      )}
                                      style={{ width: `${c.similarity * 100}%` }}
                                    />
                                  </div>
                                  <span
                                    className={cn(
                                      'font-mono text-xs w-14 text-right',
                                      c.similarity >= 0.85
                                        ? 'text-emerald-400'
                                        : c.similarity >= 0.6
                                        ? 'text-amber-400'
                                        : 'text-red-400'
                                    )}
                                  >
                                    {(c.similarity * 100).toFixed(2)}%
                                  </span>
                                </div>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-sm text-slate-500 text-center py-6">暂无候选匹配数据</p>
                )}
              </div>
            )}

            {content.operationLog && template === 'detailed' && (
              <div className="mb-8">
                <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <ScrollText size={14} />
                  操作日志
                </h2>
                <div className="bg-slate-900/50 border border-slate-700/50 rounded-lg p-4 space-y-2">
                  {processingSteps.length > 0 ? (
                    processingSteps.map((log, i) => (
                      <div key={i} className="flex items-start gap-3 text-sm">
                        <span className="text-slate-500 font-mono text-xs mt-0.5 flex-shrink-0">
                          {formatDate(new Date(log.timestamp), 'HH:mm:ss')}
                        </span>
                        <span className="text-slate-300">
                          {log.name}（{log.type}）
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-slate-500 text-center py-2">暂无操作记录</p>
                  )}
                </div>
              </div>
            )}

            <div className="pt-6 mt-6 border-t border-slate-700 text-center">
              <p className="text-xs text-slate-500">
                本报告由光谱分析系统自动生成 · {formatDate(new Date(), 'YYYY-MM-DD HH:mm:ss')}
              </p>
            </div>
          </div>
        </div>

        <div className="card p-4 flex items-center justify-between">
          <div className="text-sm text-slate-400">
            <span className="text-slate-300 font-medium">{format.toUpperCase()}</span> 格式 ·{' '}
            {template === 'concise' ? '简洁版' : '详细版'} · {Object.values(content).filter(Boolean).length} 个模块
            {candidates.length > 0 && ` · ${candidates.length} 个候选`}
          </div>
          <div className="flex items-center gap-3">
            <button onClick={handlePrint} className="btn-secondary">
              <Printer size={16} />
              打印
            </button>
            <button
              onClick={handleDownload}
              disabled={candidates.length === 0}
              className="btn-primary disabled:opacity-50 disabled:pointer-events-none"
            >
              <FileDown size={16} />
              下载 {format.toUpperCase()}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
