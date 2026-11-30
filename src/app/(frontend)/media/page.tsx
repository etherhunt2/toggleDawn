import type { Metadata } from 'next'
import { headers as getHeaders } from 'next/headers'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { redirect } from 'next/navigation'
import React from 'react'

import { getB2Config, isB2Configured } from '@/lib/b2'
import { MediaVaultClient, type MediaVaultItem } from './MediaVaultClient'

export const metadata: Metadata = {
  title: 'Media & Files Vault — ToggleDawn',
  description:
    'Upload, preview, and manage images, PDFs, and files stored on Backblaze B2 via signed URLs.',
}

export default async function MediaVaultPage() {
  const payload = await getPayload({ config: configPromise })
  const headers = await getHeaders()

  let user = null
  try {
    const authResult = await payload.auth({ headers })
    user = authResult.user || null
  } catch {
    user = null
  }

  if (!user) {
    redirect('/login')
  }

  let initialItems: MediaVaultItem[] = []
  try {
    const mediaRes = await payload.find({
      collection: 'media',
      sort: '-updatedAt',
      limit: 100,
      depth: 0,
    })

    initialItems = (mediaRes.docs || []).map((doc) => ({
      id: doc.id,
      alt: doc.alt ?? null,
      filename: doc.b2Filename || doc.filename || `media-${doc.id}`,
      mimeType: doc.b2MimeType || doc.mimeType || null,
      filesize: doc.b2Size ?? doc.filesize ?? null,
      src: doc.src ?? doc.url ?? null,
      url: doc.url ?? null,
      b2Key: doc.b2Key ?? null,
      b2Folder: (doc.b2Folder as MediaVaultItem['b2Folder']) ?? null,
      storageProvider:
        (doc.storageProvider as MediaVaultItem['storageProvider']) ??
        (doc.b2Key ? 'backblaze' : 'local'),
      updatedAt: doc.updatedAt,
    }))
  } catch {
    initialItems = []
  }

  const cfg = getB2Config()

  return (
    <main className="pt-2 pb-24">
      <MediaVaultClient
        initialItems={initialItems}
        b2Status={{
          configured: isB2Configured(),
          bucket: cfg.bucket,
          region: cfg.region,
          endpoint: cfg.endpoint,
        }}
      />
    </main>
  )
}
