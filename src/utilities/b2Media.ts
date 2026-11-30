'use client'

import { useEffect, useState } from 'react'

/**
 * Client-side utility & React hook to upload via Backblaze B2 signed URLs
 * and resolve temporary pre-signed GET URLs via HiveHynes-compatible endpoints:
 *   - `/api/media/upload-url`        (Generate signed PUT URL)
 *   - `/api/media/complete`          (Save canonical DB `src` path)
 *   - `/api/media/get-image-url/...` (images / `uploads/`)
 *   - `/api/media/s3-file-url/...`   (PDFs, docs, video, audio / `extra/`)
 *   - `/api/media/signed-url`        (general / by key, src, or mediaId)
 */

const urlCache = new Map<string, { url: string; expiresAt: number }>()
const TTL_BUFFER_MS = 30_000

export interface MediaSourceLike {
  id?: number | string | null
  src?: string | null
  url?: string | null
  b2Key?: string | null
  b2Folder?: string | null
  storageProvider?: string | null
  mimeType?: string | null
  filename?: string | null
}

export interface UploadedB2Result {
  b2Key: string | null
  src: string | null
  folder: 'uploads' | 'extra' | null
  signedUrl: string | null
  mediaId: number | null
  doc: Record<string, unknown> | null
  uploadMethod: 'signed-put' | 'server-b2' | 'local-fallback'
}

/** Matches HiveHynes check: `url.includes('s3.') || url.includes('backblazeb2.com')`. */
export function isBackblazeSrc(value?: string | null): boolean {
  if (!value) return false
  return value.includes('backblazeb2.com') || value.includes('s3.')
}

/** Returns true if a Media document or reference is backed by Backblaze B2. */
export function isB2Media(media?: MediaSourceLike | null): boolean {
  if (!media) return false
  return Boolean(
    media.storageProvider === 'backblaze' ||
      media.b2Key ||
      isBackblazeSrc(media.src) ||
      isBackblazeSrc(media.url),
  )
}

function putFileToSignedUrl(
  uploadUrl: string,
  file: File,
  onProgress?: (pct: number) => void,
): Promise<{ ok: boolean; isNetworkOrCorsError: boolean; status: number; statusText: string }> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest()
    xhr.open('PUT', uploadUrl, true)
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream')

    xhr.upload.onprogress = (ev) => {
      if (onProgress && ev.lengthComputable && ev.total > 0) {
        onProgress(Math.min(85, Math.round(15 + (ev.loaded / ev.total) * 70)))
      }
    }

    xhr.onload = () => {
      resolve({
        ok: xhr.status >= 200 && xhr.status < 300,
        isNetworkOrCorsError: false,
        status: xhr.status,
        statusText: xhr.statusText,
      })
    }

    xhr.onerror = () => {
      resolve({
        ok: false,
        isNetworkOrCorsError: true,
        status: xhr.status || 0,
        statusText: xhr.statusText || 'Network / CORS error during signed PUT upload',
      })
    }

    xhr.send(file)
  })
}

/**
 * Shared client helper to upload a File using Backblaze B2 signed URL (`POST /api/media/upload-url` -> PUT -> `POST /api/media/complete`).
 * Falls back cleanly to server-side B2 controller ONLY on browser CORS rejection, or Payload `/api/media` if B2 isn't configured and `allowLocalFallback` is enabled.
 */
