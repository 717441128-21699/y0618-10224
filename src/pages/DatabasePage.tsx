import { useState, useMemo } from 'react'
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
} from 'lucide-react'
import { cn, formatDate } from '@/lib/utils'

type SortKey = 'name' | 'casNumber' | 'formula' | 'molecularWeight' | 'type' | 'source' | 'createdAt'
type SortOrder = 'asc' | 'desc'

interface DbSpectrum {
  id: string
  name: string
  casNumber: string
  formula: string
  molecularWeight: number
  type: string
  source: 'NIST' | '用户' | '导入' | 'PubChem' | 'MassBank'
  createdAt: string
}

const MOCK_DATA: DbSpectrum[] = [
  { id: 'sp-001', name: 'Ethanol', casNumber: '64-17-5', formula: 'C2H6O', molecularWeight: 46.07, type: 'IR', source: 'NIST', createdAt: '2025-01-15T08:30:00Z' },
  { id: 'sp-002', name: 'Ethanol', casNumber: '64-17-5', formula: 'C2H6O', molecularWeight: 46.07, type: 'RAMAN', source: 'NIST', createdAt: '2025-01-15T08:35:00Z' },
  { id: 'sp-003', name: 'Ethanol', casNumber: '64-17-5', formula: 'C2H6O', molecularWeight: 46.07, type: 'MS', source: 'MassBank', createdAt: '2025-01-15T08:40:00Z' },
  { id: 'sp-004', name: 'Benzene', casNumber: '71-43-2', formula: 'C6H6', molecularWeight: 78.11, type: 'IR', source: 'PubChem', createdAt: '2025-01-16T09:15:00Z' },
  { id: 'sp-005', name: 'Benzene', casNumber: '71-43-2', formula: 'C6H6', molecularWeight: 78.11, type: 'RAMAN', source: 'NIST', createdAt: '2025-01-16T09:20:00Z' },
  { id: 'sp-006', name: 'Benzene', casNumber: '71-43-2', formula: 'C6H6', molecularWeight: 78.11, type: 'MS', source: 'MassBank', createdAt: '2025-01-16T09:25:00Z' },
  { id: 'sp-007', name: 'Toluene', casNumber: '108-88-3', formula: 'C7H8', molecularWeight: 92.14, type: 'IR', source: 'PubChem', createdAt: '2025-01-17T10:00:00Z' },
  { id: 'sp-008', name: 'Toluene', casNumber: '108-88-3', formula: 'C7H8', molecularWeight: 92.14, type: 'RAMAN', source: 'NIST', createdAt: '2025-01-17T10:05:00Z' },
  { id: 'sp-009', name: 'Toluene', casNumber: '108-88-3', formula: 'C7H8', molecularWeight: 92.14, type: 'MS', source: 'MassBank', createdAt: '2025-01-17T10:10:00Z' },
  { id: 'sp-010', name: 'Caffeine', casNumber: '58-08-2', formula: 'C8H10N4O2', molecularWeight: 194.19, type: 'IR', source: 'PubChem', createdAt: '2025-01-18T11:20:00Z' },
  { id: 'sp-011', name: 'Caffeine', casNumber: '58-08-2', formula: 'C8H10N4O2', molecularWeight: 194.19, type: 'RAMAN', source: 'NIST', createdAt: '2025-01-18T11:25:00Z' },
  { id: 'sp-012', name: 'Caffeine', casNumber: '58-08-2', formula: 'C8H10N4O2', molecularWeight: 194.19, type: 'MS', source: 'MassBank', createdAt: '2025-01-18T11:30:00Z' },
  { id: 'sp-013', name: 'Glucose', casNumber: '50-99-7', formula: 'C6H12O6', molecularWeight: 180.16, type: 'IR', source: 'PubChem', createdAt: '2025-01-19T13:45:00Z' },
  { id: 'sp-014', name: 'Glucose', casNumber: '50-99-7', formula: 'C6H12O6', molecularWeight: 180.16, type: 'RAMAN', source: 'NIST', createdAt: '2025-01-19T13:50:00Z' },
  { id: 'sp-015', name: 'Glucose', casNumber: '50-99-7', formula: 'C6H12O6', molecularWeight: 180.16, type: 'MS', source: 'MassBank', createdAt: '2025-01-19T13:55:00Z' },
  { id: 'sp-016', name: 'Methanol', casNumber: '67-56-1', formula: 'CH4O', molecularWeight: 32.04, type: 'IR', source: 'PubChem', createdAt: '2025-01-20T14:00:00Z' },
  { id: 'sp-017', name: 'Methanol', casNumber: '67-56-1', formula: 'CH4O', molecularWeight: 32.04, type: 'MS', source: 'MassBank', createdAt: '2025-01-20T14:10:00Z' },
  { id: 'sp-018', name: 'Acetone', casNumber: '67-64-1', formula: 'C3H6O', molecularWeight: 58.08, type: 'IR', source: 'PubChem', createdAt: '2025-01-21T15:00:00Z' },
  { id: 'sp-019', name: 'Acetone', casNumber: '67-64-1', formula: 'C3H6O', molecularWeight: 58.08, type: 'RAMAN', source: 'NIST', createdAt: '2025-01-21T15:05:00Z' },
  { id: 'sp-020', name: 'Acetone', casNumber: '67-64-1', formula: 'C3H6O', molecularWeight: 58.08, type: 'MS', source: 'MassBank', createdAt: '2025-01-21T15:10:00Z' },
  { id: 'sp-021', name: 'Water', casNumber: '7732-18-5', formula: 'H2O', molecularWeight: 18.02, type: 'IR', source: 'PubChem', createdAt: '2025-01-22T16:00:00Z' },
  { id: 'sp-022', name: 'Water', casNumber: '7732-18-5', formula: 'H2O', molecularWeight: 18.02, type: 'RAMAN', source: 'NIST', createdAt: '2025-01-22T16:05:00Z' },
  { id: 'sp-023', name: 'Aspirin', casNumber: '50-78-2', formula: 'C9H8O4', molecularWeight: 180.16, type: 'IR', source: 'PubChem', createdAt: '2025-01-23T09:30:00Z' },
  { id: 'sp-024', name: 'Aspirin', casNumber: '50-78-2', formula: 'C9H8O4', molecularWeight: 180.16, type: 'MS', source: 'MassBank', createdAt: '2025-01-23T09:40:00Z' },
  { id: 'sp-025', name: 'Sucrose', casNumber: '57-50-1', formula: 'C12H22O11', molecularWeight: 342.30, type: 'IR', source: 'PubChem', createdAt: '2025-01-24T10:15:00Z' },
  { id: 'sp-026', name: 'Sucrose', casNumber: '57-50-1', formula: 'C12H22O11', molecularWeight: 342.30, type: 'RAMAN', source: 'NIST', createdAt: '2025-01-24T10:20:00Z' },
  { id: 'sp-027', name: 'Chloroform', casNumber: '67-66-3', formula: 'CHCl3', molecularWeight: 119.38, type: 'IR', source: 'PubChem', createdAt: '2025-01-25T11:00:00Z' },
  { id: 'sp-028', name: 'Chloroform', casNumber: '67-66-3', formula: 'CHCl3', molecularWeight: 119.38, type: 'MS', source: 'MassBank', createdAt: '2025-01-25T11:10:00Z' },
  { id: 'sp-029', name: 'Acetic Acid', casNumber: '64-19-7', formula: 'C2H4O2', molecularWeight: 60.05, type: 'IR', source: 'PubChem', createdAt: '2025-01-26T13:30:00Z' },
  { id: 'sp-030', name: 'Acetic Acid', casNumber: '64-19-7', formula: 'C2H4O2', molecularWeight: 60.05, type: 'RAMAN', source: 'NIST', createdAt: '2025-01-26T13:35:00Z' },
  { id: 'sp-031', name: 'Sodium Chloride', casNumber: '7647-14-5', formula: 'NaCl', molecularWeight: 58.44, type: 'IR', source: 'PubChem', createdAt: '2025-01-27T14:00:00Z' },
  { id: 'sp-032', name: 'Paracetamol', casNumber: '103-90-2', formula: 'C8H9NO2', molecularWeight: 151.16, type: 'IR', source: '用户', createdAt: '2025-01-28T15:20:00Z' },
]

