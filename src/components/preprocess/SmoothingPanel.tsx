import { useState } from 'react'
import { ChevronDown, ChevronUp, SlidersHorizontal } from 'lucide-react'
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

function ensureOdd(value: number): number {
  const rounded = Math.round(value)
  return rounded % 2 === 0 ? rounded + 1 : rounded
}

export default function SmoothingPanel() {
  const [collapsed, setCollapsed] = useState(false)
  const smoothing = useSpectrumStore((s) => s.preprocessConfig.smoothing)
  const setSmoothingConfig = useSpectrumStore((s) => s.setSmoothingConfig)

  return (
    <div className={cn('card overflow-hidden', !smoothing.enabled && 'opacity-75')}>
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700/50">
        <div className="flex items-center gap-3">
          <div className={cn(
            'w-8 h-8 rounded-lg flex items-center justify-center',
            smoothing.enabled ? 'bg-brand-500/20 text-brand-400' : 'bg-slate-700/50 text-slate-400'
          )}>
            <SlidersHorizontal className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-200">平滑滤波</h3>
            <p className="text-xs text-slate-500">Smoothing Filter</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setSmoothingConfig({ enabled: !smoothing.enabled })}
            className={cn(
              'relative w-10 h-5 rounded-full transition-colors duration-200',
              smoothing.enabled ? 'bg-brand-500' : 'bg-slate-700'
            )}
          >
            <span
              className={cn(
                'absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform duration-200',
                smoothing.enabled ? 'translate-x-5' : 'translate-x-0.5'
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
            <label className="label">平滑方法</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setSmoothingConfig({ method: 'SAVITZKY_GOLAY' })}
                className={cn(
                  'px-3 py-2 rounded-lg text-sm font-medium transition-all',
                  smoothing.method === 'SAVITZKY_GOLAY'
                    ? 'bg-brand-500/20 text-brand-400 border border-brand-500/30'
                    : 'bg-slate-800 text-slate-400 border border-slate-700 hover:bg-slate-700/50'
                )}
              >
                Savitzky-Golay
              </button>
              <button
                onClick={() => setSmoothingConfig({ method: 'MOVING_AVERAGE' })}
                className={cn(
                  'px-3 py-2 rounded-lg text-sm font-medium transition-all',
                  smoothing.method === 'MOVING_AVERAGE'
                    ? 'bg-brand-500/20 text-brand-400 border border-brand-500/30'
                    : 'bg-slate-800 text-slate-400 border border-slate-700 hover:bg-slate-700/50'
                )}
              >
                移动平均
              </button>
            </div>
          </div>

          {smoothing.method === 'SAVITZKY_GOLAY' ? (
            <div className="space-y-4">
              <SliderWithInput
                label="窗口大小"
                value={smoothing.sgParams.windowSize}
                min={5}
                max={51}
                step={2}
                onChange={(v) =>
                  setSmoothingConfig({
                    sgParams: { ...smoothing.sgParams, windowSize: ensureOdd(v) },
                  })
                }
              />
              <SliderWithInput
                label="多项式阶数"
                value={smoothing.sgParams.order}
                min={1}
                max={5}
                step={1}
                onChange={(v) =>
                  setSmoothingConfig({
                    sgParams: { ...smoothing.sgParams, order: Math.min(Math.round(v), Math.floor((smoothing.sgParams.windowSize - 1) / 2)) },
                  })
                }
              />
              <SliderWithInput
                label="导数阶数"
                value={smoothing.sgParams.derivativeOrder}
                min={0}
                max={3}
                step={1}
                onChange={(v) =>
                  setSmoothingConfig({
                    sgParams: { ...smoothing.sgParams, derivativeOrder: Math.round(v) },
                  })
                }
              />
            </div>
          ) : (
            <div className="space-y-4">
              <SliderWithInput
                label="窗口大小"
                value={smoothing.maParams.windowSize}
                min={3}
                max={51}
                step={2}
                onChange={(v) =>
                  setSmoothingConfig({
                    maParams: { ...smoothing.maParams, windowSize: ensureOdd(v) },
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
