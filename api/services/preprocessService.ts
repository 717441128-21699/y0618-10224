import type { SpectrumData } from './db.js'

export interface PreprocessOptions {
  smoothing?: boolean
  smoothingWindowSize?: number
  baselineCorrection?: boolean
  normalize?: boolean
  trimXRange?: [number, number]
  downsample?: number
}

export interface SpectrumMetadata {
  xMin: number
  xMax: number
  yMin: number
  yMax: number
  nPoints: number
  xStep?: number
}

function movingAverage(data: number[], windowSize: number): number[] {
  const half = Math.floor(windowSize / 2)
  const result: number[] = []
  for (let i = 0; i < data.length; i++) {
    let sum = 0
    let count = 0
    for (let j = Math.max(0, i - half); j <= Math.min(data.length - 1, i + half); j++) {
      sum += data[j]
      count++
    }
    result.push(sum / count)
  }
  return result
}

function asymmetricLeastSquares(y: number[], lam = 1e6, p = 0.001, niter = 10): number[] {
  const m = y.length
  let w = new Array(m).fill(1)
  let z = [...y]
  for (let iter = 0; iter < niter; iter++) {
    const W = diag(w)
    const D = diffMatrix(m, 2)
    const Dt = transpose(D)
    const Z = add(W, multiply(Dt, multiplyScalar(D, lam)))
    z = solve(Z, multiplyVec(W, y))
    for (let i = 0; i < m; i++) {
      w[i] = y[i] > z[i] ? p : 1 - p
    }
  }
  return z
}

function diag(v: number[]): number[][] {
  const n = v.length
  const m: number[][] = new Array(n).fill(null).map(() => new Array(n).fill(0))
  for (let i = 0; i < n; i++) m[i][i] = v[i]
  return m
}

function diffMatrix(n: number, order: number): number[][] {
  if (order === 0) {
    return diag(new Array(n).fill(1))
  }
  const D1: number[][] = new Array(n - 1).fill(null).map(() => new Array(n).fill(0))
  for (let i = 0; i < n - 1; i++) {
    D1[i][i] = -1
    D1[i][i + 1] = 1
  }
  if (order === 1) return D1
  return multiply(diffMatrix(n - 1, order - 1), D1)
}

function transpose(m: number[][]): number[][] {
  const r = m.length
  const c = m[0].length
  const t: number[][] = new Array(c).fill(null).map(() => new Array(r).fill(0))
  for (let i = 0; i < r; i++) {
    for (let j = 0; j < c; j++) {
      t[j][i] = m[i][j]
    }
  }
  return t
}

function add(a: number[][], b: number[][]): number[][] {
  const r = a.length
  const c = a[0].length
  const res: number[][] = new Array(r).fill(null).map(() => new Array(c).fill(0))
  for (let i = 0; i < r; i++) {
    for (let j = 0; j < c; j++) {
      res[i][j] = a[i][j] + b[i][j]
    }
  }
  return res
}

function multiply(a: number[][], b: number[][]): number[][] {
  const r = a.length
  const c = b[0].length
  const k = b.length
  const res: number[][] = new Array(r).fill(null).map(() => new Array(c).fill(0))
  for (let i = 0; i < r; i++) {
    for (let j = 0; j < c; j++) {
      let sum = 0
      for (let p = 0; p < k; p++) {
        sum += a[i][p] * b[p][j]
      }
      res[i][j] = sum
    }
  }
  return res
}

function multiplyScalar(m: number[][], s: number): number[][] {
  return m.map((row) => row.map((v) => v * s))
}

function multiplyVec(m: number[][], v: number[]): number[] {
  return m.map((row) => row.reduce((s, val, i) => s + val * v[i], 0))
}