const SPECTRUM_TYPES = ['全部', 'IR', 'RAMAN', 'MS', 'NMR', 'UV-Vis']
const SOURCES = ['全部', 'NIST', 'PubChem', 'MassBank', '用户', '导入']
const PAGE_SIZE = 10

interface ImportLog {
  filename: string
  status: 'success' | 'error' | 'pending'
  message?: string
  timestamp: string
}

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
    NMR: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    'UV-Vis': 'bg-pink-500/15 text-pink-400 border-pink-500/30',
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
    用户: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    导入: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30',
  }
  return (
    <span className={cn('badge border', colorMap[source] || 'bg-slate-500/15 text-slate-400 border-slate-500/30')}>
      {source}
    </span>
  )
}

export default function DatabasePage() {
  const [searchTerm, setSearchTerm] = useState('')
  const [typeFilter, setTypeFilter] = useState('全部')
  const [sourceFilter, setSourceFilter] = useState('全部')
  const [sortKey, setSortKey] = useState<SortKey>('createdAt')
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc')
  const [page, setPage] = useState(1)
  const [data, setData] = useState<DbSpectrum[]>(MOCK_DATA)
  const [showImportDialog, setShowImportDialog] = useState(false)
  const [showEditDialog, setShowEditDialog] = useState(false)
  const [editingItem, setEditingItem] = useState<DbSpectrum | null>(null)
  const [showViewDialog, setShowViewDialog] = useState(false)
  const [viewingItem, setViewingItem] = useState<DbSpectrum | null>(null)

  const [importProgress, setImportProgress] = useState(0)
  const [importing, setImporting] = useState(false)
  const [importLogs, setImportLogs] = useState<ImportLog[]>([])

  const [formData, setFormData] = useState<CompoundFormData>({
    name: '',
    casNumber: '',
    formula: '',
    molecularWeight: '',
    type: 'IR',
    source: '用户',
  })
  const [uploadedFile, setUploadedFile] = useState<File | null>(null)

  const filteredData = useMemo(() => {
    let result = [...data]
    if (searchTerm) {
      const term = searchTerm.toLowerCase()
      result = result.filter(
        (s) => s.name.toLowerCase().includes(term) || s.casNumber.toLowerCase().includes(term)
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

  const totalPages = Math.ceil(filteredData.length / PAGE_SIZE)
  const pageData = filteredData.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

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
    setEditingItem(null)
    setFormData({ name: '', casNumber: '', formula: '', molecularWeight: '', type: 'IR', source: '用户' })
    setUploadedFile(null)
    setShowEditDialog(true)
  }

  const handleEdit = (item: DbSpectrum) => {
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

  const handleView = (item: DbSpectrum) => {
    setViewingItem(item)
    setShowViewDialog(true)
  }

  const handleDelete = (id: string) => {
    if (confirm('确定要删除这条谱图记录吗？')) {
      setData((prev) => prev.filter((d) => d.id !== id))
    }
  }

  const handleSave = () => {
    if (!formData.name.trim()) {
      alert('请输入化合物名称')
      return
    }
    if (editingItem) {
      setData((prev) =>
        prev.map((d) =>
          d.id === editingItem.id
            ? {
                ...d,
                name: formData.name,
                casNumber: formData.casNumber,
                formula: formData.formula,
                molecularWeight: parseFloat(formData.molecularWeight) || 0,
                type: formData.type,
                source: formData.source as DbSpectrum['source'],
              }
            : d
        )
      )
    } else {
      const newItem: DbSpectrum = {
        id: 'sp-' + Date.now(),
        name: formData.name,
        casNumber: formData.casNumber,
        formula: formData.formula,
        molecularWeight: parseFloat(formData.molecularWeight) || 0,
        type: formData.type,
        source: formData.source as DbSpectrum['source'],
        createdAt: new Date().toISOString(),
      }
      setData((prev) => [newItem, ...prev])
    }
    setShowEditDialog(false)
  }

  const handleStartImport = async () => {
    if (importing) return
    setImporting(true)
    setImportProgress(0)
    setImportLogs([])

    const mockFiles = ['sample1.jdx', 'sample2.msp', 'sample3.jdx', 'sample4.msp', 'sample5.jdx']

    for (let i = 0; i < mockFiles.length; i++) {
      await new Promise((r) => setTimeout(r, 600))
      const success = Math.random() > 0.2
      setImportLogs((prev) => [
        ...prev,
        {
          filename: mockFiles[i],
          status: success ? 'success' : 'error',
          message: success ? '解析成功，已导入数据库' : '文件格式错误，无法解析',
          timestamp: new Date().toLocaleTimeString(),
        },
      ])
      setImportProgress(Math.round(((i + 1) / mockFiles.length) * 100))
    }
    setImporting(false)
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
            管理光谱数据库，支持 NIST 导入、自定义添加、检索和编辑
          </p>
        </div>
      </div>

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
            导入 NIST 谱库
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
              {pageData.length === 0 ? (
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
                    <td className="px-4 py-3 text-slate-300 font-mono text-xs">{row.casNumber}</td>
                    <td className="px-4 py-3 text-slate-300 font-mono text-xs">{row.formula}</td>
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
                          className="p-1.5 rounded-md text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                          title="删除"
                        >
                          <Trash2 size={14} />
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
            第 <span className="text-slate-200 font-medium">{page}</span> / {Math.max(1, totalPages)} 页
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-700 disabled:opacity-40 disabled:hover:bg-transparent transition-colors"
            >
              <ChevronLeft size={16} />
            </button>
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              let pageNum = i + 1
              if (totalPages > 5) {
                if (page > 3) pageNum = page - 2 + i
                if (page > totalPages - 2) pageNum = totalPages - 4 + i
              }
              return (
                <button
                  key={pageNum}
                  onClick={() => setPage(pageNum)}
                  className={cn(
                    'w-8 h-8 rounded-md text-sm font-medium transition-colors',
                    page === pageNum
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
              disabled={page >= totalPages}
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
                导入 NIST 谱库
              </h3>
              <button
                onClick={() => setShowImportDialog(false)}
                className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div
                className="border-2 border-dashed border-slate-700 rounded-xl p-8 text-center hover:border-brand-500/50 transition-colors cursor-pointer"
                onClick={() => handleStartImport()}
              >
                <Upload size={36} className="mx-auto text-slate-500 mb-3" />
                <div className="text-sm text-slate-300 font-medium mb-1">
                  点击或拖拽文件到此处上传
                </div>
                <div className="text-xs text-slate-500">支持批量导入 .jdx / .msp 格式文件</div>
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
                          <span className="text-slate-500 font-mono mt-0.5">{log.timestamp}</span>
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
                disabled={importing}
                className="btn-primary"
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
                  <label className="label">分子式</label>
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
                    {['IR', 'RAMAN', 'MS', 'NMR', 'UV-Vis'].map((t) => (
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
                    {['NIST', 'PubChem', 'MassBank', '用户', '导入'].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="label">谱图文件</label>
                  <div className="border-2 border-dashed border-slate-700 rounded-lg p-4 text-center hover:border-brand-500/50 transition-colors cursor-pointer">
                    {uploadedFile ? (
                      <div className="flex items-center justify-center gap-2 text-sm text-slate-300">
                        <FileUp size={16} className="text-brand-400" />
                        {uploadedFile.name}
                        <button
                          onClick={(e) => { e.stopPropagation(); setUploadedFile(null) }}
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
              <button onClick={handleSave} className="btn-primary">
                {editingItem ? '保存修改' : '创建谱图'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showViewDialog && viewingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="card w-full max-w-lg mx-4 overflow-hidden">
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
                  ['CAS 号', viewingItem.casNumber],
                  ['分子式', viewingItem.formula],
                  ['分子量', viewingItem.molecularWeight.toFixed(2)],
                  ['类型', viewingItem.type],
                  ['来源', viewingItem.source],
                  ['创建时间', formatDate(viewingItem.createdAt)],
                  ['ID', viewingItem.id],
                ].map(([k, v]) => (
                  <div key={k} className="bg-slate-900/50 rounded-lg px-3 py-2">
                    <div className="text-xs text-slate-500 uppercase tracking-wider">{k}</div>
                    <div className="text-slate-200 font-mono text-sm mt-0.5">{v}</div>
                  </div>
                ))}
              </div>
              <div className="bg-slate-900/50 border border-slate-700/50 rounded-lg p-8 text-center">
                <Database size={32} className="mx-auto text-slate-600 mb-2" />
                <div className="text-sm text-slate-500">谱图预览区域</div>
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

