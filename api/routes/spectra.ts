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

router.get('/library', (req: Request, res: Response): void => {
  try {
    const { type } = req.query
    let spectra = dbService.getSpectra()
    if (type && (type === 'IR' || type === 'RAMAN' || type === 'MS')) {
      spectra = spectra.filter((s) => s.type === (type as SpectrumType))
    }
    const result = spectra
      .map((s) => {
        const data = dbService.getSpectrumData(s.dataFile)
        return {
          ...s,
          x: data?.x || [],
          y: data?.y || [],
          xLabel: data?.xLabel,
          yLabel: data?.yLabel,
        }
      })
      .filter((s) => s.x.length > 0)
    res.json({
      success: true,
      data: result,
      total: result.length,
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
    const body = req.body as Partial<Spectrum> & {
      data?: { x: number[]; y: number[]; xLabel?: string; yLabel?: string }
    }
    if (!body.name || !body.type || !body.formula) {
      res.status(400).json({
        success: false,
        error: 'Missing required fields: name, type, formula',
      })
      return
    }
    let dataFile = body.dataFile
    if (body.data) {
      if (!dataFile) {
        dataFile = `spectra/user_${Date.now()}.json`
      }
      dbService.saveSpectrumData(dataFile, body.data)
    } else if (!dataFile) {
      dataFile = `spectra/user_${Date.now()}.json`
      dbService.saveSpectrumData(dataFile, { x: [], y: [] })
    }
    const created = dbService.addSpectrum({
      name: body.name,
      type: body.type as SpectrumType,
      formula: body.formula,
      molecularWeight: body.molecularWeight || 0,
      casNumber: body.casNumber || '',
      description: body.description || '',
      dataFile,
      source: body.source || '用户自建',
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
    const existing = dbService.getSpectrumById(req.params.id)
    if (!existing) {
      res.status(404).json({
        success: false,
        error: 'Spectrum not found',
      })
      return
    }
    const { data, ...updates } = req.body
    if (data && Array.isArray(data.x) && Array.isArray(data.y)) {
      dbService.saveSpectrumData(existing.dataFile, data)
    }
    const updated = dbService.updateSpectrum(req.params.id, updates)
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

router.post('/import', upload.array('files', 50), (req: Request, res: Response): void => {
  try {
    const files = (req.files as Express.Multer.File[]) || []
    if (files.length === 0) {
      res.status(400).json({
        success: false,
        error: 'No files uploaded',
      })
      return
    }
    const defaultType = (req.body.type as SpectrumType) || 'IR'
    const logs: Array<{
      filename: string
      status: 'success' | 'error'
      message: string
      id?: string
    }> = []
    let successCount = 0
    files.forEach((file, index) => {
      try {
        const content = file.buffer.toString('utf-8')
        const filename = file.originalname
        const result = fileParser.parseSpectrumFile(content, filename)
        if (!result.success || !result.data) {
          logs.push({
            filename,
            status: 'error',
            message: result.error || '解析失败',
          })
          return
        }
        const validation = fileParser.validateSpectrumData(result.data)
        if (!validation.valid) {
          logs.push({
            filename,
            status: 'error',
            message: validation.errors.join('; '),
          })
          return
        }
        const ext = filename.toLowerCase().split('.').pop() || ''
        let guessedType: SpectrumType = defaultType
        if (ext === 'msp' || ext === 'msi') {
          guessedType = 'MS'
        } else if (ext === 'jdx' || ext === 'dx') {
          guessedType = defaultType
        }
        const baseName = filename.replace(/\.[^.]+$/, '')
        const dataFile = `spectra/imported_${Date.now()}_${index}.json`
        dbService.saveSpectrumData(dataFile, result.data)
        const created = dbService.addSpectrum({
          name: baseName,
          type: guessedType,
          formula: '',
          molecularWeight: 0,
          casNumber: '',
          description: `批量导入自 ${filename}`,
          dataFile,
          source: '批量导入',
        })
        logs.push({
          filename,
          status: 'success',
          message: `成功导入，共 ${result.data.x.length} 个数据点`,
          id: created.id,
        })
        successCount++
      } catch (err) {
        logs.push({
          filename: file.originalname,
          status: 'error',
          message: (err as Error).message,
        })
      }
    })
    res.status(201).json({
      success: true,
      data: {
        logs,
        successCount,
        total: files.length,
      },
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
