import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  CollectionBeforeChangeHook,
  CollectionBeforeValidateHook,
  CollectionConfig,
  TypeWithID,
} from 'payload'

import {
  FixedToolbarFeature,
  InlineToolbarFeature,
  lexicalEditor,
} from '@payloadcms/richtext-lexical'
import fs from 'fs/promises'
import path from 'path'
import { fileURLToPath } from 'url'

import { anyone } from '../access/anyone'
import { authenticated } from '../access/authenticated'
import {
  buildB2SrcUrl,
  deleteFromB2,
  extractB2Key,
  generateSignedUrl,
  getBucketName,
  isB2Configured,
  isBackblazeUrl,
  resolveB2Folder,
  uploadToB2,
} from '../lib/b2'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)
const STATIC_MEDIA_DIR = path.resolve(dirname, '../../public/media')

/**
 * Ensures either an uploaded file OR Backblaze signed-upload metadata (`b2Key` / `src`)
 * is present on create, and populates Payload upload metadata fields (`filename`, `mimeType`,
 * `filesize`, `src`, `storageProvider`) so relational upload fields work identically to local files.
 */
const validateAndNormalizeMedia: CollectionBeforeValidateHook = async ({
  data,
  operation,
  req,
}) => {
  if (!data) return data

  if (operation === 'create' && !req.file && !data.b2Key && !data.src) {
    throw new Error('A file or Backblaze B2 signed-upload key (`b2Key` / `src`) is required.')
  }

  // Handle client direct signed-URL upload (no req.file sent through Next API body)
  if (!req.file && (data.b2Key || data.src)) {
    const inferredFolder = resolveB2Folder(
      (data.b2MimeType as string) || (data.mimeType as string) || null,
      (data.b2Folder as string) || null,
    )
    const rawKey =
      (data.b2Key as string) ||
      (isBackblazeUrl(data.src as string)
        ? extractB2Key(data.src as string, inferredFolder)
        : '')

    if (rawKey) {
      const normalizedKey = rawKey.replace(/\\/g, '/').replace(/^\/+/, '')
      const basename = normalizedKey.split('/').filter(Boolean).pop() || `file-${Date.now()}`

      data.b2Key = normalizedKey
      data.b2Folder = normalizedKey.startsWith('extra/') ? 'extra' : 'uploads'
      data.storageProvider = 'backblaze'
      data.src = (data.src as string) || buildB2SrcUrl(normalizedKey)
      data.b2Filename = (data.b2Filename as string) || (data.filename as string) || basename
      data.filename = (data.filename as string) || basename
      data.b2MimeType = (data.b2MimeType as string) || (data.mimeType as string) || 'application/octet-stream'
      data.mimeType = (data.mimeType as string) || (data.b2MimeType as string)
      if (data.b2Size !== undefined && data.filesize === undefined) {
        data.filesize = Number(data.b2Size)
      }
      if (data.filesize !== undefined && data.b2Size === undefined) {
        data.b2Size = Number(data.filesize)
      }
    }
  }

  return data
}

/**
 * Automatically uploads `req.file` buffers to Backblaze B2 when B2 is configured
 * (covering Payload Admin uploads, direct `/api/media`, and Google OAuth avatar sync),
 * updating `src` and `b2Key` cleanly in PostgreSQL.
 */
