import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

export type SpectrumType = 'IR' | 'RAMAN' | 'MS'

export interface Spectrum {
  id: string
  name: string
  type: SpectrumType
  formula: string
  molecularWeight: number
  casNumber: string
  description: string
  dataFile: string
  source: string
  createdAt: string
  updatedAt: string
}

export interface SpectrumData {
  x: number[]
  y: number[]
  xLabel?: string
  yLabel?: string
}

export interface Database {
  spectra: Spectrum[]
}

const DB_PATH = path.resolve(__dirname, '../db/data.json')
const SPECTRA_DIR = path.resolve(__dirname, '../db/spectra')

class DatabaseService {
  private data: Database | null = null

  private load(): Database {
    if (this.data) return this.data
    const raw = fs.readFileSync(DB_PATH, 'utf-8')
    this.data = JSON.parse(raw) as Database
    return this.data
  }

  private save(): void {
    if (!this.data) return
    fs.writeFileSync(DB_PATH, JSON.stringify(this.data, null, 2), 'utf-8')
  }

  public getSpectra(): Spectrum[] {
    return this.load().spectra
  }

  public getSpectrumById(id: string): Spectrum | null {
    return this.load().spectra.find((s) => s.id === id) || null
  }

  public getSpectrumData(dataFile: string): SpectrumData | null {
    const fullPath = path.resolve(SPECTRA_DIR, '..', dataFile)
    if (!fs.existsSync(fullPath)) return null
    const raw = fs.readFileSync(fullPath, 'utf-8')
    return JSON.parse(raw) as SpectrumData
  }

  public searchSpectra(query: {
    name?: string
    type?: SpectrumType
    formula?: string
    casNumber?: string
  }): Spectrum[] {
    let results = this.load().spectra
    if (query.name) {
      const nameLower = query.name.toLowerCase()
      results = results.filter((s) =>
        s.name.toLowerCase().includes(nameLower),
      )
    }
    if (query.type) {
      results = results.filter((s) => s.type === query.type)
    }
    if (query.formula) {
      results = results.filter((s) =>
        s.formula.toLowerCase().includes(query.formula!.toLowerCase()),
      )
    }
    if (query.casNumber) {
      results = results.filter((s) => s.casNumber.includes(query.casNumber!))
    }
    return results
  }

  public addSpectrum(spectrum: Omit<Spectrum, 'createdAt' | 'updatedAt' | 'id'>): Spectrum {
    const db = this.load()
    const maxNum = db.spectra.reduce((max, s) => {
      const m = /^sp-(\d+)$/.exec(s.id)
      return m ? Math.max(max, parseInt(m[1], 10)) : max
    }, 0)
    const id = `sp-${String(maxNum + 1).padStart(3, '0')}`
    const now = new Date().toISOString()
    const newSpectrum: Spectrum = {
      ...spectrum,
      id,
      createdAt: now,
      updatedAt: now,
    }
    db.spectra.push(newSpectrum)
    this.save()
    return newSpectrum
  }

  public updateSpectrum(
    id: string,
    updates: Partial<Omit<Spectrum, 'id' | 'createdAt'>>,
  ): Spectrum | null {
    const db = this.load()
    const idx = db.spectra.findIndex((s) => s.id === id)
    if (idx === -1) return null
    db.spectra[idx] = {
      ...db.spectra[idx],
      ...updates,
      updatedAt: new Date().toISOString(),
    }
    this.save()
    return db.spectra[idx]
  }

  public deleteSpectrum(id: string): boolean {
    const db = this.load()
    const idx = db.spectra.findIndex((s) => s.id === id)
    if (idx === -1) return false
    db.spectra.splice(idx, 1)
    this.save()
    return true
  }

  public saveSpectrumData(dataFile: string, data: SpectrumData): void {
    const fullPath = path.resolve(SPECTRA_DIR, '..', dataFile)
    const dir = path.dirname(fullPath)
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }
    fs.writeFileSync(fullPath, JSON.stringify(data, null, 2), 'utf-8')
  }
}

export const dbService = new DatabaseService()
export default dbService
