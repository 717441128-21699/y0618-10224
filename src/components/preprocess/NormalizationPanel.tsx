import { useState } from 'react'
import { ChevronDown, ChevronUp, BarChart3 } from 'lucide-react'
import { useSpectrumStore } from '@/store/useSpectrumStore'
import { cn } from '@/lib/utils'

const normalizationMethods = [
  { key: 'MIN_MAX', label: '最大最小', desc: 'Min-Max' },
  { key: 'AREA', label: '面积', desc: 'Area' },
  { key: 'VECTOR', label: '向量', desc: 'Vector' },
  { key: 'SNV', label: 'SNV', desc: 'Standard Normal Variate' },
] as const

export default function NormalizationPanel() {
  const [collapsed, setCollapsed] = useState(false)
  const normalization = useSpectrumStore((s) => s.preprocessConfig.normalization)
  const setNormalizationConfig = useSpectrumStore((s) => s.setNormalizationConfig)

  return (
    <div className={cn('card overflow-hidden', !normalization.enabled && 'opacity-75')}>
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700/50">
        <div className="flex items-center gap-3">
          <div className={cn(
            'w-8 h-8 rounded-lg flex items-center justify-center',
            normalization.enabled ? 'bg-brand-500/20 text-brand-400' : 'bg-slate-700/50 text-slate-400'
          )}>
            <BarChart3 className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-200">归一化</h3>
            <p className="text-xs text-slate-500">Normalization</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setNormalizationConfig({ enabled: !normalization.enabled })}
            className={cn(
              'relative w-10 h-5 rounded-full transition-colors duration-200',
              normalization.enabled ? 'bg-brand-500' : 'bg-slate-700'
            )}
          >
            <span
              className={cn(
                'absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform duration-200',
                normalization.enabled ? 'translate-x-5' : 'translate-x-0.5'
              )}
            />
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
        <div className="p-4">
          <label className="label">归一化方法</label>
          <div className="grid grid-cols-2 gap-2">
            {normalizationMethods.map((method) => (
              <button
                key={method.key}
                onClick={() => setNormalizationConfig({ method: method.key })}
                className={cn(
                  'px-3 py-2.5 rounded-lg text-left transition-all',
                  normalization.method === method.key
                    ? 'bg-brand-500/20 text-brand-400 border border-brand-500/30'
                    : 'bg-slate-800 text-slate-400 border border-slate-700 hover:bg-slate-700/50'
                )}
              >
                <div className="text-sm font-medium">{method.label}</div>
                <div className="text-xs text-slate-500 mt-0.5">{method.desc}</div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
