import { useState, useMemo, useEffect, useRef, useCallback } from 'react'
import {
  Search,
  Database,
  Upload,
  Plus,
  ChevronUp,
  ChevronDown,
  ChevronsUpDown,
  Eye,
  Pencil,
  Trash2,
  X,
  FileUp,
  ChevronLeft,
  ChevronRight,
  Filter,
  Loader2,
  CheckCircle2,
  XCircle,
  Info,
  AlertCircle,
} from 'lucide-react'
import { cn, formatDate } from '@/lib/utils'
import api from '@/services/api'
import {
  importSpectraFiles,
  clearLibraryCache,
  type ImportLog,
} from '@/services/libraryService'
import { parseSpectrum } from '@/utils/spectrum/parser'
import SpectrumCanvas from '@/components/spectrum/SpectrumCanvas'
import type { SpectrumData, SpectrumPoint } from '@/types/spectrum'

type SortKey = 'name' | 'casNumber' | 'formula' | 'molecularWeight' | 'type' | 'source' | 'createdAt'
type SortOrder = 'asc' | 'desc'

interface DbSpectrum {
  id: string
  name: string
  casNumber: string
  formula: string
  molecularWeight: number
  type: string
  source: string
  description?: string
  createdAt: string
}

const SPECTRUM_TYPES = ['全部', 'IR', 'RAMAN', 'MS']
const SOURCES = ['全部', 'NIST', 'PubChem', 'MassBank', '用户自建', '批量导入', '用户', '导入']
const PAGE_SIZE = 10

interface CompoundFormData {
  name: string
  casNumber: string
  formula: string
  molecularWeight: string
  type: string
  source: string
}

function TypeBadge({ type }: { type: string }) {
  const colorMap: Record<string, string> = {
    IR: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
    RAMAN: 'bg-purple-500/15 text-purple-400 border-purple-500/30',
    MS: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  }
  return (
    <span className={cn('badge border', colorMap[type] || 'bg-slate-500/15 text-slate-400 border-slate-500/30')}>
      {type}
    </span>
  )
}

function SourceBadge({ source }: { source: string }) {
  const colorMap: Record<string, string> = {
    NIST: 'bg-brand-500/15 text-brand-400 border-brand-500/30',
    PubChem: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    MassBank: 'bg-violet-500/15 text-violet-400 border-violet-500/30',
    用户自建: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    批量导入: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30',
    用户: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    导入: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30',
  }
  return (
    <span className={cn('badge border', colorMap[source] || 'bg-slate-500/15 text-slate-400 border-slate-500/30')}>
      {source}
    </span>
  )
}

async function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsText(file)
  })
}