export async function uploadFileViaB2(
  file: File,
  options?: {
    alt?: string
    folder?: 'uploads' | 'extra'
    allowServerFallback?: boolean
    allowLocalFallback?: boolean
    onProgress?: (pct: number) => void
  },
): Promise<UploadedB2Result> {
  options?.onProgress?.(5)

  const presignRes = await fetch('/api/media/upload-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({
      filename: file.name,
      mimeType: file.type || 'application/octet-stream',
      folder: options?.folder,
    }),
  })

  const presignData = await presignRes.json().catch(() => ({}))

  if (!presignRes.ok) {
    if (presignData.code === 'B2_NOT_CONFIGURED' && options?.allowLocalFallback) {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('_payload', JSON.stringify({ alt: options?.alt || file.name }))
      const localRes = await fetch('/api/media', {
        method: 'POST',
        credentials: 'include',
        body: fd,
      })
      const localData = await localRes.json().catch(() => ({}))
      if (!localRes.ok) {
        throw new Error(localData?.errors?.[0]?.message || localData?.error || 'Upload failed')
      }
      const doc = localData?.doc || localData
      options?.onProgress?.(100)
      return {
        b2Key: doc?.b2Key || null,
        src: doc?.src || doc?.url || null,
        folder: doc?.b2Folder || null,
        signedUrl: doc?.url || null,
        mediaId: doc?.id || null,
        doc,
        uploadMethod: 'local-fallback',
      }
    }

    throw new Error(presignData.error || `Failed to obtain signed upload URL (${presignRes.status})`)
  }

  options?.onProgress?.(15)

  const putRes = await putFileToSignedUrl(presignData.uploadUrl, file, options?.onProgress)
  if (!putRes.ok) {
    if (putRes.isNetworkOrCorsError && options?.allowServerFallback !== false) {
      options?.onProgress?.(60)
      const fd = new FormData()
      fd.append('file', file)
      if (options?.alt) fd.append('alt', options.alt)
      if (options?.folder) fd.append('folder', options.folder)
      const serverRes = await fetch('/api/media/upload', {
        method: 'POST',
        credentials: 'include',
        body: fd,
      })
      const serverData = await serverRes.json().catch(() => ({}))
      if (!serverRes.ok) {
        throw new Error(serverData.error || `Upload failed (${serverRes.status})`)
      }
      options?.onProgress?.(100)
      return {
        b2Key: serverData.b2Key || null,
        src: serverData.src || null,
        folder: serverData.folder || null,
        signedUrl: serverData.signedUrl || null,
        mediaId: serverData.doc?.id || null,
        doc: serverData.doc || null,
        uploadMethod: 'server-b2',
      }
    }

    throw new Error(`Signed B2 upload failed (${putRes.status || 'CORS'}): ${putRes.statusText}`)
  }

  options?.onProgress?.(90)

  const completeRes = await fetch('/api/media/complete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({
      key: presignData.key,
      src: presignData.src,
      folder: presignData.folder,
      filename: file.name,
      mimeType: file.type || 'application/octet-stream',
      filesize: file.size,
      alt: options?.alt || file.name,
    }),
  })

  const completeData = await completeRes.json().catch(() => ({}))
  if (!completeRes.ok) {
    throw new Error(completeData.error || `Failed to persist media metadata (${completeRes.status})`)
  }

  options?.onProgress?.(100)
  return {
    b2Key: completeData.b2Key || presignData.key || null,
    src: completeData.src || presignData.src || null,
    folder: completeData.folder || presignData.folder || null,
    signedUrl: completeData.signedUrl || null,
    mediaId: completeData.doc?.id || null,
    doc: completeData.doc || null,
    uploadMethod: 'signed-put',
  }
}

/**
 * Converts a `data:` image URL (e.g. camera capture) into a File and uploads to B2 Media.
 * Returns null gracefully if B2 is unavailable or upload fails.
 */
export async function uploadDataUrlAsMedia(
  dataUrl: string,
  title: string,
): Promise<UploadedB2Result | null> {
  if (!dataUrl || !dataUrl.startsWith('data:')) return null
  try {
    const res = await fetch(dataUrl)
    const blob = await res.blob()
    const mime = blob.type || 'image/jpeg'
    const ext = mime.split('/')[1]?.replace(/[^a-z0-9]/gi, '') || 'jpg'
    const safeTitle = (title || 'capture').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)
    const file = new File([blob], `${safeTitle || 'capture'}.${ext}`, { type: mime })
    return await uploadFileViaB2(file, {
      alt: title || 'Captured Asset',
      folder: 'uploads',
      allowLocalFallback: true,
    })
  } catch {
    return null
  }
}

/**
 * Fetches & caches a pre-signed download URL for a B2-stored file or Media doc.
 */
