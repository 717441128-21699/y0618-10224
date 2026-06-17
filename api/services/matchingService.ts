import type { SpectrumData, Spectrum, SpectrumType } from './db.js'

export interface MatchOptions {
  tolerance?: number
  topN?: number
  spectrumType?: SpectrumType
  minScore?: number
}

export interface MatchResult {
  spectrum: Spectrum
  score: number
  peaksMatched: number
  peaksTotal: number
}

function normalize(data: SpectrumData): SpectrumData {
  const y = [...data.y]
  const maxY = Math.max(...y, 0)
  if (maxY <= 0) return { ...data, y: y.map(() => 0) }
  return {
    ...data,
    y: y.map((v) => v / maxY),
  }
}

function findPeaks(
  data: SpectrumData,
  threshold = 0.1,
  minDistance = 5,
): Array<{ x: number; y: number; idx: number }> {
  const peaks: Array<{ x: number; y: number; idx: number }> = []
  const { x, y } = data
  for (let i = 1; i < y.length - 1; i++) {
    if (
      y[i] > y[i - 1] &&
      y[i] > y[i + 1] &&
      y[i] >= threshold
    ) {
      const lastPeak = peaks[peaks.length - 1]
      if (lastPeak && i - lastPeak.idx < minDistance) {
        if (y[i] > lastPeak.y) {
          peaks[peaks.length - 1] = { x: x[i], y: y[i], idx: i }
        }
      } else {
        peaks.push({ x: x[i], y: y[i], idx: i })
      }
    }
  }
  return peaks.sort((a, b) => b.y - a.y)
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) return 0
  let dot = 0
  let normA = 0
  let normB = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    normA += a[i] * a[i]
    normB += b[i] * b[i]
  }
  if (normA === 0 || normB === 0) return 0
  return dot / Math.sqrt(normA * normB)
}

function resampleToCommonGrid(
  a: SpectrumData,
  b: SpectrumData,
): { ya: number[]; yb: number[] } {
  const minX = Math.max(a.x[0], b.x[0])
  const maxX = Math.min(a.x[a.x.length - 1], b.x[b.x.length - 1])
  if (minX >= maxX) return { ya: [], yb: [] }
  const n = Math.min(200, a.x.length, b.x.length)
  const step = (maxX - minX) / (n - 1)
  const ya: number[] = []
  const yb: number[] = []
  for (let i = 0; i < n; i++) {
    const xVal = minX + i * step
    ya.push(interpolate(a.x, a.y, xVal))
    yb.push(interpolate(b.x, b.y, xVal))
  }
  return { ya, yb }
}

function interpolate(xArr: number[], yArr: number[], xVal: number): number {
  if (xVal <= xArr[0]) return yArr[0]
  if (xVal >= xArr[xArr.length - 1]) return yArr[yArr.length - 1]
  let lo = 0
  let hi = xArr.length - 1
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1
    if (xArr[mid] <= xVal) lo = mid
    else hi = mid
  }
  const t = (xVal - xArr[lo]) / (xArr[hi] - xArr[lo])
  return yArr[lo] + t * (yArr[hi] - yArr[lo])
}

function computePeakMatchScore(
  queryPeaks: Array<{ x: number; y: number }>,
  refPeaks: Array<{ x: number; y: number }>,
  tolerance: number,
): { score: number; matched: number; total: number } {
  if (queryPeaks.length === 0 || refPeaks.length === 0) {
    return { score: 0, matched: 0, total: queryPeaks.length }
  }
  let matched = 0
  let sumScore = 0
  const usedRef = new Set<number>()
  for (const qp of queryPeaks) {
    let bestIdx = -1
    let bestDiff = Infinity
    for (let i = 0; i < refPeaks.length; i++) {
      if (usedRef.has(i)) continue
      const diff = Math.abs(qp.x - refPeaks[i].x)
      if (diff < bestDiff && diff <= tolerance) {
        bestDiff = diff
        bestIdx = i
      }
    }
    if (bestIdx !== -1) {
      matched++
      usedRef.add(bestIdx)
      const posScore = 1 - bestDiff / tolerance
      const intensScore = Math.min(qp.y, refPeaks[bestIdx].y) / Math.max(qp.y, refPeaks[bestIdx].y)
      sumScore += 0.6 * posScore + 0.4 * intensScore
    }
  }
  const total = queryPeaks.length
  const base = total > 0 ? sumScore / total : 0
  const recall = total > 0 ? matched / total : 0
  return {
    score: 0.7 * base + 0.3 * recall,
    matched,
    total,
  }
}

export function matchSpectrum(
  queryData: SpectrumData,
  referenceSpectra: Array<{ spectrum: Spectrum; data: SpectrumData }>,
  options: MatchOptions = {},
): MatchResult[] {
  const {
    tolerance = 2,
    topN = 10,
    spectrumType,
    minScore = 0,
  } = options

  const normalizedQuery = normalize(queryData)
  const queryPeaks = findPeaks(normalizedQuery)

  const candidates = spectrumType
    ? referenceSpectra.filter((r) => r.spectrum.type === spectrumType)
    : referenceSpectra

  const results: MatchResult[] = []

  for (const { spectrum, data } of candidates) {
    const normalizedRef = normalize(data)
    const refPeaks = findPeaks(normalizedRef)

    const { ya, yb } = resampleToCommonGrid(normalizedQuery, normalizedRef)
    const cosScore = ya.length > 0 ? cosineSimilarity(ya, yb) : 0

    const { score: peakScore, matched, total } = computePeakMatchScore(
      queryPeaks,
      refPeaks,
      tolerance,
    )

    const combinedScore = 0.5 * cosScore + 0.5 * peakScore

    if (combinedScore >= minScore) {
      results.push({
        spectrum,
        score: combinedScore,
        peaksMatched: matched,
        peaksTotal: total,
      })
    }
  }

  results.sort((a, b) => b.score - a.score)
  return results.slice(0, topN)
}

export default {
  matchSpectrum,
  findPeaks,
  normalize,
  cosineSimilarity,
}
