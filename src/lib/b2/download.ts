/**
 * Compatibility re-exports delegating to `s3Utils` and `s3Downloader`.
 */
import { extractB2Key, getBucketName } from './s3Client'
import { generateSignedUrl } from './s3Utils'

export { getImageSignedUrl, getExtraFileSignedUrl, getSignedUrlForSrc } from './s3Downloader'

/**
 * Generates a pre-signed GET URL for a stored B2 object key or URL.
 */
export async function generateSignedDownloadUrl(keyOrSrc: string, expiresIn = 300): Promise<string> {
  const bucket = getBucketName()
  const key = extractB2Key(keyOrSrc, 'uploads') || keyOrSrc
  return generateSignedUrl(bucket, key, expiresIn)
}
