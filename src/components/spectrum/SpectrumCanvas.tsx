import React, { useRef, useEffect, useState, useCallback, useMemo } from 'react'
import { RotateCcw, ZoomIn, Move } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { SpectrumData, SpectrumPoint, DetectedPeak } from '@/types/spectrum'
import { detectPeaks } from '@/utils/spectrum/peakDetection'

const SPECTRUM_COLORS = [
  '#0EA5E9',
  '#10B981',
  '#F59E0B',
  '#EF4444',
  '#8B5CF6',
  '#EC4899',
  '#06B6D4',
  '#84CC16',
]

export interface SpectrumLine {
  id: string
  name: string
  data: SpectrumPoint[]
  color?: string
  visible?: boolean
}

export interface SpectrumCanvasProps {
  spectrumData: SpectrumData[] | SpectrumLine[]
  showPeaks?: boolean
  xLabel?: string
  yLabel?: string
  height?: number
  className?: string
  onExport?: () => void
  peakDetectionParams?: {
    minHeight?: number
    minDistance?: number
    minProminence?: number
  }
}

interface ViewState {
  xMin: number
  xMax: number
  yMin: number
  yMax: number
}

interface HoverInfo {
  x: number
  y: number
  dataX: number
  dataY: number
  spectrumId: string
  spectrumName: string
}

const defaultViewState: ViewState = {
  xMin: 0,
  xMax: 1,
  yMin: 0,
  yMax: 1,
}