export default function DatabasePage() {
  const [searchTerm, setSearchTerm] = useState('')
  const [typeFilter, setTypeFilter] = useState('全部')
  const [sourceFilter, setSourceFilter] = useState('全部')
  const [sortKey, setSortKey] = useState<SortKey>('createdAt')
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc')
  const [page, setPage] = useState(1)
  const [data, setData] = useState<DbSpectrum[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [showImportDialog, setShowImportDialog] = useState(false)
  const [showEditDialog, setShowEditDialog] = useState(false)
  const [editingItem, setEditingItem] = useState<DbSpectrum | null>(null)
  const [showViewDialog, setShowViewDialog] = useState(false)
  const [viewingItem, setViewingItem] = useState<DbSpectrum | null>(null)
  const [viewSpectrum, setViewSpectrum] = useState<SpectrumData | null>(null)
  const [viewLoading, setViewLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const [importProgress, setImportProgress] = useState(0)
  const [importing, setImporting] = useState(false)
  const [importLogs, setImportLogs] = useState<ImportLog[]>([])
  const [importType, setImportType] = useState('IR')
  const importFileInputRef = useRef<HTMLInputElement>(null)
  const [pendingImportFiles, setPendingImportFiles] = useState<File[] | null>(null)

  const [formData, setFormData] = useState<CompoundFormData>({
    name: '',
    casNumber: '',
    formula: '',
    molecularWeight: '',
    type: 'IR',
    source: '用户自建',
  })
  const [uploadedFile, setUploadedFile] = useState<File | null>(null)
  const editFileInputRef = useRef<HTMLInputElement>(null)

  const fetchSpectra = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const resp = await api.get<DbSpectrum[]>('/spectra', {
        params: { limit: 10000 },
      })
      if (!resp.success || !resp.data) {
        throw new Error(resp.message || '加载失败')
      }
      setData(resp.data as DbSpectrum[])
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : '加载谱库失败，请确认后端服务已启动')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchSpectra()
  }, [fetchSpectra])

  const refreshAfterMutation = useCallback(async () => {
    clearLibraryCache()
    await fetchSpectra()
  }, [fetchSpectra])

  const filteredData = useMemo(() => {
    let result = [...data]
    if (searchTerm) {
      const term = searchTerm.toLowerCase()
      result = result.filter(
        (s) =>
          s.name.toLowerCase().includes(term) ||
          s.casNumber.toLowerCase().includes(term)
      )
    }
    if (typeFilter !== '全部') result = result.filter((s) => s.type === typeFilter)
    if (sourceFilter !== '全部') result = result.filter((s) => s.source === sourceFilter)

    result.sort((a, b) => {
      let av: string | number = a[sortKey]
      let bv: string | number = b[sortKey]
      if (typeof av === 'string') av = av.toLowerCase()
      if (typeof bv === 'string') bv = bv.toLowerCase()
      if (av < bv) return sortOrder === 'asc' ? -1 : 1
      if (av > bv) return sortOrder === 'asc' ? 1 : -1
      return 0
    })

    return result
  }, [data, searchTerm, typeFilter, sourceFilter, sortKey, sortOrder])

  const totalPages = Math.max(1, Math.ceil(filteredData.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pageData = filteredData.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortOrder('asc')
    }
  }

  const SortIcon = ({ k }: { k: SortKey }) => {
    if (sortKey !== k) return <ChevronsUpDown size={14} className="text-slate-500" />
    return sortOrder === 'asc'
      ? <ChevronUp size={14} className="text-brand-400" />
      : <ChevronDown size={14} className="text-brand-400" />
  }

  const handleNew = () => {
    setActionError(null)
    setEditingItem(null)
    setFormData({ name: '', casNumber: '', formula: '', molecularWeight: '', type: 'IR', source: '用户自建' })
    setUploadedFile(null)
    setShowEditDialog(true)
  }

  const handleEdit = (item: DbSpectrum) => {
    setActionError(null)
    setEditingItem(item)
    setFormData({
      name: item.name,
      casNumber: item.casNumber,
      formula: item.formula,
      molecularWeight: item.molecularWeight.toString(),
      type: item.type,
      source: item.source,
    })
    setUploadedFile(null)
    setShowEditDialog(true)
  }

  const handleView = async (item: DbSpectrum) => {
    setViewingItem(item)
    setShowViewDialog(true)
    setViewSpectrum(null)
    setViewLoading(true)
    try {
      const resp = await api.get<{ x: number[]; y: number[] }>(`/spectra/${item.id}/data`)
      if (resp.success && resp.data && resp.data.x && resp.data.x.length > 0) {
        const points: SpectrumPoint[] = resp.data.x.map((x, i) => ({
          x,
          y: resp.data!.y[i],
        }))
        setViewSpectrum({
          id: item.id,
          name: item.name,
          points,
          metadata: {},
        })
      }
    } catch {
      // ignore preview error
    } finally {
      setViewLoading(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('确定要删除这条谱图记录吗？删除后不可恢复。')) return
    setDeletingId(id)
    setActionError(null)
    try {
      const resp = await api.delete(`/spectra/${id}`)
      if (!resp.success) throw new Error(resp.message || '删除失败')
      await refreshAfterMutation()
    } catch (e) {
      setActionError(e instanceof Error ? e.message : '删除失败')
    } finally {
      setDeletingId(null)
    }
  }

  const handleSave = async () => {
    if (!formData.name.trim()) {
      setActionError('请输入化合物名称')
      return
    }
    if (!formData.formula.trim()) {
      setActionError('请输入分子式')
      return
    }
    setSaving(true)
    setActionError(null)
    try {
      let dataPayload:
        | { x: number[]; y: number[]; xLabel?: string; yLabel?: string }
        | undefined
      if (uploadedFile) {
        const text = await readFileAsText(uploadedFile)
        const parsed = parseSpectrum(text, uploadedFile.name)
        if (parsed.success && parsed.data && parsed.data.points.length > 0) {
          dataPayload = {
            x: parsed.data.points.map((p) => p.x),
            y: parsed.data.points.map((p) => p.y),
          }
        } else {
          throw new Error(parsed.error || '谱图文件解析失败，请检查格式')
        }
      }

      const payload: Record<string, unknown> = {
        name: formData.name.trim(),
        casNumber: formData.casNumber.trim(),
        formula: formData.formula.trim(),
        molecularWeight: parseFloat(formData.molecularWeight) || 0,
        type: formData.type,
        source: formData.source,
      }
      if (dataPayload) payload.data = dataPayload

      if (editingItem) {
        const resp = await api.put(`/spectra/${editingItem.id}`, payload)
        if (!resp.success) throw new Error(resp.message || '更新失败')
      } else {
        const resp = await api.post('/spectra', payload)
        if (!resp.success) throw new Error(resp.message || '创建失败')
      }
      setShowEditDialog(false)
      await refreshAfterMutation()
    } catch (e) {
      setActionError(e instanceof Error ? e.message : '保存失败')
    } finally {
      setSaving(false)
    }
  }

  const handleImportFiles = async (files: File[]) => {
    if (!files || files.length === 0) return
    setImporting(true)
    setImportProgress(10)
    setImportLogs([])
    setActionError(null)
    try {
      setImportProgress(40)
      const result = await importSpectraFiles(files, importType as 'IR' | 'RAMAN' | 'MS')
      setImportProgress(100)
      setImportLogs(result.logs)
      if (result.successCount > 0) {
        await refreshAfterMutation()
      }
    } catch (e) {
      setActionError(e instanceof Error ? e.message : '导入失败')
    } finally {
      setImporting(false)
    }
  }

  const onImportInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPendingImportFiles(e.target.files ? Array.from(e.target.files) : null)
  }

  const handleStartImport = async () => {
    if (pendingImportFiles && pendingImportFiles.length > 0) {
      await handleImportFiles(pendingImportFiles)
      setPendingImportFiles(null)
      if (importFileInputRef.current) importFileInputRef.current.value = ''
    }
  }

  return (
    <div className="flex flex-col h-full gap-4 p-6 overflow-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-3">
            <Database className="text-brand-400" />
            谱库管理
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            管理光谱数据库，支持 NIST 导入、自定义添加、检索和编辑（数据持久化至后端）
          </p>
        </div>
      </div>

      {loadError && (
        <div className="card p-4 border-red-500/20 bg-red-500/5 flex items-start gap-2">
          <AlertCircle size={18} className="text-red-400 mt-0.5 shrink-0" />
          <div className="flex-1">
            <p className="text-sm text-red-300">{loadError}</p>
            <button onClick={fetchSpectra} className="btn-secondary mt-2 text-xs">
              重新加载
            </button>
          </div>
        </div>
      )}

      {actionError && (
        <div className="card p-3 border-red-500/20 bg-red-500/5 flex items-center gap-2">
          <AlertCircle size={16} className="text-red-400 shrink-0" />
          <p className="text-sm text-red-300">{actionError}</p>
        </div>
      )}

      <div className="card p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              placeholder="按名称或 CAS 号搜索..."
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setPage(1) }}
              className="input pl-9"
            />
          </div>

          <div className="flex items-center gap-2">
            <Filter size={16} className="text-slate-500" />
            <select
              className="select w-32"
              value={typeFilter}
              onChange={(e) => { setTypeFilter(e.target.value); setPage(1) }}
            >
              {SPECTRUM_TYPES.map((t) => (
                <option key={t} value={t}>{t === '全部' ? '全部类型' : t}</option>
              ))}
            </select>
            <select
              className="select w-32"
              value={sourceFilter}
              onChange={(e) => { setSourceFilter(e.target.value); setPage(1) }}
            >
              {SOURCES.map((s) => (
                <option key={s} value={s}>{s === '全部' ? '全部来源' : s}</option>
              ))}
            </select>
          </div>

          <div className="flex-1" />

          <button onClick={() => setShowImportDialog(true)} className="btn-secondary">
            <Upload size={16} />
            批量导入
          </button>
          <button onClick={handleNew} className="btn-primary">
            <Plus size={16} />
            新建谱图
          </button>
        </div>
      </div>

      <div className="card overflow-hidden flex-1 flex flex-col min-h-0">
        <div className="overflow-auto flex-1">
          <table className="w-full text-sm">
            <thead className="bg-slate-900/50 sticky top-0 z-10">
              <tr className="border-b border-slate-700">
                {([
                  { key: 'name', label: '名称', width: 'w-48' },
                  { key: 'casNumber', label: 'CAS 号', width: 'w-32' },
                  { key: 'formula', label: '分子式', width: 'w-28' },
                  { key: 'molecularWeight', label: '分子量', width: 'w-24' },
                  { key: 'type', label: '类型', width: 'w-24' },
                  { key: 'source', label: '来源', width: 'w-28' },
                  { key: 'createdAt', label: '创建时间', width: 'w-40' },
                ] as { key: SortKey; label: string; width: string }[]).map((col) => (
                  <th
                    key={col.key}
                    onClick={() => handleSort(col.key)}
                    className={cn(
                      'px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider cursor-pointer hover:text-slate-200 select-none',
                      col.width
                    )}
                  >
                    <span className="flex items-center gap-1.5">
                      {col.label}
                      <SortIcon k={col.key} />
                    </span>
                  </th>
                ))}
                <th className="px-4 py-3 text-right text-xs font-semibold text-slate-400 uppercase tracking-wider w-32">
                  操作
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/50">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-16 text-center text-slate-400">
                    <Loader2 size={28} className="mx-auto mb-2 animate-spin text-brand-400" />
                    正在加载谱库...
                  </td>
                </tr>
              ) : pageData.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-16 text-center text-slate-500">
                    <Info size={32} className="mx-auto mb-2 opacity-50" />
                    暂无符合条件的谱图数据
                  </td>
                </tr>
              ) : (
                pageData.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-4 py-3 text-slate-200 font-medium">{row.name}</td>
                    <td className="px-4 py-3 text-slate-300 font-mono text-xs">{row.casNumber || '-'}</td>
                    <td className="px-4 py-3 text-slate-300 font-mono text-xs">{row.formula || '-'}</td>
                    <td className="px-4 py-3 text-slate-300 font-mono">{row.molecularWeight.toFixed(2)}</td>
                    <td className="px-4 py-3"><TypeBadge type={row.type} /></td>
                    <td className="px-4 py-3"><SourceBadge source={row.source} /></td>
                    <td className="px-4 py-3 text-slate-400 text-xs">{formatDate(row.createdAt)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => handleView(row)}
                          className="p-1.5 rounded-md text-slate-400 hover:text-brand-400 hover:bg-brand-500/10 transition-colors"
                          title="查看"
                        >
                          <Eye size={14} />
                        </button>
                        <button
                          onClick={() => handleEdit(row)}
                          className="p-1.5 rounded-md text-slate-400 hover:text-amber-400 hover:bg-amber-500/10 transition-colors"
                          title="编辑"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          onClick={() => handleDelete(row.id)}
                          disabled={deletingId === row.id}
                          className="p-1.5 rounded-md text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors disabled:opacity-40"
                          title="删除"
                        >
                          {deletingId === row.id ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <Trash2 size={14} />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-3 border-t border-slate-700 flex items-center justify-between bg-slate-900/30">
          <div className="text-xs text-slate-400">
            共 <span className="text-slate-200 font-medium">{filteredData.length}</span> 条记录，
            第 <span className="text-slate-200 font-medium">{safePage}</span> / {totalPages} 页
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-700 disabled:opacity-40 disabled:hover:bg-transparent transition-colors"
            >
              <ChevronLeft size={16} />
            </button>
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              let pageNum = i + 1
              if (totalPages > 5) {
                if (safePage > 3) pageNum = safePage - 2 + i
                if (safePage > totalPages - 2) pageNum = totalPages - 4 + i
              }
              return (
                <button
                  key={pageNum}
                  onClick={() => setPage(pageNum)}
                  className={cn(
                    'w-8 h-8 rounded-md text-sm font-medium transition-colors',
                    safePage === pageNum
                      ? 'bg-brand-500 text-white shadow-glow-sm'
                      : 'text-slate-400 hover:text-white hover:bg-slate-700'
                  )}
                >
                  {pageNum}
                </button>
              )
            })}
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-700 disabled:opacity-40 disabled:hover:bg-transparent transition-colors"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {showImportDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="card w-full max-w-xl mx-4 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-700 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                <FileUp size={18} className="text-brand-400" />
                批量导入谱图
              </h3>
              <button
                onClick={() => setShowImportDialog(false)}
                className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="label">默认光谱类型</label>
                <select
                  className="select"
                  value={importType}
                  onChange={(e) => setImportType(e.target.value)}
                >
                  {['IR', 'RAMAN', 'MS'].map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
                <p className="text-[10px] text-slate-500 mt-1">.msp 文件将自动识别为 MS，其余按此类型入库</p>
              </div>

              <input
                ref={importFileInputRef}
                type="file"
                multiple
                accept=".jdx,.dx,.msp,.csv,.txt"
                className="hidden"
                onChange={onImportInputChange}
              />
              <div
                className="border-2 border-dashed border-slate-700 rounded-xl p-8 text-center hover:border-brand-500/50 transition-colors cursor-pointer"
                onClick={() => importFileInputRef.current?.click()}
              >
                <Upload size={36} className="mx-auto text-slate-500 mb-3" />
                <div className="text-sm text-slate-300 font-medium mb-1">
                  {pendingImportFiles && pendingImportFiles.length > 0
                    ? `已选择 ${pendingImportFiles.length} 个文件`
                    : '点击选择文件（支持多选）'}
                </div>
                <div className="text-xs text-slate-500">支持批量导入 .jdx / .msp / .csv / .txt 格式文件</div>
              </div>

              {importLogs.length > 0 && (
                <>
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="label mb-0">导入进度</label>
                      <span className="text-xs font-mono text-brand-400">{importProgress}%</span>
                    </div>
                    <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-brand-500 to-brand-400 transition-all duration-300 rounded-full"
                        style={{ width: `${importProgress}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="label">导入日志</label>
                    <div className="bg-slate-900 border border-slate-700 rounded-lg p-3 max-h-48 overflow-auto space-y-2">
                      {importLogs.map((log, i) => (
                        <div key={i} className="flex items-start gap-2 text-xs">
                          {log.status === 'success' ? (
                            <CheckCircle2 size={14} className="text-emerald-400 mt-0.5 flex-shrink-0" />
                          ) : (
                            <XCircle size={14} className="text-red-400 mt-0.5 flex-shrink-0" />
                          )}
                          <div>
                            <span className="text-slate-300 font-mono">{log.filename}</span>
                            <span className="text-slate-500 ml-2">{log.message}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
            <div className="px-5 py-4 border-t border-slate-700 flex items-center justify-end gap-3 bg-slate-900/30">
              <button onClick={() => setShowImportDialog(false)} className="btn-secondary">
                关闭
              </button>
              <button
                onClick={handleStartImport}
                disabled={importing || !pendingImportFiles || pendingImportFiles.length === 0}
                className="btn-primary disabled:opacity-50 disabled:pointer-events-none"
              >
                {importing ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    导入中...
                  </>
                ) : (
                  <>
                    <Upload size={16} />
                    开始导入
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {showEditDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="card w-full max-w-xl mx-4 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-700 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                {editingItem ? <Pencil size={18} className="text-amber-400" /> : <Plus size={18} className="text-brand-400" />}
                {editingItem ? '编辑谱图' : '新建谱图'}
              </h3>
              <button
                onClick={() => setShowEditDialog(false)}
                className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="label">化合物名称 *</label>
                  <input
                    type="text"
                    className="input"
                    placeholder="如：Ethanol"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label">CAS 号</label>
                  <input
                    type="text"
                    className="input font-mono text-xs"
                    placeholder="如：64-17-5"
                    value={formData.casNumber}
                    onChange={(e) => setFormData({ ...formData, casNumber: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label">分子式 *</label>
                  <input
                    type="text"
                    className="input font-mono text-xs"
                    placeholder="如：C2H6O"
                    value={formData.formula}
                    onChange={(e) => setFormData({ ...formData, formula: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label">分子量</label>
                  <input
                    type="number"
                    step="0.01"
                    className="input font-mono"
                    placeholder="如：46.07"
                    value={formData.molecularWeight}
                    onChange={(e) => setFormData({ ...formData, molecularWeight: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label">光谱类型</label>
                  <select
                    className="select"
                    value={formData.type}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                  >
                    {['IR', 'RAMAN', 'MS'].map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="label">来源</label>
                  <select
                    className="select"
                    value={formData.source}
                    onChange={(e) => setFormData({ ...formData, source: e.target.value })}
                  >
                    {['NIST', 'PubChem', 'MassBank', '用户自建', '导入'].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="label">
                    谱图文件 {editingItem ? '（可选，留空则保留原数据）' : '（可选）'}
                  </label>
                  <input
                    ref={editFileInputRef}
                    type="file"
                    accept=".jdx,.dx,.msp,.csv,.txt"
                    className="hidden"
                    onChange={(e) => setUploadedFile(e.target.files?.[0] || null)}
                  />
                  <div
                    className="border-2 border-dashed border-slate-700 rounded-lg p-4 text-center hover:border-brand-500/50 transition-colors cursor-pointer"
                    onClick={() => editFileInputRef.current?.click()}
                  >
                    {uploadedFile ? (
                      <div className="flex items-center justify-center gap-2 text-sm text-slate-300">
                        <FileUp size={16} className="text-brand-400" />
                        {uploadedFile.name}
                        <button
                          onClick={(e) => { e.stopPropagation(); setUploadedFile(null); if (editFileInputRef.current) editFileInputRef.current.value = '' }}
                          className="ml-2 text-red-400 hover:text-red-300"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ) : (
                      <div>
                        <FileUp size={20} className="mx-auto text-slate-500 mb-1" />
                        <div className="text-xs text-slate-400">点击上传 .jdx / .msp / .csv 文件</div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
            <div className="px-5 py-4 border-t border-slate-700 flex items-center justify-end gap-3 bg-slate-900/30">
              <button onClick={() => setShowEditDialog(false)} className="btn-secondary">
                取消
              </button>
              <button onClick={handleSave} disabled={saving} className="btn-primary disabled:opacity-50 disabled:pointer-events-none">
                {saving ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    保存中...
                  </>
                ) : (
                  editingItem ? '保存修改' : '创建谱图'
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {showViewDialog && viewingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="card w-full max-w-2xl mx-4 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-700 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                <Eye size={18} className="text-brand-400" />
                谱图详情
              </h3>
              <button
                onClick={() => setShowViewDialog(false)}
                className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-3 text-sm">
                {[
                  ['名称', viewingItem.name],
                  ['CAS 号', viewingItem.casNumber || '-'],
                  ['分子式', viewingItem.formula || '-'],
                  ['分子量', viewingItem.molecularWeight.toFixed(2)],
                  ['类型', viewingItem.type],
                  ['来源', viewingItem.source],
                  ['创建时间', formatDate(viewingItem.createdAt)],
                  ['ID', viewingItem.id],
                ].map(([k, v]) => (
                  <div key={k} className="bg-slate-900/50 rounded-lg px-3 py-2">
                    <div className="text-xs text-slate-500 uppercase tracking-wider">{k}</div>
                    <div className="text-slate-200 font-mono text-sm mt-0.5 break-all">{v}</div>
                  </div>
                ))}
              </div>
              <div className="bg-slate-900/50 border border-slate-700/50 rounded-lg p-3">
                {viewLoading ? (
                  <div className="py-12 text-center text-slate-400">
                    <Loader2 size={24} className="mx-auto mb-2 animate-spin text-brand-400" />
                    加载谱图数据...
                  </div>
                ) : viewSpectrum ? (
                  <SpectrumCanvas
                    spectrumData={[viewSpectrum]}
                    showPeaks
                    xLabel="Wavenumber (cm⁻¹)"
                    yLabel="Absorbance"
                    height={240}
                  />
                ) : (
                  <div className="py-12 text-center text-slate-500">
                    <Database size={28} className="mx-auto mb-2 opacity-50" />
                    <div className="text-sm">该谱图暂无可视化数据</div>
                  </div>
                )}
              </div>
            </div>
            <div className="px-5 py-4 border-t border-slate-700 flex items-center justify-end gap-3 bg-slate-900/30">
              <button onClick={() => setShowViewDialog(false)} className="btn-secondary">
                关闭
              </button>
              <button
                onClick={() => { setShowViewDialog(false); handleEdit(viewingItem) }}
                className="btn-primary"
              >
                <Pencil size={14} />
                编辑
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
