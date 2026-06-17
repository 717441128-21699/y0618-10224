import React, { useState, useRef, useCallback } from 'react'
import { Upload, FileText, AlertCircle, CheckCircle2, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { SpectrumFormat } from '@/types/spectrum'

const ACCEPTED_FORMATS = ['.jdx', '.dx', '.csv', '.txt', '.msp', '.json']
const ACCEPTED_MIME = [
  'application/json',
  'text/csv',
  'text/plain',
  'application/octet-stream',
]

export interface SpectrumUploadProps {
  onFileSelect?: (file: File) => void
  onFilesSelect?: (files: File[]) => void
  onParse?: (result: unknown) => void
  multiple?: boolean
  maxSize?: number
  className?: string
  height?: number
}

export interface UploadedFile {
  file: File
  status: 'pending' | 'parsing' | 'success' | 'error'
  progress?: number
  error?: string
  result?: unknown
}

export default function SpectrumUpload({
  onFileSelect,
  onFilesSelect,
  multiple = true,
  maxSize = 50 * 1024 * 1024,
  className,
  height = 280,
}: SpectrumUploadProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([])
  const inputRef = useRef<HTMLInputElement>(null)

  const validateFile = useCallback(
    (file: File): { valid: boolean; error?: string } => {
      const ext = '.' + file.name.split('.').pop()?.toLowerCase()
      if (!ACCEPTED_FORMATS.includes(ext)) {
        return {
          valid: false,
          error: `不支持的文件格式: ${ext}`,
        }
      }

      if (file.size > maxSize) {
        return {
          valid: false,
          error: `文件过大 (${(file.size / 1024 / 1024).toFixed(2)}MB)，最大支持 ${maxSize / 1024 / 1024}MB`,
        }
      }

      return { valid: true }
    },
    [maxSize]
  )

  const handleFiles = useCallback(
    (files: FileList | File[]) => {
      const fileArray = Array.from(files)
      const validFiles: UploadedFile[] = []

      fileArray.forEach((file) => {
        const validation = validateFile(file)
        validFiles.push({
          file,
          status: validation.valid ? 'pending' : 'error',
          error: validation.error,
        })
      })

      setUploadedFiles((prev) => [...prev, ...validFiles])

      const successFiles = validFiles.filter((f) => f.status === 'pending').map((f) => f.file)
      if (successFiles.length > 0) {
        if (multiple) {
          onFilesSelect?.(successFiles)
        } else if (successFiles[0]) {
          onFileSelect?.(successFiles[0])
        }
      }
    },
    [validateFile, multiple, onFileSelect, onFilesSelect]
  )

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }, [])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
  }, [])

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      setIsDragging(false)

      if (e.dataTransfer.files) {
        handleFiles(e.dataTransfer.files)
      }
    },
    [handleFiles]
  )

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files) {
        handleFiles(e.target.files)
        e.target.value = ''
      }
    },
    [handleFiles]
  )

  const handleClick = useCallback(() => {
    inputRef.current?.click()
  }, [])

  const removeFile = useCallback((index: number) => {
    setUploadedFiles((prev) => prev.filter((_, i) => i !== index))
  }, [])

  const clearFiles = useCallback(() => {
    setUploadedFiles([])
  }, [])

  const getFormatLabel = (fileName: string): SpectrumFormat | string => {
    const ext = fileName.split('.').pop()?.toLowerCase()
    switch (ext) {
      case 'jdx':
      case 'dx':
        return 'JCAMP-DX'
      case 'csv':
        return 'CSV'
      case 'txt':
        return 'TXT'
      case 'msp':
        return 'MSP'
      case 'json':
        return 'JSON'
      default:
        return ext?.toUpperCase() || ''
    }
  }

  return (
    <div className={cn('w-full', className)}>
      <div
        className={cn(
          'relative rounded-2xl border-2 border-dashed transition-all duration-300 cursor-pointer overflow-hidden',
          isDragging
            ? 'border-brand-400 bg-brand-500/10 shadow-glow'
            : 'border-slate-600 hover:border-brand-500/50 hover:bg-slate-800/30',
          'bg-slate-850/50'
        )}
        style={{ height }}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onClick={handleClick}
      >
        <div
          className={cn(
            'absolute inset-0 opacity-0 transition-opacity duration-300 pointer-events-none',
            isDragging && 'opacity-100'
          )}
        >
          <div className="absolute inset-0 bg-gradient-to-r from-brand-500/0 via-brand-400/20 to-brand-500/0 animate-scan-line" />
        </div>

        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6">
          <div
            className={cn(
              'w-16 h-16 rounded-2xl flex items-center justify-center transition-all duration-300',
              isDragging
                ? 'bg-brand-500/20 scale-110'
                : 'bg-slate-800 hover:bg-slate-700'
            )}
          >
            <Upload
              className={cn(
                'transition-all duration-300',
                isDragging ? 'text-brand-300 scale-110' : 'text-slate-400'
              )}
              size={32}
            />
          </div>

          <div className="text-center">
            <p
              className={cn(
                'text-base font-medium transition-colors duration-300',
                isDragging ? 'text-brand-300' : 'text-slate-200'
              )}
            >
              {isDragging ? '松开鼠标上传文件' : '拖拽谱图文件到此处'}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              或 <span className="text-brand-400 hover:text-brand-300 underline">点击选择文件</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            {ACCEPTED_FORMATS.map((fmt) => (
              <span
                key={fmt}
                className="px-2.5 py-1 rounded-md bg-slate-800 text-slate-400 text-xs font-mono border border-slate-700"
              >
                {fmt}
              </span>
            ))}
          </div>

          <p className="text-xs text-slate-600">
            最大文件大小: {maxSize / 1024 / 1024}MB
          </p>
        </div>

        <input
          ref={inputRef}
          type="file"
          multiple={multiple}
          accept={[...ACCEPTED_FORMATS, ...ACCEPTED_MIME].join(',')}
          onChange={handleInputChange}
          className="hidden"
        />
      </div>

      {uploadedFiles.length > 0 && (
        <div className="mt-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-400">
              已选择 {uploadedFiles.length} 个文件
            </span>
            <button
              onClick={(e) => {
                e.stopPropagation()
                clearFiles()
              }}
              className="text-xs text-slate-500 hover:text-slate-300 transition-colors"
            >
              清空全部
            </button>
          </div>

          <div className="space-y-2 max-h-48 overflow-y-auto">
            {uploadedFiles.map((uploaded, index) => (
              <div
                key={index}
                className={cn(
                  'flex items-center gap-3 p-3 rounded-lg border transition-all',
                  uploaded.status === 'error'
                    ? 'bg-red-500/5 border-red-500/30'
                    : uploaded.status === 'success'
                    ? 'bg-emerald-500/5 border-emerald-500/30'
                    : 'bg-slate-800/50 border-slate-700/50'
                )}
              >
                <div
                  className={cn(
                    'w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0',
                    uploaded.status === 'error'
                      ? 'bg-red-500/10'
                      : uploaded.status === 'success'
                      ? 'bg-emerald-500/10'
                      : 'bg-slate-700/50'
                  )}
                >
                  {uploaded.status === 'error' ? (
                    <AlertCircle className="text-red-400" size={20} />
                  ) : uploaded.status === 'success' ? (
                    <CheckCircle2 className="text-emerald-400" size={20} />
                  ) : (
                    <FileText className="text-brand-400" size={20} />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-slate-200 truncate">{uploaded.file.name}</span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-700/50 text-slate-400 text-xs font-mono">
                      {getFormatLabel(uploaded.file.name)}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-3 text-xs text-slate-500">
                    <span>{(uploaded.file.size / 1024).toFixed(1)} KB</span>
                    {uploaded.error && (
                      <span className="text-red-400">{uploaded.error}</span>
                    )}
                    {uploaded.status === 'parsing' && (
                      <span className="text-brand-400">解析中...</span>
                    )}
                    {uploaded.status === 'success' && (
                      <span className="text-emerald-400">解析成功</span>
                    )}
                  </div>
                </div>

                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    removeFile(index)
                  }}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-300 hover:bg-slate-700/50 transition-all flex-shrink-0"
                >
                  <X size={16} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
