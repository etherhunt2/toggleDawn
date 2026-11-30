/**
 * Backblaze B2 signed download URL resolver.
 *
 * Mirrors HiveHynes `backend/routes/utils/s3downloader.mjs`:
 *   - `getImageSignedUrl`  -> resolves `uploads/` image objects via `generateSignedUrl`
 *   - `getExtraFileSignedUrl` -> resolves `extra/` document/PDF/video objects via `generateSignedUrl`
 *   - `getSignedUrlForSrc` -> resolves any stored DB `src` URL or B2 object key
 */
import { extractB2Key, getBucketName } from './s3Client'
import { DEFAULT_SIGNED_URL_EXPIRY_SECONDS, generateSignedUrl } from './s3Utils'

export interface SignedUrlResult {
  url: string
  key: string
  expiresIn: number
}

/** Generates a signed download URL given a stored `src` path or B2 key. */
export async function getSignedUrlForSrc(
  srcOrKey: string,
  defaultFolder: 'uploads' | 'extra' = 'uploads',
  expiresIn = DEFAULT_SIGNED_URL_EXPIRY_SECONDS,
): Promise<SignedUrlResult> {
  const bucket = getBucketName()
  const key = extractB2Key(srcOrKey, defaultFolder)
  if (!key) {
    throw new Error('Could not resolve Backblaze object key from source path.')
  }

  const url = await generateSignedUrl(bucket, key, expiresIn)
  return { url, key, expiresIn }
}

/** Mirrors HiveHynes `GET /get-image-url/:fileName` (uploads/ prefix). */
export async function getImageSignedUrl(
  fileNameOrSrc: string,
  expiresIn = DEFAULT_SIGNED_URL_EXPIRY_SECONDS,
): Promise<SignedUrlResult> {
  return getSignedUrlForSrc(fileNameOrSrc, 'uploads', expiresIn)
}

/** Mirrors HiveHynes `GET /s3-file-url/:fileName` (extra/ prefix). */
export async function getExtraFileSignedUrl(
  fileNameOrSrc: string,
  expiresIn = DEFAULT_SIGNED_URL_EXPIRY_SECONDS,
): Promise<SignedUrlResult> {
  return getSignedUrlForSrc(fileNameOrSrc, 'extra', expiresIn)
}