export default function SpectrumCanvas({
  spectrumData,
  showPeaks = true,
  xLabel = 'X',
  yLabel = 'Y',
  height = 400,
  className,
  peakDetectionParams,
}: SpectrumCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [viewState, setViewState] = useState<ViewState>(defaultViewState)
  const [initialViewState, setInitialViewState] = useState<ViewState>(defaultViewState)
  const [isDragging, setIsDragging] = useState(false)
  const [isZoomMode, setIsZoomMode] = useState(false)
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null)
  const [hoverInfo, setHoverInfo] = useState<HoverInfo | null>(null)
  const [canvasSize, setCanvasSize] = useState({ width: 800, height: 400 })
  const [lines, setLines] = useState<SpectrumLine[]>([])

  const padding = useMemo(
    () => ({
      top: 30,
      right: 30,
      bottom: 60,
      left: 70,
    }),
    []
  )

  const normalizeLines = useCallback(
    (data: SpectrumData[] | SpectrumLine[]): SpectrumLine[] => {
      return data.map((item, index) => {
        if ('data' in item) {
          return {
            id: item.id,
            name: item.name,
            data: item.data,
            color: item.color || SPECTRUM_COLORS[index % SPECTRUM_COLORS.length],
            visible: item.visible !== false,
          }
        }
        return {
          id: item.id,
          name: item.name,
          data: item.points,
          color: SPECTRUM_COLORS[index % SPECTRUM_COLORS.length],
          visible: true,
        }
      })
    },
    []
  )

  useEffect(() => {
    const normalized = normalizeLines(spectrumData)
    setLines(normalized)

    if (normalized.length > 0) {
      let globalXMin = Infinity
      let globalXMax = -Infinity
      let globalYMin = Infinity
      let globalYMax = -Infinity

      normalized.forEach((line) => {
        if (line.data.length > 0) {
          const xs = line.data.map((p) => p.x)
          const ys = line.data.map((p) => p.y)
          globalXMin = Math.min(globalXMin, ...xs)
          globalXMax = Math.max(globalXMax, ...xs)
          globalYMin = Math.min(globalYMin, ...ys)
          globalYMax = Math.max(globalYMax, ...ys)
        }
      })

      const xPadding = (globalXMax - globalXMin) * 0.05
      const yPadding = (globalYMax - globalYMin) * 0.1

      const newView: ViewState = {
        xMin: globalXMin - xPadding,
        xMax: globalXMax + xPadding,
        yMin: Math.max(0, globalYMin - yPadding),
        yMax: globalYMax + yPadding,
      }

      setViewState(newView)
      setInitialViewState(newView)
    }
  }, [spectrumData, normalizeLines])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const updateSize = () => {
      const rect = container.getBoundingClientRect()
      setCanvasSize({
        width: Math.floor(rect.width),
        height: height,
      })
    }

    updateSize()
    const resizeObserver = new ResizeObserver(updateSize)
    resizeObserver.observe(container)

    return () => resizeObserver.disconnect()
  }, [height])

  const dataToCanvas = useCallback(
    (dataX: number, dataY: number): { x: number; y: number } => {
      const { width, height } = canvasSize
      const plotWidth = width - padding.left - padding.right
      const plotHeight = height - padding.top - padding.bottom

      const x =
        padding.left + ((dataX - viewState.xMin) / (viewState.xMax - viewState.xMin)) * plotWidth
      const y =
        padding.top + (1 - (dataY - viewState.yMin) / (viewState.yMax - viewState.yMin)) * plotHeight

      return { x, y }
    },
    [canvasSize, padding, viewState]
  )

  const canvasToData = useCallback(
    (canvasX: number, canvasY: number): { x: number; y: number } => {
      const { width, height } = canvasSize
      const plotWidth = width - padding.left - padding.right
      const plotHeight = height - padding.top - padding.bottom

      const dataX =
        viewState.xMin + ((canvasX - padding.left) / plotWidth) * (viewState.xMax - viewState.xMin)
      const dataY =
        viewState.yMin +
        (1 - (canvasY - padding.top) / plotHeight) * (viewState.yMax - viewState.yMin)

      return { x: dataX, y: dataY }
    },
    [canvasSize, padding, viewState]
  )

  const draw = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = window.devicePixelRatio || 1
    const { width, height } = canvasSize

    canvas.width = width * dpr
    canvas.height = height * dpr
    ctx.scale(dpr, dpr)

    ctx.clearRect(0, 0, width, height)

    const gradient = ctx.createLinearGradient(0, 0, 0, height)
    gradient.addColorStop(0, '#0F172A')
    gradient.addColorStop(1, '#0A0F1C')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, width, height)

    const plotWidth = width - padding.left - padding.right
    const plotHeight = height - padding.top - padding.bottom

    ctx.strokeStyle = 'rgba(51, 65, 85, 0.5)'
    ctx.lineWidth = 1

    const xRange = viewState.xMax - viewState.xMin
    const yRange = viewState.yMax - viewState.yMin
    const xStep = Math.pow(10, Math.floor(Math.log10(xRange / 5)))
    const yStep = Math.pow(10, Math.floor(Math.log10(yRange / 5)))

    const xStart = Math.ceil(viewState.xMin / xStep) * xStep
    for (let x = xStart; x <= viewState.xMax; x += xStep) {
      const { x: canvasX } = dataToCanvas(x, viewState.yMin)
      ctx.beginPath()
      ctx.moveTo(canvasX, padding.top)
      ctx.lineTo(canvasX, height - padding.bottom)
      ctx.stroke()
    }

    const yStart = Math.ceil(viewState.yMin / yStep) * yStep
    for (let y = yStart; y <= viewState.yMax; y += yStep) {
      const { y: canvasY } = dataToCanvas(viewState.xMin, y)
      ctx.beginPath()
      ctx.moveTo(padding.left, canvasY)
      ctx.lineTo(width - padding.right, canvasY)
      ctx.stroke()
    }

    ctx.strokeStyle = '#475569'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(padding.left, height - padding.bottom)
    ctx.lineTo(width - padding.right, height - padding.bottom)
    ctx.stroke()

    ctx.beginPath()
    ctx.moveTo(padding.left, padding.top)
    ctx.lineTo(padding.left, height - padding.bottom)
    ctx.stroke()

    ctx.fillStyle = '#94A3B8'
    ctx.font = '11px Inter, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'

    for (let x = xStart; x <= viewState.xMax; x += xStep) {
      const { x: canvasX } = dataToCanvas(x, viewState.yMin)
      ctx.fillText(formatTick(x, xStep), canvasX, height - padding.bottom + 8)
    }

    ctx.textAlign = 'right'
    ctx.textBaseline = 'middle'

    for (let y = yStart; y <= viewState.yMax; y += yStep) {
      const { y: canvasY } = dataToCanvas(viewState.xMin, y)
      ctx.fillText(formatTick(y, yStep), padding.left - 8, canvasY)
    }

    ctx.fillStyle = '#E2E8F0'
    ctx.font = 'bold 12px Inter, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'bottom'
    ctx.fillText(xLabel, padding.left + plotWidth / 2, height - 8)

    ctx.save()
    ctx.translate(16, padding.top + plotHeight / 2)
    ctx.rotate(-Math.PI / 2)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(yLabel, 0, 0)
    ctx.restore()

    lines.forEach((line) => {
      if (!line.visible || line.data.length === 0) return

      ctx.strokeStyle = line.color || '#0EA5E9'
      ctx.lineWidth = 1.5
      ctx.lineJoin = 'round'
      ctx.lineCap = 'round'

      ctx.beginPath()
      let started = false
      let prevCanvasX = -Infinity

      line.data.forEach((point) => {
        if (
          point.x < viewState.xMin ||
          point.x > viewState.xMax ||
          point.y < viewState.yMin - yRange * 0.1 ||
          point.y > viewState.yMax + yRange * 0.1
        ) {
          started = false
          return
        }

        const { x: canvasX, y: canvasY } = dataToCanvas(point.x, point.y)

        if (canvasX - prevCanvasX < 0.5 && started) {
          return
        }
        prevCanvasX = canvasX

        if (!started) {
          ctx.moveTo(canvasX, canvasY)
          started = true
        } else {
          ctx.lineTo(canvasX, canvasY)
        }
      })
      ctx.stroke()

      if (showPeaks) {
        const peaks = detectPeaks(line.data, peakDetectionParams)
        peaks.forEach((peak) => {
          if (
            peak.x < viewState.xMin ||
            peak.x > viewState.xMax ||
            peak.y < viewState.yMin ||
            peak.y > viewState.yMax
          ) {
            return
          }

          const { x: peakCanvasX, y: peakCanvasY } = dataToCanvas(peak.x, peak.y)

          ctx.beginPath()
          ctx.arc(peakCanvasX, peakCanvasY, 4, 0, Math.PI * 2)
          ctx.fillStyle = line.color || '#0EA5E9'
          ctx.fill()
          ctx.strokeStyle = '#FFFFFF'
          ctx.lineWidth = 1.5
          ctx.stroke()

          ctx.fillStyle = '#FFFFFF'
          ctx.font = '10px JetBrains Mono, monospace'
          ctx.textAlign = 'center'
          ctx.textBaseline = 'bottom'
          ctx.fillText(formatTick(peak.x, xStep), peakCanvasX, peakCanvasY - 8)
        })
      }
    })

    if (hoverInfo) {
      const { x: canvasX, y: canvasY } = dataToCanvas(hoverInfo.dataX, hoverInfo.dataY)

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)'
      ctx.lineWidth = 1
      ctx.setLineDash([4, 4])

      ctx.beginPath()
      ctx.moveTo(canvasX, padding.top)
      ctx.lineTo(canvasX, height - padding.bottom)
      ctx.stroke()

      ctx.beginPath()
      ctx.moveTo(padding.left, canvasY)
      ctx.lineTo(width - padding.right, canvasY)
      ctx.stroke()

      ctx.setLineDash([])

      ctx.beginPath()
      ctx.arc(canvasX, canvasY, 6, 0, Math.PI * 2)
      ctx.fillStyle = hoverInfo.spectrumId
        ? lines.find((l) => l.id === hoverInfo.spectrumId)?.color || '#FFFFFF'
        : '#FFFFFF'
      ctx.fill()
      ctx.strokeStyle = '#FFFFFF'
      ctx.lineWidth = 2
      ctx.stroke()
    }
  }, [
    canvasSize,
    padding,
    viewState,
    lines,
    showPeaks,
    peakDetectionParams,
    xLabel,
    yLabel,
    dataToCanvas,
    hoverInfo,
  ])

  useEffect(() => {
    draw()
  }, [draw])

  const findNearestPoint = useCallback(
    (canvasX: number, canvasY: number): HoverInfo | null => {
      const { x: dataX, y: dataY } = canvasToData(canvasX, canvasY)
      let nearest: HoverInfo | null = null
      let minDist = Infinity

      lines.forEach((line) => {
        if (!line.visible || line.data.length === 0) return

        let low = 0
        let high = line.data.length - 1
        while (low <= high) {
          const mid = Math.floor((low + high) / 2)
          if (line.data[mid].x < dataX) {
            low = mid + 1
          } else {
            high = mid - 1
          }
        }

        const candidates = [high, low].filter((i) => i >= 0 && i < line.data.length)
        candidates.forEach((idx) => {
          const pt = line.data[idx]
          const { x: px, y: py } = dataToCanvas(pt.x, pt.y)
          const dist = Math.hypot(px - canvasX, py - canvasY)
          if (dist < minDist && dist < 30) {
            minDist = dist
            nearest = {
              x: canvasX,
              y: canvasY,
              dataX: pt.x,
              dataY: pt.y,
              spectrumId: line.id,
              spectrumName: line.name,
            }
          }
        })
      })

      return nearest
    },
    [lines, canvasToData, dataToCanvas]
  )

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current
      if (!canvas) return

      const rect = canvas.getBoundingClientRect()
      const canvasX = e.clientX - rect.left
      const canvasY = e.clientY - rect.top

      if (isDragging && dragStart && !isZoomMode) {
        const dx = canvasX - dragStart.x
        const dy = canvasY - dragStart.y
        const plotWidth = canvasSize.width - padding.left - padding.right
        const plotHeight = canvasSize.height - padding.top - padding.bottom

        const dataDx = (dx / plotWidth) * (viewState.xMax - viewState.xMin)
        const dataDy = (dy / plotHeight) * (viewState.yMax - viewState.yMin)

        setViewState((prev) => ({
          xMin: prev.xMin - dataDx,
          xMax: prev.xMax - dataDx,
          yMin: prev.yMin + dataDy,
          yMax: prev.yMax + dataDy,
        }))

        setDragStart({ x: canvasX, y: canvasY })
      } else {
        const info = findNearestPoint(canvasX, canvasY)
        setHoverInfo(info)
      }
    },
    [isDragging, dragStart, isZoomMode, canvasSize, padding, viewState, findNearestPoint]
  )

  const handleMouseDown = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current
      if (!canvas) return

      const rect = canvas.getBoundingClientRect()
      const canvasX = e.clientX - rect.left
      const canvasY = e.clientY - rect.top

      setIsDragging(true)
      setDragStart({ x: canvasX, y: canvasY })
    },
    []
  )

  const handleMouseUp = useCallback(() => {
    setIsDragging(false)
    setDragStart(null)
  }, [])

  const handleMouseLeave = useCallback(() => {
    setIsDragging(false)
    setDragStart(null)
    setHoverInfo(null)
  }, [])

  const handleWheel = useCallback(
    (e: React.WheelEvent<HTMLCanvasElement>) => {
      e.preventDefault()

      const canvas = canvasRef.current
      if (!canvas) return

      const rect = canvas.getBoundingClientRect()
      const canvasX = e.clientX - rect.left
      const canvasY = e.clientY - rect.top

      const { x: dataX, y: dataY } = canvasToData(canvasX, canvasY)

      const zoomFactor = e.deltaY > 0 ? 1.15 : 0.87

      setViewState((prev) => {
        const newXRange = (prev.xMax - prev.xMin) * zoomFactor
        const newYRange = (prev.yMax - prev.yMin) * zoomFactor

        const xRatio = (dataX - prev.xMin) / (prev.xMax - prev.xMin)
        const yRatio = (dataY - prev.yMin) / (prev.yMax - prev.yMin)

        return {
          xMin: dataX - newXRange * xRatio,
          xMax: dataX + newXRange * (1 - xRatio),
          yMin: dataY - newYRange * yRatio,
          yMax: dataY + newYRange * (1 - yRatio),
        }
      })
    },
    [canvasToData]
  )

  const handleResetView = useCallback(() => {
    setViewState(initialViewState)
  }, [initialViewState])

  const handleZoomIn = useCallback(() => {
    setViewState((prev) => {
      const xRange = prev.xMax - prev.xMin
      const yRange = prev.yMax - prev.yMin
      const xCenter = (prev.xMin + prev.xMax) / 2
      const yCenter = (prev.yMin + prev.yMax) / 2
      return {
        xMin: xCenter - xRange * 0.375,
        xMax: xCenter + xRange * 0.375,
        yMin: yCenter - yRange * 0.375,
        yMax: yCenter + yRange * 0.375,
      }
    })
  }, [])

  const toggleZoomMode = useCallback(() => {
    setIsZoomMode((prev) => !prev)
  }, [])

  const formatValue = (val: number): string => {
    if (Math.abs(val) >= 1000 || (Math.abs(val) < 0.01 && val !== 0)) {
      return val.toExponential(2)
    }
    return val.toFixed(2)
  }

  return (
    <div
      ref={containerRef}
      className={cn('relative w-full card overflow-hidden', className)}
      style={{ height }}
    >
      <canvas
        ref={canvasRef}
        style={{ width: canvasSize.width, height: canvasSize.height }}
        className={cn(
          'block',
          !isZoomMode && isDragging ? 'cursor-grabbing' : isZoomMode ? 'cursor-zoom-in' : 'cursor-crosshair'
        )}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseLeave}
        onWheel={handleWheel}
      />

      <div className="absolute top-3 right-3 flex gap-1.5">
        <button
          onClick={handleZoomIn}
          className="p-1.5 rounded-lg bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white transition-all border border-slate-700/50 backdrop-blur-sm"
          title="放大"
        >
          <ZoomIn size={16} />
        </button>
        <button
          onClick={toggleZoomMode}
          className={cn(
            'p-1.5 rounded-lg transition-all border backdrop-blur-sm',
            isZoomMode
              ? 'bg-brand-500/20 text-brand-300 border-brand-500/30'
              : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white border-slate-700/50'
          )}
          title="缩放模式"
        >
          <ZoomIn size={16} />
        </button>
        <button
          onClick={handleResetView}
          className="p-1.5 rounded-lg bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white transition-all border border-slate-700/50 backdrop-blur-sm"
          title="重置视图"
        >
          <RotateCcw size={16} />
        </button>
      </div>

      {!isZoomMode && (
        <div className="absolute bottom-16 right-3 flex items-center gap-1 px-2 py-1 rounded bg-slate-800/60 text-slate-400 text-xs backdrop-blur-sm border border-slate-700/30">
          <Move size={12} />
          <span>拖拽平移</span>
        </div>
      )}

      {hoverInfo && (
        <div
          className="absolute z-10 px-3 py-2 rounded-lg bg-slate-900/95 border border-slate-700 shadow-lg backdrop-blur-sm pointer-events-none"
          style={{
            left: Math.min(hoverInfo.x + 15, canvasSize.width - 200),
            top: Math.min(hoverInfo.y + 15, canvasSize.height - 100),
          }}
        >
          <div className="text-xs text-slate-400 mb-1 font-medium">{hoverInfo.spectrumName}</div>
          <div className="flex flex-col gap-0.5 font-mono text-xs">
            <div className="flex gap-3">
              <span className="text-slate-400">{xLabel}:</span>
              <span className="text-brand-300">{formatValue(hoverInfo.dataX)}</span>
            </div>
            <div className="flex gap-3">
              <span className="text-slate-400">{yLabel}:</span>
              <span className="text-emerald-300">{formatValue(hoverInfo.dataY)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function formatTick(value: number, step: number): string {
  if (step >= 1) {
    return Math.round(value).toString()
  }
  const decimals = Math.ceil(-Math.log10(step)) + 1
  return value.toFixed(Math.min(decimals, 4))
}

export type { DetectedPeak }
