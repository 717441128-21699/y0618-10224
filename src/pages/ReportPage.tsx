import { useState, useMemo } from 'react'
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
  ChevronDown,
} from 'lucide-react'
import { cn, formatDate } from '@/lib/utils'
import SpectrumCanvas from '@/components/spectrum/SpectrumCanvas'
import type { SpectrumData, SpectrumPoint } from '@/types/spectrum'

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

interface CandidateResult {
  rank: number
  name: string
  casNumber: string
  formula: string
  similarity: number
  matchMethod: string
}

function generateDemoSpectrum(name: string): SpectrumData {
  const seed = name.split('').reduce((a, c) => a + c.charCodeAt(0), 0)
  const points: SpectrumPoint[] = []
  for (let x = 400; x <= 4000; x += 4) {
    const randomFactor = Math.sin(seed * 0.01 + x * 0.01) * 0.4 + Math.cos(seed * 0.02 + x * 0.005) * 0.25
    let y = 0.15 + Math.abs(randomFactor) * 0.5
    const peakCenters = [600, 1050, 1400, 1700, 2900, 3400]
    peakCenters.forEach((pc) => {
      const width = 50 + (seed % 30)
      y += Math.exp(-Math.pow(x - pc - (seed % 50), 2) / (2 * width * width)) * 0.6
    })
    points.push({ x, y: Math.min(1, y) })
  }
  return {
    id: 'demo-' + seed,
    name,
    points,
    metadata: {
      title: name,
      xUnits: 'Wavenumber (cm⁻¹)',
      yUnits: 'Transmittance',
      nPoints: points.length,
    },
  }
}

const DEMO_CANDIDATES: CandidateResult[] = [
  { rank: 1, name: 'Caffeine', casNumber: '58-08-2', formula: 'C8H10N4O2', similarity: 0.9642, matchMethod: 'Cosine' },
  { rank: 2, name: 'Theophylline', casNumber: '58-55-9', formula: 'C7H8N4O2', similarity: 0.8735, matchMethod: 'Cosine' },
  { rank: 3, name: 'Theobromine', casNumber: '83-67-0', formula: 'C7H8N4O2', similarity: 0.7821, matchMethod: 'Cosine' },
  { rank: 4, name: 'Paraxanthine', casNumber: '611-59-6', formula: 'C7H8N4O2', similarity: 0.7248, matchMethod: 'Cosine' },
  { rank: 5, name: 'Uric Acid', casNumber: '69-93-2', formula: 'C5H4N4O3', similarity: 0.6513, matchMethod: 'Cosine' },
]

const DEMO_PEAKS = [
  { position: 612, intensity: 0.82, assignment: 'C-H 弯曲' },
  { position: 1048, intensity: 0.76, assignment: 'C-N 伸缩' },
  { position: 1412, intensity: 0.91, assignment: 'C=C 伸缩' },
  { position: 1705, intensity: 0.95, assignment: 'C=O 伸缩' },
  { position: 2923, intensity: 0.68, assignment: 'C-H 伸缩' },
  { position: 3438, intensity: 0.55, assignment: 'N-H 伸缩' },
]

const DEMO_LOGS = [
  { time: '14:23:05', action: '上传谱图文件: sample_caffeine.jdx' },
  { time: '14:23:08', action: '基线校正: ALS 方法, λ=1e6, p=0.05' },
  { time: '14:23:10', action: '平滑处理: Savitzky-Golay, 窗口=5, 阶数=2' },
  { time: '14:23:12', action: '归一化: Min-Max 归一化' },
  { time: '14:23:15', action: '峰检测: 检测到 6 个峰, 最小高度=0.1' },
  { time: '14:23:22', action: '谱库检索: NIST IR 数据库, Top 5 结果' },
]