function solve(A: number[][], b: number[]): number[] {
  const n = A.length
  const augmented: number[][] = A.map((row, i) => [...row, b[i]])
  for (let col = 0; col < n; col++) {
    let maxRow = col
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(augmented[row][col]) > Math.abs(augmented[maxRow][col])) {
        maxRow = row
      }
    }
    [augmented[col], augmented[maxRow]] = [augmented[maxRow], augmented[col]]
    const pivot = augmented[col][col]
    if (Math.abs(pivot) < 1e-12) continue
    for (let j = col; j <= n; j++) {
      augmented[col][j] /= pivot
    }
    for (let row = 0; row < n; row++) {
      if (row !== col && Math.abs(augmented[row][col]) > 1e-12) {
        const factor = augmented[row][col]
        for (let j = col; j <= n; j++) {
          augmented[row][j] -= factor * augmented[col][j]
        }
      }
    }
  }
  return augmented.map((row) => row[n])
}

function simpleBaseline(y: number[]): number[] {
  const m = Math.min(50, y.length)
  const sorted = [...y].sort((a, b) => a - b)
  const lowMean = sorted.slice(0, m).reduce((s, v) => s + v, 0) / m
  return y.map(() => lowMean)
}

export function smooth(data: SpectrumData, windowSize = 5): SpectrumData {
  return {
    ...data,
    y: movingAverage(data.y, Math.max(3, Math.min(windowSize, 21))),
  }
}

export function removeBaseline(data: SpectrumData): SpectrumData {
  let baseline: number[]
  try {
    baseline = asymmetricLeastSquares(data.y)
  } catch {
    baseline = simpleBaseline(data.y)
  }
  return {
    ...data,
    y: data.y.map((v, i) => v - baseline[i]),
  }
}

export function normalize(data: SpectrumData): SpectrumData {
  const y = data.y
  const maxY = Math.max(...y)
  const minY = Math.min(...y)
  const range = maxY - minY
  if (range === 0) return data
  return {
    ...data,
    y: y.map((v) => (v - minY) / range),
  }
}

export function trimRange(data: SpectrumData, xMin: number, xMax: number): SpectrumData {
  const indices: number[] = []
  for (let i = 0; i < data.x.length; i++) {
    if (data.x[i] >= xMin && data.x[i] <= xMax) {
      indices.push(i)
    }
  }
  if (indices.length === 0) return data
  return {
    ...data,
    x: indices.map((i) => data.x[i]),
    y: indices.map((i) => data.y[i]),
  }
}

export function downsample(data: SpectrumData, targetPoints: number): SpectrumData {
  if (data.x.length <= targetPoints) return data
  const factor = Math.ceil(data.x.length / targetPoints)
  const nx: number[] = []
  const ny: number[] = []
  for (let i = 0; i < data.x.length; i += factor) {
    const end = Math.min(i + factor, data.x.length)
    let sumX = 0
    let sumY = 0
    for (let j = i; j < end; j++) {
      sumX += data.x[j]
      sumY += data.y[j]
    }
    const n = end - i
    nx.push(sumX / n)
    ny.push(sumY / n)
  }
  return { ...data, x: nx, y: ny }
}

export function getMetadata(data: SpectrumData): SpectrumMetadata {
  const xMin = Math.min(...data.x)
  const xMax = Math.max(...data.x)
  const yMin = Math.min(...data.y)
  const yMax = Math.max(...data.y)
  let xStep: number | undefined
  if (data.x.length >= 2) {
    let totalStep = 0
    for (let i = 1; i < data.x.length; i++) {
      totalStep += data.x[i] - data.x[i - 1]
    }
    xStep = totalStep / (data.x.length - 1)
  }
  return {
    xMin,
    xMax,
    yMin,
    yMax,
    nPoints: data.x.length,
    xStep,
  }
}

export function preprocess(
  data: SpectrumData,
  options: PreprocessOptions = {},
): SpectrumData {
  let result = { ...data, x: [...data.x], y: [...data.y] }

  if (options.trimXRange) {
    result = trimRange(result, options.trimXRange[0], options.trimXRange[1])
  }

  if (options.baselineCorrection) {
    result = removeBaseline(result)
  }

  if (options.smoothing) {
    result = smooth(result, options.smoothingWindowSize || 5)
  }

  if (options.normalize) {
    result = normalize(result)
  }

  if (options.downsample && options.downsample > 0) {
    result = downsample(result, options.downsample)
  }

  return result
}

export default {
  preprocess,
  smooth,
  removeBaseline,
  normalize,
  trimRange,
  downsample,
  getMetadata,
}
