'use client'

import React from 'react'
import { useResolvedMediaUrl, type MediaSourceLike } from '@/utilities/b2Media'

export interface B2ImageProps {
  /** B2 object key OR stored `src` URL OR Media object */
  b2Key?: string
  media?: MediaSourceLike | null
  alt: string
  className?: string
  width?: number
  height?: number
}

/**
 * Renders a Backblaze B2 image by resolving a temporary signed URL via `/api/media/get-image-url`.
 */
export const B2Image: React.FC<B2ImageProps> = ({
  b2Key,
  media,
  alt,
  className = '',
  width,
  height,
}) => {
  const input = media || (b2Key ? { b2Key, src: b2Key, b2Folder: 'uploads' } : null)
  const { resolvedUrl, isLoading, error } = useResolvedMediaUrl(input, 'uploads')

  if (error) {
    return (
      <div
        className={`flex items-center justify-center bg-slate-100 dark:bg-white/5 rounded text-slate-500 dark:text-slate-400 text-xs ${className}`}
        style={{ width, height, minHeight: 80 }}
      >
        Failed to load image
      </div>
    )
  }

  if (isLoading || !resolvedUrl) {
    return (
      <div
        className={`animate-pulse bg-slate-200 dark:bg-white/10 rounded ${className}`}
        style={{ width, height, minHeight: 80 }}
      />
    )
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={resolvedUrl}
      alt={alt}
      className={className}
      width={width}
      height={height}
      loading="lazy"
    />
  )
}
