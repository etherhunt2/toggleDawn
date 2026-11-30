/**
 * Backblaze B2 / S3-compatible client & configuration helpers.
 *
 * Mirrors the HiveHynes `s3Utils.mjs` & `b2Controller.mjs` setup while
 * supporting both HiveHynes (`BACKBLAZE_*`) and `B2_*` environment variables.
 */
import { S3Client } from '@aws-sdk/client-s3'

export interface B2Config {
  accessKeyId: string
  secretAccessKey: string
  bucket: string
  region: string
  endpoint: string
}

const DEFAULT_REGION = 'us-west-004'
const DEFAULT_ENDPOINT = 'https://s3.us-west-004.backblazeb2.com'

function pickEnv(...names: string[]): string {
  for (const name of names) {
    const val = process.env[name]?.trim()
    if (val) return val
  }
  return ''
}

/** Reads resolved Backblaze B2 configuration from environment variables. */
export function getB2Config(): B2Config {
  const region = pickEnv('BACKBLAZE_REGION', 'B2_REGION') || DEFAULT_REGION
  const endpoint = (
    pickEnv('BACKBLAZE_ENDPOINT', 'B2_ENDPOINT') || `https://s3.${region}.backblazeb2.com` || DEFAULT_ENDPOINT
  ).replace(/\/+$/, '')

  return {
    accessKeyId: pickEnv('BACKBLAZE_ACCESS_KEY', 'B2_KEY_ID'),
    secretAccessKey: pickEnv('BACKBLAZE_SECRET_KEY', 'B2_APP_KEY'),
    bucket: pickEnv('BACKBLAZE_BUCKET', 'B2_BUCKET_NAME') || 'toggle-dawn',
    region,
    endpoint,
  }
}

/** Returns true when Backblaze B2 credentials & bucket are configured. */
export function isB2Configured(): boolean {
  const cfg = getB2Config()
  return Boolean(cfg.accessKeyId && cfg.secretAccessKey && cfg.bucket && cfg.endpoint)
}

let cachedClient: S3Client | null = null
let cachedSignature = ''

/**
 * Returns a configured S3Client singleton for Backblaze B2.
 * Automatically re-initializes if env credentials change during dev reload.
 */
export function getS3Client(): S3Client {
  const cfg = getB2Config()
  if (!cfg.accessKeyId || !cfg.secretAccessKey) {
    throw new Error(
      'Backblaze B2 credentials are not configured. Set BACKBLAZE_ACCESS_KEY and BACKBLAZE_SECRET_KEY (or B2_KEY_ID and B2_APP_KEY) in .env.',
    )
  }

  const signature = `${cfg.region}|${cfg.endpoint}|${cfg.accessKeyId}|${cfg.secretAccessKey}`
  if (cachedClient && cachedSignature === signature) {
    return cachedClient
  }

  cachedClient = new S3Client({
    region: cfg.region,
    endpoint: cfg.endpoint,
    credentials: {
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
    },
    // Path-style URLs match HiveHynes (`https://s3.us-west-004.backblazeb2.com/<bucket>/<key>`)
    forcePathStyle: true,
    // Keep pre-signed PUT URLs compatible with browser PUT requests without extra checksum headers
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  })
  cachedSignature = signature

  return cachedClient
}

/** Returns the configured Backblaze bucket name. */
export function getBucketName(): string {
  return getB2Config().bucket
}

/** Builds the canonical S3 URL stored in the DB `src` field (matching HiveHynes `b2Controller.mjs`). */
export function buildB2SrcUrl(key: string, bucketOverride?: string): string {
  const cfg = getB2Config()
  const cleanKey = key.replace(/^\/+/, '')
  const bucket = bucketOverride || cfg.bucket
  return `${cfg.endpoint}/${bucket}/${cleanKey}`
}

/** Returns true if a URL or path references Backblaze B2 / S3 storage. */
export function isBackblazeUrl(value: string | null | undefined): boolean {
  if (!value) return false
  return value.includes('backblazeb2.com') || value.includes('s3.')
}

/**
 * Extracts a POSIX S3 object key from a stored DB `src` URL, object key, or raw filename.
 * Avoids `path.join` so Windows backslashes never corrupt S3 object keys.
 */
export function extractB2Key(srcOrUrl: string, defaultFolder: 'uploads' | 'extra' = 'uploads'): string {
  const decoded = (() => {
    try {
      return decodeURIComponent(srcOrUrl.trim())
    } catch {
      return srcOrUrl.trim()
    }
  })()

  if (!decoded) return ''

  // Handle full https://s3.<region>.backblazeb2.com/<bucket>/<key> URLs (and virtual-hosted URLs)
  if (/^https?:\/\//i.test(decoded)) {
    try {
      const parsed = new URL(decoded)
      const segments = parsed.pathname.split('/').filter(Boolean)
      const cfg = getB2Config()

      // Path-style URL: /<bucket>/<folder>/<...>
      if (segments.length >= 2 && (segments[0] === cfg.bucket || segments[1] === 'uploads' || segments[1] === 'extra')) {
        return segments.slice(1).join('/')
      }

      // Already starts with folder inside pathname
      if (segments.length >= 2 && (segments[0] === 'uploads' || segments[0] === 'extra')) {
        return segments.join('/')
      }

      const fileBasename = segments[segments.length - 1]
      return fileBasename ? `${defaultFolder}/${fileBasename}` : ''
    } catch {
      // Fall through to path parsing
    }
  }

  const normalized = decoded.replace(/\\/g, '/').replace(/^\/+/, '')
  if (normalized.startsWith('uploads/') || normalized.startsWith('extra/')) {
    return normalized
  }

  const base = normalized.split('/').filter(Boolean).pop() || ''
  return base ? `${defaultFolder}/${base}` : ''
}
