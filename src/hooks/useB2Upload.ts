'use client'

import { useState, useCallback } from 'react'
import { getB2SignedUrl, uploadFileViaB2 } from '@/utilities/b2Media'

export interface B2UploadState {
  uploading: boolean
  progress: number
  error: string | null
  b2Key: string | null
  src: string | null
  folder: 'uploads' | 'extra' | null
  signedUrl: string | null
  mediaId: number | null
  doc: Record<string, unknown> | null
  uploadMethod: 'signed-put' | 'server-b2' | 'local-fallback' | null
}

export interface B2UploadOptions {
  alt?: string
  folder?: 'uploads' | 'extra'
  /** Falls back cleanly to server PutObject upload if browser PUT is blocked by bucket CORS. */
  allowServerFallback?: boolean
}

export interface UseB2UploadReturn extends B2UploadState {
  upload: (file: File, options?: B2UploadOptions) => Promise<B2UploadState>
  reset: () => void
  getSignedUrl: (srcOrKey: string, folder?: 'uploads' | 'extra') => Promise<string>
}

const initialState: B2UploadState = {
  uploading: false,
  progress: 0,
  error: null,
  b2Key: null,
  src: null,
  folder: null,
  signedUrl: null,
  mediaId: null,
  doc: null,
  uploadMethod: null,
}

/**
 * React hook for uploading files to Backblaze B2 via signed URLs
 * (`uploadFileViaB2`) and persisting canonical `src` in PostgreSQL.
 */
export function useB2Upload(): UseB2UploadReturn {
  const [state, setState] = useState<B2UploadState>(initialState)

  const upload = useCallback(
    async (file: File, options?: B2UploadOptions): Promise<B2UploadState> => {
      setState({ ...initialState, uploading: true, progress: 5 })

      try {
        const res = await uploadFileViaB2(file, {
          alt: options?.alt,
          folder: options?.folder,
          allowServerFallback: options?.allowServerFallback,
          onProgress: (pct) => setState((s) => ({ ...s, progress: pct })),
        })

        const successState: B2UploadState = {
          uploading: false,
          progress: 100,
          error: null,
          b2Key: res.b2Key,
          src: res.src,
          folder: res.folder,
          signedUrl: res.signedUrl,
          mediaId: res.mediaId,
          doc: res.doc,
          uploadMethod: res.uploadMethod,
        }
        setState(successState)
        return successState
      } catch (err: unknown) {
        const errorState: B2UploadState = {
          ...initialState,
          error: err instanceof Error ? err.message : 'Upload failed',
        }
        setState(errorState)
        return errorState
      }
    },
    [],
  )

  const reset = useCallback(() => {
    setState(initialState)
  }, [])

  const getSignedUrl = useCallback(async (srcOrKey: string, folder?: 'uploads' | 'extra') => {
    return getB2SignedUrl(srcOrKey, { folder })
  }, [])

  return { ...state, upload, reset, getSignedUrl }
}
