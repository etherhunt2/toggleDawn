/**
 * Compatibility re-exports delegating to `b2Controller` so no upload logic is duplicated.
 */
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
