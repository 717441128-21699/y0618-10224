import React from 'react'
import {
  ZoomIn,
  ZoomOut,
  Move,
  RotateCcw,
  MapPin,
  Download,
  Maximize2,
  Grid3X3,
} from 'lucide-react'
import { cn } from '@/lib/utils'

export interface SpectrumToolbarProps {
  showPeaks: boolean
  onTogglePeaks: () => void
  onZoomIn: () => void
  onZoomOut: () => void
  onReset: () => void
  onExportImage?: () => void
  onFullscreen?: () => void
  showGrid?: boolean
  onToggleGrid?: () => void
  className?: string
}

interface ToolButtonProps {
  icon: React.ReactNode
  label: string
  onClick?: () => void
  active?: boolean
  disabled?: boolean
}

function ToolButton({ icon, label, onClick, active, disabled }: ToolButtonProps) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={label}
      className={cn(
        'group relative p-2 rounded-lg transition-all duration-200 border',
        active
          ? 'bg-brand-500/20 text-brand-300 border-brand-500/30 shadow-glow-sm'
          : 'bg-slate-800/50 text-slate-400 hover:text-white hover:bg-slate-700/50 border-slate-700/50 hover:border-slate-600',
        disabled && 'opacity-50 cursor-not-allowed hover:bg-slate-800/50 hover:text-slate-400'
      )}
    >
      {icon}
      <span className="absolute left-1/2 -translate-x-1/2 -bottom-8 px-2 py-1 bg-slate-900 text-slate-300 text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap border border-slate-700 z-50">
        {label}
      </span>
    </button>
  )
}

export default function SpectrumToolbar({
  showPeaks,
  onTogglePeaks,
  onZoomIn,
  onZoomOut,
  onReset,
  onExportImage,
  onFullscreen,
  showGrid = true,
  onToggleGrid,
  className,
}: SpectrumToolbarProps) {
  return (
    <div
      className={cn(
        'flex items-center gap-1 p-1.5 bg-slate-850/80 rounded-xl border border-slate-700/50 backdrop-blur-sm',
        className
      )}
    >
      <div className="flex items-center gap-1 pr-1.5 border-r border-slate-700/50">
        <ToolButton icon={<ZoomIn size={18} />} label="放大" onClick={onZoomIn} />
        <ToolButton icon={<ZoomOut size={18} />} label="缩小" onClick={onZoomOut} />
        <ToolButton icon={<RotateCcw size={18} />} label="重置视图" onClick={onReset} />
      </div>

      <div className="flex items-center gap-1 px-1.5 border-r border-slate-700/50">
        <ToolButton
          icon={<MapPin size={18} />}
          label={showPeaks ? '隐藏峰标注' : '显示峰标注'}
          onClick={onTogglePeaks}
          active={showPeaks}
        />
        {onToggleGrid && (
          <ToolButton
            icon={<Grid3X3 size={18} />}
            label={showGrid ? '隐藏网格' : '显示网格'}
            onClick={onToggleGrid}
            active={showGrid}
          />
        )}
      </div>

      <div className="flex items-center gap-1 pl-1.5">
        {onExportImage && (
          <ToolButton icon={<Download size={18} />} label="导出图片" onClick={onExportImage} />
        )}
        {onFullscreen && (
          <ToolButton icon={<Maximize2 size={18} />} label="全屏" onClick={onFullscreen} />
        )}
      </div>

      <div className="flex items-center gap-1.5 pl-3 ml-auto text-xs text-slate-500">
        <Move size={14} />
        <span>拖拽平移 · 滚轮缩放</span>
      </div>
    </div>
  )
}
