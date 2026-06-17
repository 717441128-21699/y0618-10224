import { useState } from 'react'
import { ChevronDown, ChevronUp, TrendingUp } from 'lucide-react'
import { useSpectrumStore } from '@/store/useSpectrumStore'
import { cn } from '@/lib/utils'

function SliderWithInput({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  onChange: (val: number) => void
}) {
  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange(parseFloat(e.target.value))
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value)
    if (!isNaN(val)) {
      onChange(Math.min(Math.max(val, min), max))
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="label">{label}</label>
        <input
          type="number"
          value={value}
          min={min}
          max={max}
          step={step}
          onChange={handleInputChange}
          className="w-24 px-2 py-1 text-right text-sm bg-slate-900 border border-slate-700 rounded text-slate-200 focus:outline-none focus:border-brand-400 focus:ring-1 focus:ring-brand-400"
        />
      </div>
      <input
        type="range"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={handleSliderChange}
        className="slider"
      />
    </div>
  )
}

export default function PeakPanel() {
  const [collapsed, setCollapsed] = useState(false)
  const peak = useSpectrumStore((s) => s.preprocessConfig.peak)
  const setPeakConfig = useSpectrumStore((s) => s.setPeakConfig)

  return (
    <div className={cn('card overflow-hidden', !peak.enabled && 'opacity-75')}>
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700/50">
        <div className="flex items-center gap-3">
          <div className={cn(
            'w-8 h-8 rounded-lg flex items-center justify-center',
            peak.enabled ? 'bg-brand-500/20 text-brand-400' : 'bg-slate-700/50 text-slate-400'
          )}>
            <TrendingUp className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-200">峰检测</h3>
            <p className="text-xs text-slate-500">Peak Detection</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setPeakConfig({ enabled: !peak.enabled })}
            className={cn(
              'relative w-10 h-5 rounded-full transition-colors duration-200',
              peak.enabled ? 'bg-brand-500' : 'bg-slate-700'
            )}
          >
            <span
              className={cn(
                'absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform duration-200',
                peak.enabled ? 'translate-x-5' : 'translate-x-0.5'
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
        <div className="p-4 space-y-4">
          <SliderWithInput
            label="阈值"
            value={peak.params.threshold}
            min={0}
            max={1}
            step={0.01}
            onChange={(v) =>
              setPeakConfig({ params: { ...peak.params, threshold: v } })
            }
          />
          <SliderWithInput
            label="最小峰间距"
            value={peak.params.minDistance}
            min={1}
            max={50}
            step={1}
            onChange={(v) =>
              setPeakConfig({ params: { ...peak.params, minDistance: Math.round(v) } })
            }
          />
          <SliderWithInput
            label="最小峰高"
            value={peak.params.minHeight}
            min={0}
            max={1}
            step={0.01}
            onChange={(v) =>
              setPeakConfig({ params: { ...peak.params, minHeight: v } })
            }
          />
        </div>
      )}
    </div>
  )
}