export default function ReportPage() {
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

  const originalSpectrum = useMemo(() => generateDemoSpectrum('Original'), [])
  const preprocessedSpectrum = useMemo(() => generateDemoSpectrum('Preprocessed'), [])
  const topCandidate = useMemo(() => generateDemoSpectrum('Caffeine Reference'), [])

  const handleToggleContent = (key: keyof ReportContent) => {
    setContent((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const handleDownload = () => {
    alert(`正在下载 ${format.toUpperCase()} 报告...`)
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
                {template === 'concise' ? '简洁版报告' : '详细版分析报告'}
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

            {content.originalSpectrum && (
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
                    yLabel="Transmittance"
                    height={220}
                    className="border-0 rounded-none"
                  />
                </div>
              </div>
            )}

            {content.preprocessedSpectrum && (
              <div className="mb-8">
                <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <ScanLine size={14} />
                  预处理谱图
                </h2>
                <div className="border border-slate-700/50 rounded-lg overflow-hidden">
                  <SpectrumCanvas
                    spectrumData={[preprocessedSpectrum]}
                    showPeaks={true}
                    xLabel="Wavenumber (cm⁻¹)"
                    yLabel="Transmittance"
                    height={220}
                    className="border-0 rounded-none"
                  />
                </div>
              </div>
            )}

            {content.comparisonChart && (
              <div className="mb-8">
                <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <GitCompare size={14} />
                  谱图对比
                </h2>
                <div className="border border-slate-700/50 rounded-lg overflow-hidden">
                  <SpectrumCanvas
                    spectrumData={[preprocessedSpectrum, topCandidate]}
                    showPeaks={false}
                    xLabel="Wavenumber (cm⁻¹)"
                    yLabel="Transmittance"
                    height={240}
                    className="border-0 rounded-none"
                  />
                </div>
              </div>
            )}

            {content.matchedPeaks && template === 'detailed' && (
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
                        <th className="px-4 py-2 text-left text-xs font-semibold text-slate-400">归属</th>
                      </tr>
                    </thead>
                    <tbody>
                      {DEMO_PEAKS.map((p, i) => (
                        <tr key={i} className="border-b border-slate-700/50 last:border-0">
                          <td className="px-4 py-2 text-slate-500 font-mono">{i + 1}</td>
                          <td className="px-4 py-2 text-slate-200 font-mono">{p.position}</td>
                          <td className="px-4 py-2 text-slate-300 font-mono">{(p.intensity * 100).toFixed(1)}%</td>
                          <td className="px-4 py-2 text-slate-400">{p.assignment}</td>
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
                      {DEMO_CANDIDATES.map((c) => (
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
                                      c.similarity >= 0.9
                                        ? 'bg-emerald-400'
                                        : c.similarity >= 0.7
                                        ? 'bg-amber-400'
                                        : 'bg-red-400'
                                    )}
                                    style={{ width: `${c.similarity * 100}%` }}
                                  />
                                </div>
                                <span
                                  className={cn(
                                    'font-mono text-xs w-14 text-right',
                                    c.similarity >= 0.9
                                      ? 'text-emerald-400'
                                      : c.similarity >= 0.7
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
              </div>
            )}

            {content.operationLog && template === 'detailed' && (
              <div className="mb-8">
                <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <ScrollText size={14} />
                  操作日志
                </h2>
                <div className="bg-slate-900/50 border border-slate-700/50 rounded-lg p-4 space-y-2">
                  {DEMO_LOGS.map((log, i) => (
                    <div key={i} className="flex items-start gap-3 text-sm">
                      <span className="text-slate-500 font-mono text-xs mt-0.5 flex-shrink-0">
                        {log.time}
                      </span>
                      <span className="text-slate-300">{log.action}</span>
                    </div>
                  ))}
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
          </div>
          <div className="flex items-center gap-3">
            <button onClick={handlePrint} className="btn-secondary">
              <Printer size={16} />
              打印
            </button>
            <button onClick={handleDownload} className="btn-primary">
              <FileDown size={16} />
              下载 {format.toUpperCase()}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
