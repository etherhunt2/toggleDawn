/**
 * Backblaze B2 / S3-compatible storage barrel export.
 */
export {
  buildB2SrcUrl,
  extractB2Key,
  getB2Config,
  getBucketName,
  getS3Client,
  isB2Configured,
  isBackblazeUrl,
  type B2Config,
} from './s3Client'
export {
  DEFAULT_SIGNED_URL_EXPIRY_SECONDS,
  generateSignedUploadUrl,
  generateSignedUrl,
} from './s3Utils'
export {
  buildObjectKey,
  createPresignedUpload,
  deleteFromB2,
  resolveB2Folder,
  uploadToB2,
  type B2Folder,
  type PresignedUploadResult,
  type UploadResult,
} from './b2Controller'
export {
  getExtraFileSignedUrl,
  getImageSignedUrl,
  getSignedUrlForSrc,
  type SignedUrlResult,
} from './s3Downloader'
export { generateSignedDownloadUrl } from './download'
