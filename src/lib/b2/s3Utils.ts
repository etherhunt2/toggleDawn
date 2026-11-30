/**
 * Mandatory Backblaze B2 Signed URL utility module.
 *
 * Directly mirrors HiveHynes `backend/routes/utils/s3Utils.mjs`:
 *   - `generateSignedUrl(bucketName, fileName, expiresIn)` -> GetObject signed URL
 *   - `generateSignedUploadUrl(bucketName, key, contentType, expiresIn)` -> PutObject signed URL
 */
import { GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { getBucketName, getS3Client } from './s3Client'

export const DEFAULT_SIGNED_URL_EXPIRY_SECONDS = 300

/**
 * Generates a pre-signed GET URL for reading an object from Backblaze B2.
 * Signature matches HiveHynes `generateSignedUrl(bucketName, fileName)`.
 */
export async function generateSignedUrl(
  bucketName: string,
  fileName: string,
  expiresIn = DEFAULT_SIGNED_URL_EXPIRY_SECONDS,
): Promise<string> {
  try {
    const s3 = getS3Client()
    const cleanKey = fileName.replace(/\\/g, '/').replace(/^\/+/, '')
    const command = new GetObjectCommand({
      Bucket: bucketName || getBucketName(),
      Key: cleanKey,
    })

    const url = await getSignedUrl(s3, command, { expiresIn })
    return url
  } catch (error) {
    console.error('[B2 s3Utils] Error generating signed GET URL:', error)
    throw new Error(
      error instanceof Error && error.message.includes('not configured')
        ? error.message
        : 'Could not generate signed URL.',
    )
  }
}

/**
 * Generates a pre-signed PUT URL for uploading a file directly to Backblaze B2.
 */
export async function generateSignedUploadUrl(
  bucketName: string,
  key: string,
  contentType: string,
  expiresIn = DEFAULT_SIGNED_URL_EXPIRY_SECONDS,
): Promise<string> {
  try {
    const s3 = getS3Client()
    const cleanKey = key.replace(/\\/g, '/').replace(/^\/+/, '')
    const command = new PutObjectCommand({
      Bucket: bucketName || getBucketName(),
      Key: cleanKey,
      ContentType: contentType || 'application/octet-stream',
    })

    const url = await getSignedUrl(s3, command, { expiresIn })
    return url
  } catch (error) {
    console.error('[B2 s3Utils] Error generating signed PUT URL:', error)
    throw new Error(
      error instanceof Error && error.message.includes('not configured')
        ? error.message
        : 'Could not generate signed upload URL.',
    )
  }
}
