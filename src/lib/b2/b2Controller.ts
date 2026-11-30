/**
 * Backblaze B2 upload/delete controller helpers.
 *
 * Mirrors HiveHynes `backend/routes/utils/b2Controller.mjs`:
 *   - Images go under `uploads/` (like `handleImageUpload`)
 *   - Documents, PDFs, videos, audio, and other files go under `extra/` (like `handleS3Upload`)
 *   - Produces canonical DB `src` URLs (`https://s3.<region>.backblazeb2.com/<bucket>/<key>`)
 *   - Provides pre-signed PUT upload URLs via `s3Utils` for direct signed-URL uploads
 */
import { DeleteObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3'
import { buildB2SrcUrl, getBucketName, getS3Client } from './s3Client'
import { DEFAULT_SIGNED_URL_EXPIRY_SECONDS, generateSignedUploadUrl } from './s3Utils'

export type B2Folder = 'uploads' | 'extra'

export interface UploadResult {
  /** S3 object key in Backblaze B2 (e.g. "uploads/1701345600000-photo.jpg") */
  key: string
  /** Canonical B2 S3 path stored in DB `src` column */
  src: string
  /** Target folder inside bucket */
  folder: B2Folder
  /** Original filename */
  filename: string
  /** MIME type */
  mimeType: string
  /** File size in bytes */
  size: number
}

export interface PresignedUploadResult {
  /** Pre-signed PUT URL for uploading file bytes to Backblaze B2 */
  uploadUrl: string
  /** S3 object key that will be written */
  key: string
  /** Canonical DB `src` URL to store once upload succeeds */
  src: string
  /** Bucket name */
  bucket: string
  /** Folder prefix (`uploads` or `extra`) */
  folder: B2Folder
  /** Expiry in seconds */
  expiresIn: number
}

/** Resolves `uploads` for images and `extra` for PDFs/docs/video/audio/other files (matching b2Controller.mjs). */
export function resolveB2Folder(mimeType?: string | null, explicitFolder?: string | null): B2Folder {
  if (explicitFolder === 'uploads' || explicitFolder === 'extra') {
    return explicitFolder
  }
  if (mimeType && mimeType.toLowerCase().startsWith('image/')) {
    return 'uploads'
  }
  return 'extra'
}

/** Builds a collision-safe S3 object key inside `uploads/` or `extra/`. */
export function buildObjectKey(filename: string, folder: B2Folder): string {
  const sanitized = (filename || 'file').replace(/[^a-zA-Z0-9._-]/g, '_')
  return `${folder}/${Date.now()}-${sanitized}`
}

/** Creates a pre-signed PUT URL + canonical `src` DB path for client signed-URL upload. */
export async function createPresignedUpload(params: {
  filename: string
  mimeType: string
  folder?: string | null
  expiresIn?: number
}): Promise<PresignedUploadResult> {
  const bucket = getBucketName()
  const folder = resolveB2Folder(params.mimeType, params.folder)
  const key = buildObjectKey(params.filename, folder)
  const expiresIn = params.expiresIn ?? DEFAULT_SIGNED_URL_EXPIRY_SECONDS
  const uploadUrl = await generateSignedUploadUrl(
    bucket,
    key,
    params.mimeType || 'application/octet-stream',
    expiresIn,
  )

  return {
    uploadUrl,
    key,
    src: buildB2SrcUrl(key, bucket),
    bucket,
    folder,
    expiresIn,
  }
}

/** Uploads a file buffer to Backblaze B2 via S3 `PutObjectCommand` (mirroring b2Controller.mjs). */
export async function uploadToB2(
  buffer: Buffer,
  filename: string,
  mimeType: string,
  folderOverride?: string | null,
): Promise<UploadResult> {
  const client = getS3Client()
  const bucket = getBucketName()
  const folder = resolveB2Folder(mimeType, folderOverride)
  const key = buildObjectKey(filename, folder)

  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: buffer,
      ContentType: mimeType || 'application/octet-stream',
    }),
  )

  return {
    key,
    src: buildB2SrcUrl(key, bucket),
    folder,
    filename,
    mimeType: mimeType || 'application/octet-stream',
    size: buffer.length,
  }
}

/** Deletes an object from Backblaze B2 by object key. */
export async function deleteFromB2(key: string): Promise<void> {
  const cleanKey = key.replace(/\\/g, '/').replace(/^\/+/, '')
  if (!cleanKey) return

  const client = getS3Client()
  const bucket = getBucketName()

  await client.send(
    new DeleteObjectCommand({
      Bucket: bucket,
      Key: cleanKey,
    }),
  )
}
