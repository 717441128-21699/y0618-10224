import { useState } from 'react'
import { ChevronDown, ChevronUp, Waves } from 'lucide-react'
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

export default function BaselinePanel() {
  const [collapsed, setCollapsed] = useState(false)
  const baseline = useSpectrumStore((s) => s.preprocessConfig.baseline)
  const setBaselineConfig = useSpectrumStore((s) => s.setBaselineConfig)

  return (
    <div className={cn('card overflow-hidden', !baseline.enabled && 'opacity-75')}>
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700/50">
        <div className="flex items-center gap-3">
          <div className={cn(
            'w-8 h-8 rounded-lg flex items-center justify-center',
            baseline.enabled ? 'bg-brand-500/20 text-brand-400' : 'bg-slate-700/50 text-slate-400'
          )}>
            <Waves className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-200">基线校正</h3>
            <p className="text-xs text-slate-500">Baseline Correction</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setBaselineConfig({ enabled: !baseline.enabled })}
            className={cn(
              'relative w-10 h-5 rounded-full transition-colors duration-200',
              baseline.enabled ? 'bg-brand-500' : 'bg-slate-700'
            )}
          >
            <span
              className={cn(
                'absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform duration-200',
                baseline.enabled ? 'translate-x-5' : 'translate-x-0.5'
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
          <div>
            <label className="label">校正方法</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setBaselineConfig({ method: 'ALS' })}
                className={cn(
                  'px-3 py-2 rounded-lg text-sm font-medium transition-all',
                  baseline.method === 'ALS'
                    ? 'bg-brand-500/20 text-brand-400 border border-brand-500/30'
                    : 'bg-slate-800 text-slate-400 border border-slate-700 hover:bg-slate-700/50'
                )}
              >
                ALS
              </button>
              <button
                onClick={() => setBaselineConfig({ method: 'POLYNOMIAL' })}
                className={cn(
                  'px-3 py-2 rounded-lg text-sm font-medium transition-all',
                  baseline.method === 'POLYNOMIAL'
                    ? 'bg-brand-500/20 text-brand-400 border border-brand-500/30'
                    : 'bg-slate-800 text-slate-400 border border-slate-700 hover:bg-slate-700/50'
                )}
              >
                多项式
              </button>
            </div>
          </div>

          {baseline.method === 'ALS' ? (
            <div className="space-y-4">
              <SliderWithInput
                label="Lambda (λ)"
                value={baseline.alsParams.lambda}
                min={1}
                max={1e6}
                step={100}
                onChange={(v) =>
                  setBaselineConfig({ alsParams: { ...baseline.alsParams, lambda: v } })
                }
              />
              <SliderWithInput
                label="P 值"
                value={baseline.alsParams.p}
                min={0.001}
                max={0.1}
                step={0.001}
                onChange={(v) =>
                  setBaselineConfig({ alsParams: { ...baseline.alsParams, p: v } })
                }
              />
              <SliderWithInput
                label="迭代次数"
                value={baseline.alsParams.maxIterations}
                min={1}
                max={200}
                step={1}
                onChange={(v) =>
                  setBaselineConfig({
                    alsParams: { ...baseline.alsParams, maxIterations: Math.round(v) },
                  })
                }
              />
            </div>
          ) : (
            <div className="space-y-4">
              <SliderWithInput
                label="多项式阶数"
                value={baseline.polynomialParams.order}
                min={2}
                max={10}
                step={1}
                onChange={(v) =>
                  setBaselineConfig({
                    polynomialParams: { ...baseline.polynomialParams, order: Math.round(v) },
                  })
                }
              />
              <SliderWithInput
                label="分位数"
                value={baseline.polynomialParams.quantile}
                min={0.01}
                max={0.5}
                step={0.01}
                onChange={(v) =>
                  setBaselineConfig({
                    polynomialParams: { ...baseline.polynomialParams, quantile: v },
                  })
                }
              />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