const syncUploadToB2: CollectionBeforeChangeHook = async ({ data, operation, req }) => {
  if (!data) return data
  if (operation !== 'create' && operation !== 'update') return data
  if (!req.file || req.context?.skipB2Upload) return data

  if (!isB2Configured()) {
    // Legacy/fallback local mode when B2 env vars have not been set yet
    if (!data.storageProvider) data.storageProvider = 'local'
    if (!data.src && data.filename) {
      data.src = `/api/media/file/${encodeURIComponent(String(data.filename))}`
    }
    return data
  }

  const fileObj = req.file
  const buffer =
    fileObj.data && fileObj.data.length > 0
      ? fileObj.data
      : fileObj.tempFilePath
        ? await fs.readFile(fileObj.tempFilePath)
        : null

  if (!buffer) return data

  const targetName = (fileObj.name || data.filename || `upload-${Date.now()}`).toString()
  const targetMime = (fileObj.mimetype || data.mimeType || 'application/octet-stream').toString()
  const folder = resolveB2Folder(targetMime, (data.b2Folder as string) || null)

  const uploaded = await uploadToB2(buffer, targetName, targetMime, folder)
  const storedBasename = uploaded.key.split('/').filter(Boolean).pop() || data.filename

  data.src = uploaded.src
  data.b2Key = uploaded.key
  data.b2Folder = uploaded.folder
  data.storageProvider = 'backblaze'
  data.b2Filename = uploaded.filename
  data.b2MimeType = uploaded.mimeType
  data.b2Size = uploaded.size
  if (!data.filename && storedBasename) {
    data.filename = storedBasename
  }

  return data
}

/**
 * If Payload wrote local temp/static files before env reload updated `isB2Configured()`,
 * clean up newly written local copies once the object is confirmed in Backblaze B2.
 */
const cleanupLocalCopyIfStoredInB2: CollectionAfterChangeHook = async ({ doc, req }) => {
  if (!doc || req.context?.skipB2Upload) return doc
  if (doc.storageProvider !== 'backblaze' || !doc.b2Key) return doc

  const candidates = new Set<string>()
  if (typeof doc.filename === 'string' && doc.filename) {
    candidates.add(doc.filename)
  }
  if (doc.sizes && typeof doc.sizes === 'object') {
    for (const sizeObj of Object.values(doc.sizes as Record<string, { filename?: string | null }>)) {
      if (sizeObj?.filename) candidates.add(sizeObj.filename)
    }
  }

  await Promise.all(
    Array.from(candidates).map(async (fname) => {
      const target = path.resolve(STATIC_MEDIA_DIR, path.basename(fname))
      if (!target.startsWith(STATIC_MEDIA_DIR + path.sep)) return
      await fs.unlink(target).catch(() => {})
    }),
  )

  return doc
}

/** Removes remote Backblaze B2 object when the corresponding Media document is deleted. */
const deleteRemoteB2Object: CollectionAfterDeleteHook = async ({ doc }) => {
  if (!doc || !isB2Configured()) return doc

  const rawKey =
    (typeof doc.b2Key === 'string' && doc.b2Key) ||
    (typeof doc.src === 'string' && isBackblazeUrl(doc.src)
      ? extractB2Key(doc.src, doc.b2Folder === 'extra' ? 'extra' : 'uploads')
      : '')

  if (!rawKey) return doc

  try {
    await deleteFromB2(rawKey)
  } catch (err) {
    console.warn('[Media afterDelete] Failed to remove remote B2 object:', rawKey, err)
  }

  return doc
}

type UploadFileHandler = NonNullable<
  Exclude<CollectionConfig['upload'], boolean | undefined>['handlers']
>[number]

/**
 * Custom Payload file handler for `/api/media/file/:filename`:
 * redirects Backblaze-backed media to a fresh pre-signed GET URL generated via `s3Utils`,
 * while returning void for legacy local seeded files so static local serving keeps working.
 */
const handleB2FileRequest: UploadFileHandler = (async (
  _req: unknown,
  args: { doc: TypeWithID },
): Promise<Response | undefined> => {
  const doc = args?.doc as unknown as Record<string, unknown> | undefined
  if (!doc || !isB2Configured()) return undefined

  const b2Key = typeof doc.b2Key === 'string' ? doc.b2Key : ''
  const src = typeof doc.src === 'string' ? doc.src : ''
  const b2Folder = doc.b2Folder === 'extra' ? 'extra' : 'uploads'

  const resolvedKey = b2Key || (isBackblazeUrl(src) ? extractB2Key(src, b2Folder) : '')
  if (!resolvedKey) return undefined

  try {
    const signedUrl = await generateSignedUrl(getBucketName(), resolvedKey)
    return new Response(null, {
      status: 302,
      headers: {
        Location: signedUrl,
        'Cache-Control': 'private, no-store, max-age=0',
      },
    })
  } catch (err) {
    console.error('[Media handler] Failed generating signed URL for', resolvedKey, err)
    return undefined
  }
}) as UploadFileHandler

