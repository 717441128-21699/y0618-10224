import { useState } from 'react'
import {
  ChevronDown,
  ChevronUp,
  History,
  Undo2,
  Redo2,
  Save,
  Trash2,
  FolderOpen,
  Clock,
  ListChecks,
} from 'lucide-react'
import { useSpectrumStore } from '@/store/useSpectrumStore'
import { cn, formatDate } from '@/lib/utils'

const typeLabels: Record<string, string> = {
  baseline: '基线校正',
  smoothing: '平滑滤波',
  normalization: '归一化',
  custom: '自定义',
}

export default function HistoryPanel() {
  const [collapsed, setCollapsed] = useState(false)
  const [showSaveModal, setShowSaveModal] = useState(false)
  const [pipelineName, setPipelineName] = useState('')

  const undo = useSpectrumStore((s) => s.undo)
  const redo = useSpectrumStore((s) => s.redo)
  const canUndo = useSpectrumStore((s) => s.canUndo())
  const canRedo = useSpectrumStore((s) => s.canRedo())
  const processingSteps = useSpectrumStore((s) => s.processingSteps)
  const savedPipelines = useSpectrumStore((s) => s.savedPipelines)
  const savePipeline = useSpectrumStore((s) => s.savePipeline)
  const deletePipeline = useSpectrumStore((s) => s.deletePipeline)
  const loadPipeline = useSpectrumStore((s) => s.loadPipeline)
  const clearProcessingSteps = useSpectrumStore((s) => s.clearProcessingSteps)

  const handleSave = () => {
    if (pipelineName.trim()) {
      savePipeline(pipelineName.trim())
      setPipelineName('')
      setShowSaveModal(false)
    }
  }

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700/50">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-brand-500/20 text-brand-400">
            <History className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-200">操作历史</h3>
            <p className="text-xs text-slate-500">History &amp; Pipelines</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowSaveModal(true)}
            disabled={processingSteps.length === 0}
            className="btn-ghost p-1.5 disabled:opacity-50 disabled:pointer-events-none"
            title="保存处理方案"
          >
            <Save className="w-4 h-4" />
          </button>
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="p-1 text-slate-400 hover:text-slate-200 transition-colors"
          >
            {collapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="p-4 space-y-4">
          <div className="flex items-center gap-2">
            <button
              onClick={undo}
              disabled={!canUndo}
              className="flex-1 btn-secondary disabled:opacity-50 disabled:pointer-events-none"
            >
              <Undo2 className="w-4 h-4" />
              <span>撤销</span>
            </button>
            <button
              onClick={redo}
              disabled={!canRedo}
              className="flex-1 btn-secondary disabled:opacity-50 disabled:pointer-events-none"
            >
              <Redo2 className="w-4 h-4" />
              <span>重做</span>
            </button>
          </div>

          <div className="divider" />

          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <ListChecks className="w-4 h-4 text-slate-400" />
                <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">
                  处理步骤
                </span>
              </div>
              {processingSteps.length > 0 && (
                <button
                  onClick={clearProcessingSteps}
                  className="text-xs text-red-400 hover:text-red-300 transition-colors"
                >
                  清空
                </button>
              )}
            </div>
            {processingSteps.length === 0 ? (
              <div className="text-center py-6 text-slate-500 text-sm">
                暂无处理步骤
              </div>
            ) : (
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {processingSteps.map((step, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2 px-3 py-2 bg-slate-900/50 rounded-lg"
                  >
                    <span className="flex-shrink-0 w-5 h-5 bg-slate-700 rounded text-xs text-slate-400 flex items-center justify-center">
                      {idx + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm text-slate-200 truncate">{step.name}</div>
                      <div className="text-xs text-slate-500">
                        {typeLabels[step.type] || step.type}
                      </div>
                    </div>
                    <span className="text-xs text-slate-500 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatDate(new Date(step.timestamp), 'HH:mm:ss')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="divider" />

          <div>
            <div className="flex items-center gap-2 mb-2">
              <FolderOpen className="w-4 h-4 text-slate-400" />
              <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">
                已保存方案
              </span>
            </div>
            {savedPipelines.length === 0 ? (
              <div className="text-center py-6 text-slate-500 text-sm">
                暂无保存的处理方案
              </div>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {savedPipelines.map((pipeline) => (
                  <div
                    key={pipeline.id}
                    className="flex items-center gap-2 px-3 py-2.5 bg-slate-900/50 rounded-lg group"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="text-sm text-slate-200 truncate">{pipeline.name}</div>
                      <div className="text-xs text-slate-500 flex items-center gap-1">
                        <ListChecks className="w-3 h-3" />
                        {pipeline.steps.length} 步骤
                        <span className="mx-1">·</span>
                        <Clock className="w-3 h-3" />
                        {formatDate(new Date(pipeline.createdAt))}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => loadPipeline(pipeline.id)}
                        className="p-1.5 text-slate-400 hover:text-brand-400 hover:bg-slate-800 rounded transition-colors"
                        title="加载方案"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => deletePipeline(pipeline.id)}
                        className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-slate-800 rounded transition-colors"
                        title="删除方案"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {showSaveModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="card w-full max-w-sm p-5">
            <h4 className="text-base font-semibold text-slate-200 mb-4">保存处理方案</h4>
            <div className="space-y-4">
              <div>
                <label className="label">方案名称</label>
                <input
                  type="text"
                  value={pipelineName}
                  onChange={(e) => setPipelineName(e.target.value)}
                  placeholder="输入方案名称..."
                  className="input"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSave()
                  }}
                />
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setShowSaveModal(false)}
                  className="flex-1 btn-secondary"
                >
                  取消
                </button>
                <button
                  onClick={handleSave}
                  disabled={!pipelineName.trim()}
                  className="flex-1 btn-primary disabled:opacity-50 disabled:pointer-events-none"
                >
                  <Save className="w-4 h-4" />
                  <span>保存</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
