import type { SpectrumData } from './db.js'

export type FileFormat = 'json' | 'csv' | 'jcamp' | 'txt'

export interface ParseResult {
  success: boolean
  data?: SpectrumData
  error?: string
  format?: FileFormat
}

function detectFormat(filename: string): FileFormat {
  const ext = filename.toLowerCase().split('.').pop() || ''
  switch (ext) {
    case 'csv':
      return 'csv'
    case 'jdx':
    case 'jcamp':
      return 'jcamp'
    case 'txt':
      return 'txt'
    case 'json':
    default:
      return 'json'
  }
}

function parseJSON(content: string): ParseResult {
  try {
    const parsed = JSON.parse(content)
    if (!parsed.x || !parsed.y) {
      return {
        success: false,
        error: 'Missing required fields: x and y arrays',
      }
    }
    if (!Array.isArray(parsed.x) || !Array.isArray(parsed.y)) {
      return {
        success: false,
        error: 'x and y must be arrays',
      }
    }
    return {
      success: true,
      data: parsed as SpectrumData,
      format: 'json',
    }
  } catch (e) {
    return {
      success: false,
      error: `Invalid JSON: ${(e as Error).message}`,
    }
  }
}

function parseCSV(content: string): ParseResult {
  try {
    const lines = content.split(/\r?\n/).filter((l) => l.trim())
    if (lines.length < 2) {
      return {
        success: false,
        error: 'CSV must contain at least header and one data row',
      }
    }
    const x: number[] = []
    const y: number[] = []
    const startIdx = lines[0].match(/^[a-zA-Z]/) ? 1 : 0
    for (let i = startIdx; i < lines.length; i++) {
      const parts = lines[i].split(/[,\t;]/).map((p) => p.trim())
      if (parts.length >= 2) {
        const xv = parseFloat(parts[0])
        const yv = parseFloat(parts[1])
        if (!isNaN(xv) && !isNaN(yv)) {
          x.push(xv)
          y.push(yv)
        }
      }
    }
    if (x.length === 0) {
      return {
        success: false,
        error: 'No valid numeric data found',
      }
    }
    return {
      success: true,
      data: { x, y },
      format: 'csv',
    }
  } catch (e) {
    return {
      success: false,
      error: `CSV parse error: ${(e as Error).message}`,
    }
  }
}

function parseTXT(content: string): ParseResult {
  return parseCSV(content)
}

function parseJCAMP(content: string): ParseResult {
  try {
    const lines = content.split(/\r?\n/)
    const x: number[] = []
    const y: number[] = []
    let xFactor = 1
    let yFactor = 1
    let firstX = 0
    let lastX = 0
    let deltaX = 0
    let nPoints = 0
    let inXYData = false
    for (const line of lines) {
      const upper = line.toUpperCase().trim()
      if (upper.startsWith('##XFACTOR=')) {
        xFactor = parseFloat(line.split('=')[1]) || 1
      } else if (upper.startsWith('##YFACTOR=')) {
        yFactor = parseFloat(line.split('=')[1]) || 1
      } else if (upper.startsWith('##FIRSTX=')) {
        firstX = parseFloat(line.split('=')[1])
      } else if (upper.startsWith('##LASTX=')) {
        lastX = parseFloat(line.split('=')[1])
      } else if (upper.startsWith('##DELTAX=')) {
        deltaX = parseFloat(line.split('=')[1])
      } else if (upper.startsWith('##NPOINTS=')) {
        nPoints = parseInt(line.split('=')[1])
      } else if (upper.startsWith('##XYDATA=(')) {
        inXYData = true
      } else if (upper.startsWith('##END') || upper.startsWith('##PAGE')) {
        inXYData = false
      } else if (inXYData && !line.startsWith('##') && line.trim()) {
        const parts = line.trim().split(/\s+/)
        if (parts.length >= 2) {
          for (let i = 1; i < parts.length; i++) {
            const yv = parseFloat(parts[i])
            if (!isNaN(yv)) y.push(yv * yFactor)
          }
        }
      }
    }
    if (x.length === 0 && nPoints > 0 && deltaX > 0) {
      for (let i = 0; i < nPoints; i++) {
        x.push(firstX + i * deltaX)
      }
    }
    if (x.length === 0 && y.length > 0 && deltaX > 0) {
      for (let i = 0; i < y.length; i++) {
        x.push(firstX + i * deltaX)
      }
    }
    if (x.length === 0 || y.length === 0) {
      return {
        success: false,
        error: 'No valid XY data found in JCAMP',
      }
    }
    const minLen = Math.min(x.length, y.length)
    return {
      success: true,
      data: {
        x: x.slice(0, minLen),
        y: y.slice(0, minLen),
      },
      format: 'jcamp',
    }
  } catch (e) {
    return {
      success: false,
      error: `JCAMP parse error: ${(e as Error).message}`,
    }
  }
}

export function parseSpectrumFile(
  content: string,
  filename?: string,
  explicitFormat?: FileFormat,
): ParseResult {
  const format = explicitFormat || (filename ? detectFormat(filename) : 'json')
  switch (format) {
    case 'json':
      return parseJSON(content)
    case 'csv':
      return parseCSV(content)
    case 'txt':
      return parseTXT(content)
    case 'jcamp':
      return parseJCAMP(content)
    default:
      return parseJSON(content)
  }
}

export function validateSpectrumData(data: SpectrumData): {
  valid: boolean
  errors: string[]
} {
  const errors: string[] = []
  if (!data.x || !Array.isArray(data.x)) {
    errors.push('x must be an array')
  }
  if (!data.y || !Array.isArray(data.y)) {
    errors.push('y must be an array')
  }
  if (errors.length === 0 && data.x.length !== data.y.length) {
    errors.push(`x and y length mismatch: ${data.x.length} vs ${data.y.length}`)
  }
  if (errors.length === 0 && data.x.length === 0) {
    errors.push('Empty spectrum data')
  }
  return {
    valid: errors.length === 0,
    errors,
  }
}

export default {
  parseSpectrumFile,
  validateSpectrumData,
  detectFormat,
}
