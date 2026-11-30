'use client'

import { cn } from '@/utilities/ui'
import React, { useEffect, useRef } from 'react'

import type { Props as MediaProps } from '../types'

import { getMediaUrl } from '@/utilities/getMediaUrl'
import { isB2Media, useResolvedMediaUrl } from '@/utilities/b2Media'

export const VideoMedia: React.FC<MediaProps> = (props) => {
  const { onClick, resource, videoClassName } = props
  const videoRef = useRef<HTMLVideoElement>(null)

  const resourceObj = resource && typeof resource === 'object' ? resource : null
  const isRemoteB2 = isB2Media(resourceObj)
  const { resolvedUrl: b2SignedUrl } = useResolvedMediaUrl(isRemoteB2 ? resourceObj : null, 'extra')

  useEffect(() => {
    const { current: video } = videoRef
    if (video) {
      video.addEventListener('suspend', () => {})
    }
  }, [])

  if (resourceObj) {
    const { filename, url } = resourceObj
    const videoSrc = isRemoteB2
      ? b2SignedUrl
      : getMediaUrl(url || (filename ? `/media/${filename}` : ''))

    if (!videoSrc) {
      return (
        <div
          className={cn(
            'animate-pulse bg-slate-200 dark:bg-white/10 rounded min-h-[160px] w-full',
            videoClassName,
          )}
        />
      )
    }

    return (
      <video
        autoPlay
        className={cn(videoClassName)}
        controls={false}
        loop
        muted
        onClick={onClick}
        playsInline
        ref={videoRef}
        src={videoSrc}
      />
    )
  }

  return null
}