export const Media: CollectionConfig = {
  slug: 'media',
  folders: true,
  access: {
    create: authenticated,
    delete: authenticated,
    read: anyone,
    update: authenticated,
  },
  hooks: {
    beforeValidate: [validateAndNormalizeMedia],
    beforeChange: [syncUploadToB2],
    afterChange: [cleanupLocalCopyIfStoredInB2],
    afterDelete: [deleteRemoteB2Object],
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
    },
    {
      name: 'caption',
      type: 'richText',
      editor: lexicalEditor({
        features: ({ rootFeatures }) => {
          return [...rootFeatures, FixedToolbarFeature(), InlineToolbarFeature()]
        },
      }),
    },
    // ── Canonical source path & Backblaze B2 metadata ───────────────
    {
      name: 'src',
      type: 'text',
      index: true,
      admin: {
        description:
          'Canonical storage source path in DB (e.g. Backblaze S3 URL https://s3.us-west-004.backblazeb2.com/...). Used to fetch signed download URLs.',
        position: 'sidebar',
        readOnly: true,
      },
    },
    {
      name: 'storageProvider',
      type: 'select',
      defaultValue: 'backblaze',
      options: [
        { label: 'Backblaze B2', value: 'backblaze' },
        { label: 'Local Disk', value: 'local' },
      ],
      admin: {
        position: 'sidebar',
        readOnly: true,
      },
    },
    {
      name: 'b2Folder',
      type: 'select',
      defaultValue: 'uploads',
      options: [
        { label: 'uploads (Images)', value: 'uploads' },
        { label: 'extra (Files / PDFs / Media)', value: 'extra' },
      ],
      admin: {
        position: 'sidebar',
        readOnly: true,
      },
    },
    {
      name: 'b2Key',
      type: 'text',
      admin: {
        description: 'S3 object key in Backblaze B2 bucket (auto-set on B2 upload)',
        position: 'sidebar',
        readOnly: true,
      },
      index: true,
    },
    {
      name: 'b2Filename',
      type: 'text',
      admin: {
        description: 'Original filename of the B2-uploaded file',
        position: 'sidebar',
        readOnly: true,
      },
    },
    {
      name: 'b2MimeType',
      type: 'text',
      admin: {
        description: 'MIME type of the B2-uploaded file',
        position: 'sidebar',
        readOnly: true,
      },
    },
    {
      name: 'b2Size',
      type: 'number',
      admin: {
        description: 'File size in bytes',
        position: 'sidebar',
        readOnly: true,
      },
    },
  ],
  upload: {
    staticDir: STATIC_MEDIA_DIR,
    filesRequiredOnCreate: false,
    disableLocalStorage: isB2Configured(),
    handlers: [handleB2FileRequest],
    adminThumbnail: ({ doc }) => {
      const record = doc as {
        mimeType?: string | null
        url?: string | null
        sizes?: { thumbnail?: { url?: string | null } } | null
      }
      if (record?.mimeType && !record.mimeType.startsWith('image/')) {
        return null
      }
      return record?.sizes?.thumbnail?.url || record?.url || null
    },
    focalPoint: true,
    imageSizes: [
      {
        name: 'thumbnail',
        width: 300,
      },
      {
        name: 'square',
        width: 500,
        height: 500,
      },
      {
        name: 'small',
        width: 600,
      },
      {
        name: 'medium',
        width: 900,
      },
      {
        name: 'large',
        width: 1400,
      },
      {
        name: 'xlarge',
        width: 1920,
      },
      {
        name: 'og',
        width: 1200,
        height: 630,
        crop: 'center',
      },
    ],
  },
}
