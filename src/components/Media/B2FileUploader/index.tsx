'use client'

import React, { useCallback, useRef, useState } from 'react'
import { Upload, X, FileText, Image as ImageIcon, CheckCircle, AlertCircle } from 'lucide-react'
import { useB2Upload } from '@/hooks/useB2Upload'

export interface B2UploadCompletePayload {
  b2Key: string
  src: string
  folder: 'uploads' | 'extra' | null
  signedUrl: string
  mediaId: number | null
  filename: string
  mimeType: string
  filesize: number
  doc: Record<string, unknown> | null
  uploadMethod: 'signed-put' | 'server-b2' | 'local-fallback' | null
}

export interface B2FileUploaderProps {
  accept?: string
  maxSize?: number
  /** Omit to auto-route images -> `uploads/` and docs/PDFs/media -> `extra/` (matching b2Controller.mjs). */
  folder?: 'uploads' | 'extra'
  altText?: string
  onUploadComplete?: (result: B2UploadCompletePayload) => void
  onUploadError?: (error: string) => void
  className?: string
  label?: string
}

/**
 * Drag-and-drop file uploader that uploads to Backblaze B2 via signed URL
 * and persists the canonical DB `src` path in Payload Media.
 */
export const B2FileUploader: React.FC<B2FileUploaderProps> = ({
  accept = 'image/*,video/*,audio/*,.pdf,.doc,.docx,.txt,.md,.csv',
  maxSize = 50 * 1024 * 1024, // 50 MB
  folder,
  altText,
  onUploadComplete,
  onUploadError,
  className = '',
  label = 'Upload to Backblaze B2 (Signed URL)',
}) => {
  const { upload, uploading, progress, error, b2Key, src, signedUrl, uploadMethod, reset } =
    useB2Upload()
  const [dragActive, setDragActive] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
  const [fileName, setFileName] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const handleFile = useCallback(
    async (file: File) => {
      setLocalError(null)
      if (file.size > maxSize) {
        const sizeMB = (maxSize / (1024 * 1024)).toFixed(0)
        const msg = `File too large. Maximum size is ${sizeMB} MB.`
        setLocalError(msg)
        onUploadError?.(msg)
        return
      }

      setFileName(file.name)
      const result = await upload(file, {
        alt: altText?.trim() || file.name,
        folder,
      })

      if (result.error) {
        onUploadError?.(result.error)
      } else if (result.b2Key && result.src) {
        onUploadComplete?.({
          b2Key: result.b2Key,
          src: result.src,
          folder: result.folder,
          signedUrl: result.signedUrl || '',
          mediaId: result.mediaId,
          filename: file.name,
          mimeType: file.type || 'application/octet-stream',
          filesize: file.size,
          doc: result.doc,
          uploadMethod: result.uploadMethod,
        })
      }
    },
    [maxSize, upload, altText, folder, onUploadError, onUploadComplete],
  )

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setDragActive(false)
      const file = e.dataTransfer.files[0]
      if (file) void handleFile(file)
    },
    [handleFile],
  )

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (file) void handleFile(file)
    },
    [handleFile],
  )

  const handleClear = useCallback(() => {
    reset()
    setLocalError(null)
    setFileName(null)
    if (inputRef.current) inputRef.current.value = ''
  }, [reset])

  const isImage = Boolean(fileName?.match(/\.(jpg|jpeg|png|gif|webp|svg|avif)$/i))
  const displayError = localError || error

  return (
    <div className={`w-full ${className}`}>
      {label && (
        <label className="block text-xs font-hud uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-2 font-semibold">
          {label}
        </label>
      )}

      <div
        className={`
          relative border-2 border-dashed rounded-xl p-6 text-center cursor-pointer
          transition-colors duration-200
          ${
            dragActive
              ? 'border-sky-500 bg-sky-50 dark:border-[#00f0ff] dark:bg-[#00f0ff]/10'
              : 'border-slate-300 bg-slate-50/70 hover:border-sky-500 hover:bg-sky-50/50 dark:border-white/15 dark:bg-black/30 dark:hover:border-[#00f0ff]/60 dark:hover:bg-[#00f0ff]/5'
          }
          ${uploading ? 'pointer-events-none opacity-80' : ''}
        `}
        onDragOver={(e) => {
          e.preventDefault()
          setDragActive(true)
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          onChange={handleChange}
          className="hidden"
        />

        {uploading ? (
          <div className="space-y-3">
            <Upload className="mx-auto h-8 w-8 text-sky-600 dark:text-[#00f0ff] animate-pulse" />
            <p className="text-sm font-data text-slate-700 dark:text-slate-300">
              Uploading {fileName} via Backblaze Signed URL…
            </p>
            <div className="w-full bg-slate-200 dark:bg-white/10 rounded-full h-2 max-w-xs mx-auto overflow-hidden">
              <div
                className="bg-sky-600 dark:bg-[#00f0ff] h-2 rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="text-[11px] font-data text-slate-500 dark:text-slate-400">{progress}%</p>
          </div>
        ) : b2Key ? (
          <div className="space-y-2">
            <CheckCircle className="mx-auto h-8 w-8 text-emerald-600 dark:text-[#00ff9d]" />
            <p className="text-sm text-emerald-700 dark:text-[#00ff9d] font-medium">
              Uploaded to Backblaze B2 ({uploadMethod === 'server-b2' ? 'Server S3' : 'Signed URL'})
            </p>
            <p className="text-xs font-data text-slate-600 dark:text-slate-400 truncate max-w-md mx-auto">
              {fileName}
            </p>
            {src && (
              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate max-w-lg mx-auto">
                DB src: {src}
              </p>
            )}
            {signedUrl && isImage && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={signedUrl}
                alt={fileName || 'Preview'}
                className="mx-auto mt-2 max-h-36 rounded-lg border border-slate-200 dark:border-white/10 object-contain"
              />
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                handleClear()
              }}
              className="inline-flex items-center gap-1 text-xs font-data text-slate-600 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 transition-colors mt-2 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" /> Upload another file
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-center gap-2 text-slate-400 dark:text-slate-500">
              <ImageIcon className="h-7 w-7" />
              <FileText className="h-7 w-7" />
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-300">
              <span className="text-sky-600 dark:text-[#00f0ff] font-semibold">Click to select</span>{' '}
              or drag and drop any media or document
            </p>
            <p className="text-xs font-data text-slate-500 dark:text-slate-400">
              Images route to <code className="text-sky-700 dark:text-[#00f0ff]">uploads/</code> ·
              PDFs/Docs/Video/Audio route to{' '}
              <code className="text-sky-700 dark:text-[#00f0ff]">extra/</code> · Max{' '}
              {(maxSize / (1024 * 1024)).toFixed(0)} MB
            </p>
          </div>
        )}
      </div>

      {displayError && (
        <div
          role="alert"
          className="flex items-center gap-2 mt-2 text-xs font-data text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/40 rounded-lg px-3 py-2"
        >
          <AlertCircle className="h-4 w-4 flex-shrink-0" />
          <span>{displayError}</span>
        </div>
      )}
    </div>
  )
}
