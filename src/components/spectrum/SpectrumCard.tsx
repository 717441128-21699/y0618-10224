import React, { useRef, useEffect, useMemo } from 'react'
import { Activity, FlaskConical, Info } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { SpectrumData, SpectrumPoint } from '@/types/spectrum'

export interface SpectrumCardData {
  id: string
  name: string
  type?: 'IR' | 'RAMAN' | 'MS' | 'NMR' | 'UV-VIS' | string
  casNumber?: string
  formula?: string
  molecularWeight?: number
  description?: string
  source?: string
  points?: SpectrumPoint[]
  x?: number[]
  y?: number[]
  spectrumData?: SpectrumData
}

export interface SpectrumCardProps {
  spectrum: SpectrumCardData
  onClick?: (spectrum: SpectrumCardData) => void
  selected?: boolean
  matchScore?: number
  className?: string
  thumbnailHeight?: number
}

const TYPE_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  IR: {
    bg: 'bg-brand-500/15',
    text: 'text-brand-300',
    border: 'border-brand-500/30',
  },
  RAMAN: {
    bg: 'bg-violet-500/15',
    text: 'text-violet-300',
    border: 'border-violet-500/30',
  },
  MS: {
    bg: 'bg-emerald-500/15',
    text: 'text-emerald-300',
    border: 'border-emerald-500/30',
  },
  NMR: {
    bg: 'bg-amber-500/15',
    text: 'text-amber-300',
    border: 'border-amber-500/30',
  },
  'UV-VIS': {
    bg: 'bg-pink-500/15',
    text: 'text-pink-300',
    border: 'border-pink-500/30',
  },
}

function getTypeStyle(type: string) {
  return (
    TYPE_COLORS[type] || {
      bg: 'bg-slate-500/15',
      text: 'text-slate-300',
      border: 'border-slate-500/30',
    }
  )
}

function getTypeLabel(type: string): string {
  const labels: Record<string, string> = {
    IR: '红外光谱',
    RAMAN: '拉曼光谱',
    MS: '质谱',
    NMR: '核磁共振',
    'UV-VIS': '紫外-可见',
  }
  return labels[type] || type
}

