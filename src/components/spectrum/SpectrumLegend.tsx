import React from 'react'
import { Eye, EyeOff, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface LegendItem {
  id: string
  name: string
  color: string
  visible: boolean
  pointCount?: number
}

export interface SpectrumLegendProps {
  items: LegendItem[]
  onToggleVisibility: (id: string) => void
  onRemove?: (id: string) => void
  onRename?: (id: string, name: string) => void
  className?: string
  title?: string
}

export default function SpectrumLegend({
  items,
  onToggleVisibility,
  onRemove,
  onRename,
  className,
  title = '谱图列表',
}: SpectrumLegendProps) {
  return (
    <div className={cn('card p-3', className)}>
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-sm font-semibold text-slate-200">{title}</h4>
        <span className="text-xs text-slate-500">{items.length} 条</span>
      </div>

      {items.length === 0 ? (
        <div className="py-8 text-center text-sm text-slate-500">
          暂无谱图数据
        </div>
      ) : (
        <div className="flex flex-col gap-1.5 max-h-64 overflow-y-auto pr-1">
          {items.map((item) => (
            <LegendItemRow
              key={item.id}
              item={item}
              onToggleVisibility={onToggleVisibility}
              onRemove={onRemove}
              onRename={onRename}
            />
          ))}
        </div>
      )}
    </div>
  )
}

interface LegendItemRowProps {
  item: LegendItem
  onToggleVisibility: (id: string) => void
  onRemove?: (id: string) => void
  onRename?: (id: string, name: string) => void
}

function LegendItemRow({ item, onToggleVisibility, onRemove, onRename }: LegendItemRowProps) {
  const [isEditing, setIsEditing] = React.useState(false)
  const [editName, setEditName] = React.useState(item.name)
  const inputRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus()
      inputRef.current.select()
    }
  }, [isEditing])

  const handleRenameSubmit = () => {
    if (onRename && editName.trim()) {
      onRename(item.id, editName.trim())
    } else {
      setEditName(item.name)
    }
    setIsEditing(false)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleRenameSubmit()
    } else if (e.key === 'Escape') {
      setEditName(item.name)
      setIsEditing(false)
    }
  }

  return (
    <div
      className={cn(
        'group flex items-center gap-2 p-2 rounded-lg transition-all duration-200',
        item.visible
          ? 'bg-slate-800/50 hover:bg-slate-700/50'
          : 'bg-slate-800/20 hover:bg-slate-800/40 opacity-60'
      )}
    >
      <div
        className="w-3 h-3 rounded-full flex-shrink-0 shadow-sm"
        style={{
          backgroundColor: item.color,
          boxShadow: item.visible ? `0 0 8px ${item.color}50` : 'none',
        }}
      />

      {isEditing ? (
        <input
          ref={inputRef}
          type="text"
          value={editName}
          onChange={(e) => setEditName(e.target.value)}
          onBlur={handleRenameSubmit}
          onKeyDown={handleKeyDown}
          className="flex-1 min-w-0 bg-slate-900 text-sm text-slate-200 px-2 py-0.5 rounded border border-brand-500/50 focus:outline-none focus:ring-1 focus:ring-brand-500"
        />
      ) : (
        <button
          onClick={() => onRename && setIsEditing(true)}
          className={cn(
            'flex-1 min-w-0 text-left text-sm truncate transition-colors',
            item.visible ? 'text-slate-200' : 'text-slate-500 line-through',
            onRename && 'cursor-pointer hover:text-brand-300'
          )}
          title={onRename ? '点击重命名' : item.name}
        >
          {item.name}
        </button>
      )}

      {item.pointCount !== undefined && (
        <span className="text-xs text-slate-500 font-mono flex-shrink-0">
          {item.pointCount.toLocaleString()}
        </span>
      )}

      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
        <button
          onClick={() => onToggleVisibility(item.id)}
          className={cn(
            'p-1 rounded transition-colors',
            item.visible
              ? 'text-slate-400 hover:text-brand-300 hover:bg-slate-700/50'
              : 'text-slate-600 hover:text-slate-400 hover:bg-slate-700/50'
          )}
          title={item.visible ? '隐藏' : '显示'}
        >
          {item.visible ? <Eye size={14} /> : <EyeOff size={14} />}
        </button>

        {onRemove && (
          <button
            onClick={() => onRemove(item.id)}
            className="p-1 rounded text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-colors"
            title="移除"
          >
            <Trash2 size={14} />
          </button>
        )}
      </div>
    </div>
  )
}
