import { Router, type Request, type Response } from 'express'
import multer from 'multer'
import dbService, { type Spectrum, type SpectrumType } from '../services/db.js'
import fileParser from '../services/fileParser.js'
import preprocessService, { type PreprocessOptions } from '../services/preprocessService.js'

const router = Router()
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } })

router.get('/', (req: Request, res: Response): void => {
  try {
    const { type, page, limit } = req.query
    let spectra = dbService.getSpectra()
    if (type && (type === 'IR' || type === 'RAMAN' || type === 'MS')) {
      spectra = spectra.filter((s) => s.type === (type as SpectrumType))
    }
    const pageNum = parseInt(page as string) || 1
    const limitNum = parseInt(limit as string) || 50
    const start = (pageNum - 1) * limitNum
    const end = start + limitNum
    const paginated = spectra.slice(start, end)
    res.json({
      success: true,
      data: paginated,
      total: spectra.length,
      page: pageNum,
      limit: limitNum,
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      error: (error as Error).message,
    })
  }
})

router.get('/:id', (req: Request, res: Response): void => {
  try {
    const spectrum = dbService.getSpectrumById(req.params.id)
    if (!spectrum) {
      res.status(404).json({
        success: false,
        error: 'Spectrum not found',
      })
      return
    }
    res.json({
      success: true,
      data: spectrum,
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      error: (error as Error).message,
    })
  }
})

router.get('/:id/data', (req: Request, res: Response): void => {
  try {
    const spectrum = dbService.getSpectrumById(req.params.id)
    if (!spectrum) {
      res.status(404).json({
        success: false,
        error: 'Spectrum not found',
      })
      return
    }
    const data = dbService.getSpectrumData(spectrum.dataFile)
    if (!data) {
      res.status(404).json({
        success: false,
        error: 'Spectrum data file not found',
      })
      return
    }
    res.json({
      success: true,
      data,
      metadata: preprocessService.getMetadata(data),
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      error: (error as Error).message,
    })
  }
})

router.post('/', (req: Request, res: Response): void => {
  try {
    const body = req.body as Partial<Spectrum>
    if (!body.name || !body.type || !body.formula || !body.dataFile) {
      res.status(400).json({
        success: false,
        error: 'Missing required fields: name, type, formula, dataFile',
      })
      return
    }
    const created = dbService.addSpectrum({
      name: body.name,
      type: body.type as SpectrumType,
      formula: body.formula,
      molecularWeight: body.molecularWeight || 0,
      casNumber: body.casNumber || '',
      description: body.description || '',
      dataFile: body.dataFile,
      source: body.source || 'User',
    })
    res.status(201).json({
      success: true,
      data: created,
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      error: (error as Error).message,
    })
  }
})

router.put('/:id', (req: Request, res: Response): void => {
  try {
    const updated = dbService.updateSpectrum(req.params.id, req.body)
    if (!updated) {
      res.status(404).json({
        success: false,
        error: 'Spectrum not found',
      })
      return
    }
    res.json({
      success: true,
      data: updated,
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      error: (error as Error).message,
    })
  }
})

router.delete('/:id', (req: Request, res: Response): void => {
  try {
    const deleted = dbService.deleteSpectrum(req.params.id)
    if (!deleted) {
      res.status(404).json({
        success: false,
        error: 'Spectrum not found',
      })
      return
    }
    res.json({
      success: true,
      message: 'Spectrum deleted',
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      error: (error as Error).message,
    })
  }
})

router.post('/:id/preprocess', (req: Request, res: Response): void => {
  try {
    const spectrum = dbService.getSpectrumById(req.params.id)
    if (!spectrum) {
      res.status(404).json({
        success: false,
        error: 'Spectrum not found',
      })
      return
    }
    const data = dbService.getSpectrumData(spectrum.dataFile)
    if (!data) {
      res.status(404).json({
        success: false,
        error: 'Spectrum data not found',
      })
      return
    }
    const options = (req.body.options || {}) as PreprocessOptions
    const processed = preprocessService.preprocess(data, options)
    res.json({
      success: true,
      data: processed,
      metadata: preprocessService.getMetadata(processed),
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      error: (error as Error).message,
    })
  }
})

router.post('/upload', upload.single('file'), (req: Request, res: Response): void => {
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
    const format = (req.query.format as string) || undefined
    const result = fileParser.parseSpectrumFile(content, filename, format as any)
    if (!result.success || !result.data) {
      res.status(400).json({
        success: false,
        error: result.error,
      })
      return
    }
    const validation = fileParser.validateSpectrumData(result.data)
    if (!validation.valid) {
      res.status(400).json({
        success: false,
        error: validation.errors.join('; '),
      })
      return
    }
    res.json({
      success: true,
      data: result.data,
      format: result.format,
      metadata: preprocessService.getMetadata(result.data),
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      error: (error as Error).message,
    })
  }
})

router.post('/validate', (req: Request, res: Response): void => {
  try {
    const { data } = req.body
    const validation = fileParser.validateSpectrumData(data)
    res.json({
      success: true,
      valid: validation.valid,
      errors: validation.errors,
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      error: (error as Error).message,
    })
  }
})

export default router