export default function SpectrumCard({
  spectrum,
  onClick,
  selected = false,
  matchScore,
  className,
  thumbnailHeight = 100,
}: SpectrumCardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const points = useMemo(() => {
    if (spectrum.points && spectrum.points.length > 0) {
      return spectrum.points
    }
    if (spectrum.x && spectrum.y && spectrum.x.length === spectrum.y.length) {
      return spectrum.x.map((x, i) => ({ x, y: spectrum.y![i] }))
    }
    if (spectrum.spectrumData?.points) {
      return spectrum.spectrumData.points
    }
    return []
  }, [spectrum])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || points.length === 0) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = window.devicePixelRatio || 1
    const rect = canvas.getBoundingClientRect()
    const width = rect.width
    const height = thumbnailHeight

    canvas.width = width * dpr
    canvas.height = height * dpr
    ctx.scale(dpr, dpr)

    const gradient = ctx.createLinearGradient(0, 0, 0, height)
    gradient.addColorStop(0, '#1E293B')
    gradient.addColorStop(1, '#0F172A')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, width, height)

    const padding = 8
    const plotWidth = width - padding * 2
    const plotHeight = height - padding * 2

    ctx.strokeStyle = 'rgba(71, 85, 105, 0.3)'
    ctx.lineWidth = 0.5

    for (let i = 1; i < 4; i++) {
      const y = padding + (plotHeight / 4) * i
      ctx.beginPath()
      ctx.moveTo(padding, y)
      ctx.lineTo(width - padding, y)
      ctx.stroke()
    }

    const xs = points.map((p) => p.x)
    const ys = points.map((p) => p.y)
    const xMin = Math.min(...xs)
    const xMax = Math.max(...xs)
    const yMin = Math.min(...ys)
    const yMax = Math.max(...ys)
    const xRange = xMax - xMin || 1
    const yRange = yMax - yMin || 1

    const typeColor = getTypeStyle(spectrum.type || 'IR')
    const strokeColor = typeColor.text.includes('brand')
      ? '#0EA5E9'
      : typeColor.text.includes('violet')
      ? '#8B5CF6'
      : typeColor.text.includes('emerald')
      ? '#10B981'
      : typeColor.text.includes('amber')
      ? '#F59E0B'
      : typeColor.text.includes('pink')
      ? '#EC4899'
      : '#0EA5E9'

    ctx.strokeStyle = strokeColor
    ctx.lineWidth = 1.5
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.beginPath()

    points.forEach((point, index) => {
      const canvasX = padding + ((point.x - xMin) / xRange) * plotWidth
      const canvasY = padding + (1 - (point.y - yMin) / yRange) * plotHeight

      if (index === 0) {
        ctx.moveTo(canvasX, canvasY)
      } else {
        ctx.lineTo(canvasX, canvasY)
      }
    })
    ctx.stroke()

    ctx.fillStyle = strokeColor + '15'
    ctx.lineTo(width - padding, height - padding)
    ctx.lineTo(padding, height - padding)
    ctx.closePath()
    ctx.fill()
  }, [points, thumbnailHeight, spectrum.type])

  const typeStyle = getTypeStyle(spectrum.type || 'IR')

  return (
    <div
      onClick={() => onClick?.(spectrum)}
      className={cn(
        'group relative card overflow-hidden cursor-pointer transition-all duration-300',
        selected
          ? 'ring-2 ring-brand-500 shadow-glow-sm border-brand-500/50'
          : 'hover:border-slate-600 hover:shadow-lg',
        className
      )}
    >
      <div className="relative overflow-hidden bg-slate-900/50">
        <canvas
          ref={canvasRef}
          className="w-full block"
          style={{ height: thumbnailHeight }}
        />

        {matchScore !== undefined && (
          <div className="absolute top-2 right-2">
            <div
              className={cn(
                'px-2 py-1 rounded-md text-xs font-semibold backdrop-blur-sm border',
                matchScore >= 0.9
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                  : matchScore >= 0.7
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                  : 'bg-red-500/20 text-red-300 border-red-500/30'
              )}
            >
              {(matchScore * 100).toFixed(1)}%
            </div>
          </div>
        )}

        <div className="absolute bottom-2 left-2 flex items-center gap-1 px-2 py-1 rounded-md bg-slate-900/70 backdrop-blur-sm text-slate-400 text-xs border border-slate-700/50">
          <Activity size={12} />
          <span>{points.length.toLocaleString()} 数据点</span>
        </div>
      </div>

      <div className="p-3.5 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold text-slate-100 text-sm leading-tight truncate group-hover:text-brand-300 transition-colors">
            {spectrum.name}
          </h3>
          <span
            className={cn(
              'flex-shrink-0 px-2 py-0.5 rounded-md text-xs font-medium border',
              typeStyle.bg,
              typeStyle.text,
              typeStyle.border
            )}
          >
            {spectrum.type || 'IR'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {spectrum.casNumber && (
            <div className="flex items-center gap-1 text-slate-400">
              <FlaskConical size={12} className="text-slate-500" />
              <span className="font-mono">{spectrum.casNumber}</span>
            </div>
          )}

          {spectrum.formula && (
            <div className="flex items-center gap-1 text-slate-400">
              <span className="font-mono text-slate-300">{spectrum.formula}</span>
            </div>
          )}

          {spectrum.molecularWeight && (
            <div className="text-slate-500">
              <span className="font-mono">{spectrum.molecularWeight.toFixed(2)} g/mol</span>
            </div>
          )}
        </div>

        {spectrum.description && (
          <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
            {spectrum.description}
          </p>
        )}

        <div className="flex items-center justify-between pt-1 border-t border-slate-700/30">
          <span className="text-xs text-slate-500">
            {spectrum.type && getTypeLabel(spectrum.type)}
          </span>
          {spectrum.source && (
            <div className="flex items-center gap-1 text-xs text-slate-500">
              <Info size={12} />
              <span>{spectrum.source}</span>
            </div>
          )}
        </div>
      </div>

      <div
        className={cn(
          'absolute inset-0 pointer-events-none transition-opacity duration-300',
          selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
        )}
      >
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand-400/50 to-transparent" />
      </div>
    </div>
  )
}
