import { Router, type Request, type Response } from 'express'
import multer from 'multer'
import dbService, { type Spectrum, type SpectrumType, type SpectrumData } from '../services/db.js'
import matchingService, { type MatchOptions } from '../services/matchingService.js'
import fileParser from '../services/fileParser.js'
import preprocessService from '../services/preprocessService.js'

const router = Router()
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } })

router.get('/', (req: Request, res: Response): void => {
  try {
    const { name, type, formula, casNumber, limit } = req.query
    const results = dbService.searchSpectra({
      name: name as string,
      type: type as SpectrumType,
      formula: formula as string,
      casNumber: casNumber as string,
    })
    const limitNum = parseInt(limit as string) || 50
    res.json({
      success: true,
      data: results.slice(0, limitNum),
      total: results.length,
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      error: (error as Error).message,
    })
  }
})

router.get('/suggest', (req: Request, res: Response): void => {
  try {
    const { q, limit } = req.query
    const query = (q as string || '').trim().toLowerCase()
    if (!query) {
      res.json({ success: true, data: [] })
      return
    }
    const all = dbService.getSpectra()
    const suggestions = new Map<string, { name: string; type: SpectrumType }>()
    for (const s of all) {
      if (s.name.toLowerCase().includes(query)) {
        const key = `${s.name}|${s.type}`
        if (!suggestions.has(key)) {
          suggestions.set(key, { name: s.name, type: s.type })
        }
      }
    }
    const arr = Array.from(suggestions.values())
    const limitNum = parseInt(limit as string) || 10
    res.json({
      success: true,
      data: arr.slice(0, limitNum),
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      error: (error as Error).message,
    })
  }
})

router.get('/types', (req: Request, res: Response): void => {
  try {
    const all = dbService.getSpectra()
    const typeMap = new Map<SpectrumType, number>()
    for (const s of all) {
      typeMap.set(s.type, (typeMap.get(s.type) || 0) + 1)
    }
    const result = Array.from(typeMap.entries()).map(([type, count]) => ({ type, count }))
    res.json({
      success: true,
      data: result,
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      error: (error as Error).message,
    })
  }
})

router.post('/match', (req: Request, res: Response): void => {
  try {
    const { spectrumData, options, spectrumType } = req.body
    if (!spectrumData) {
      res.status(400).json({
        success: false,
        error: 'spectrumData is required',
      })
      return
    }
    const validation = fileParser.validateSpectrumData(spectrumData)
    if (!validation.valid) {
      res.status(400).json({
        success: false,
        error: validation.errors.join('; '),
      })
      return
    }
    const allSpectra = dbService.getSpectra()
    const refSpectra: Array<{ spectrum: Spectrum; data: SpectrumData }> = []
    for (const s of allSpectra) {
      const data = dbService.getSpectrumData(s.dataFile)
      if (data) {
        refSpectra.push({ spectrum: s, data })
      }
    }
    const matchOptions: MatchOptions = {
      tolerance: options?.tolerance || 2,
      topN: options?.topN || 10,
      spectrumType: spectrumType || undefined,
      minScore: options?.minScore || 0,
    }
    const results = matchingService.matchSpectrum(spectrumData, refSpectra, matchOptions)
    res.json({
      success: true,
      data: results.map((r) => ({
        spectrum: r.spectrum,
        score: r.score,
        peaksMatched: r.peaksMatched,
        peaksTotal: r.peaksTotal,
      })),
      query: preprocessService.getMetadata(spectrumData),
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      error: (error as Error).message,
    })
  }
})

router.post('/match/upload', upload.single('file'), (req: Request, res: Response): void => {
  try {
    if (!req.file) {
      res.status(400).json({
        success: false,
        error: 'No file uploaded',
      })
      return
    }
    const content = req.file.buffer.toString('utf-8')
    const filename = req.file.originalname
    const result = fileParser.parseSpectrumFile(content, filename)
    if (!result.success || !result.data) {
      res.status(400).json({
        success: false,
        error: result.error,
      })
      return
    }
    const { options, spectrumType } = req.body
    const allSpectra = dbService.getSpectra()
    const refSpectra: Array<{ spectrum: Spectrum; data: SpectrumData }> = []
    for (const s of allSpectra) {
      const data = dbService.getSpectrumData(s.dataFile)
      if (data) {
        refSpectra.push({ spectrum: s, data })
      }
    }
    const parsedOptions = typeof options === 'string' ? JSON.parse(options) : options || {}
    const matchOptions: MatchOptions = {
      tolerance: parsedOptions?.tolerance || 2,
      topN: parsedOptions?.topN || 10,
      spectrumType: spectrumType || undefined,
      minScore: parsedOptions?.minScore || 0,
    }
    const matches = matchingService.matchSpectrum(result.data, refSpectra, matchOptions)
    res.json({
      success: true,
      data: matches.map((r) => ({
        spectrum: r.spectrum,
        score: r.score,
        peaksMatched: r.peaksMatched,
        peaksTotal: r.peaksTotal,
      })),
      query: preprocessService.getMetadata(result.data),
      format: result.format,
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      error: (error as Error).message,
    })
  }
})

router.post('/match/:id', (req: Request, res: Response): void => {
  try {
    const spectrum = dbService.getSpectrumById(req.params.id)
    if (!spectrum) {
      res.status(404).json({
        success: false,
        error: 'Spectrum not found',
      })
      return
    }
    const queryData = dbService.getSpectrumData(spectrum.dataFile)
    if (!queryData) {
      res.status(404).json({
        success: false,
        error: 'Spectrum data not found',
      })
      return
    }
    const { options } = req.body
    const allSpectra = dbService.getSpectra().filter((s) => s.id !== spectrum.id)
    const refSpectra: Array<{ spectrum: Spectrum; data: SpectrumData }> = []
    for (const s of allSpectra) {
      const data = dbService.getSpectrumData(s.dataFile)
      if (data) {
        refSpectra.push({ spectrum: s, data })
      }
    }
    const matchOptions: MatchOptions = {
      tolerance: options?.tolerance || 2,
      topN: options?.topN || 10,
      spectrumType: spectrum.type,
      minScore: options?.minScore || 0,
    }
    const results = matchingService.matchSpectrum(queryData, refSpectra, matchOptions)
    res.json({
      success: true,
      data: results.map((r) => ({
        spectrum: r.spectrum,
        score: r.score,
        peaksMatched: r.peaksMatched,
        peaksTotal: r.peaksTotal,
      })),
      query: {
        spectrum,
        metadata: preprocessService.getMetadata(queryData),
      },
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      error: (error as Error).message,
    })
  }
})

export default router