export async function getB2SignedUrl(
  srcOrKey: string,
  options?: {
    folder?: 'uploads' | 'extra'
    expiresIn?: number
    mediaId?: number | string
  },
): Promise<string> {
  const expiresIn = options?.expiresIn ?? 300
  const folder = options?.folder
  const cacheKey = `${folder || 'auto'}|${options?.mediaId || ''}|${srcOrKey}|${expiresIn}`

  const cached = urlCache.get(cacheKey)
  if (cached && cached.expiresAt > Date.now()) {
    return cached.url
  }

  let endpoint: string
  if (folder === 'uploads' && srcOrKey) {
    endpoint = `/api/media/get-image-url/${encodeURIComponent(srcOrKey)}?expiresIn=${expiresIn}`
  } else if (folder === 'extra' && srcOrKey) {
    endpoint = `/api/media/s3-file-url/${encodeURIComponent(srcOrKey)}?expiresIn=${expiresIn}`
  } else {
    const params = new URLSearchParams({ expiresIn: String(expiresIn) })
    if (options?.mediaId) params.set('mediaId', String(options.mediaId))
    if (srcOrKey) params.set('src', srcOrKey)
    if (folder) params.set('folder', folder)
    endpoint = `/api/media/signed-url?${params.toString()}`
  }

  const res = await fetch(endpoint, { credentials: 'include' })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || `Failed to get signed URL (${res.status})`)
  }

  const data = (await res.json()) as { url?: string }
  const signedUrl = data.url || ''
  if (signedUrl) {
    urlCache.set(cacheKey, {
      url: signedUrl,
      expiresAt: Date.now() + expiresIn * 1000 - TTL_BUFFER_MS,
    })
  }
  return signedUrl
}

/** Clears the in-memory signed URL cache (e.g. on logout or file delete). */
export function clearB2UrlCache(): void {
  urlCache.clear()
}

/**
 * React hook that resolves a Media resource or URL into a renderable `resolvedUrl`.
 * If the source points to Backblaze B2, transparently fetches a signed GET URL;
 * otherwise returns the local/external URL immediately.
 */
export function useResolvedMediaUrl(
  input?: MediaSourceLike | string | null,
  preferredFolder?: 'uploads' | 'extra',
): {
  resolvedUrl: string
  isLoading: boolean
  error: string | null
  isBackblaze: boolean
} {
  const mediaObj: MediaSourceLike | null =
    typeof input === 'string'
      ? { src: input, url: input }
      : input || null

  const candidateSrc = mediaObj?.b2Key || mediaObj?.src || mediaObj?.url || ''
  const needsSigned = isB2Media(mediaObj)
  const shouldFetch = Boolean(needsSigned && (candidateSrc || mediaObj?.id))
  const inferredFolder: 'uploads' | 'extra' =
    preferredFolder ||
    (mediaObj?.b2Folder === 'extra' ||
    (mediaObj?.mimeType && !mediaObj.mimeType.startsWith('image/')) ||
    candidateSrc.includes('/extra/') ||
    candidateSrc.startsWith('extra/')
      ? 'extra'
      : 'uploads')

  const requestKey = shouldFetch
    ? `${inferredFolder}|${mediaObj?.id ?? ''}|${candidateSrc}`
    : ''

  const [fetched, setFetched] = useState<{
    requestKey: string
    resolvedUrl: string
    error: string | null
  } | null>(null)

  useEffect(() => {
    if (!shouldFetch || !requestKey) return

    let cancelled = false

    getB2SignedUrl(candidateSrc, {
      folder: inferredFolder,
      mediaId: mediaObj?.id ?? undefined,
    })
      .then((signedUrl) => {
        if (!cancelled) {
          setFetched({
            requestKey,
            resolvedUrl: signedUrl,
            error: null,
          })
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setFetched({
            requestKey,
            resolvedUrl: '',
            error: err instanceof Error ? err.message : 'Failed to load media URL',
          })
        }
      })

    return () => {
      cancelled = true
    }
  }, [candidateSrc, inferredFolder, mediaObj?.id, requestKey, shouldFetch])

  if (!shouldFetch) {
    return {
      resolvedUrl: mediaObj?.url || mediaObj?.src || '',
      isLoading: false,
      error: null,
      isBackblaze: needsSigned,
    }
  }

  const matchesCurrent = fetched?.requestKey === requestKey
  return {
    resolvedUrl: matchesCurrent ? fetched.resolvedUrl : '',
    isLoading: !matchesCurrent,
    error: matchesCurrent ? fetched.error : null,
    isBackblaze: true,
  }
}
