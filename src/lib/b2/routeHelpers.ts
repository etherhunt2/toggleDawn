import { NextResponse, type NextRequest } from 'next/server'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import {
  DEFAULT_SIGNED_URL_EXPIRY_SECONDS,
  extractB2Key,
  getSignedUrlForSrc,
  isB2Configured,
  isBackblazeUrl,
} from '@/lib/b2'

/** Ensures B2 env vars are configured, returning a 503 response otherwise. */
export function requireB2ConfiguredResponse(): NextResponse | null {
  if (!isB2Configured()) {
    return NextResponse.json(
      {
        error:
          'Backblaze B2 credentials are not configured. Set BACKBLAZE_ACCESS_KEY, BACKBLAZE_SECRET_KEY, BACKBLAZE_BUCKET, BACKBLAZE_REGION, and BACKBLAZE_ENDPOINT in .env.',
        code: 'B2_NOT_CONFIGURED',
      },
      { status: 503 },
    )
  }
  return null
}

/** Authenticates the incoming request via Payload auth cookies/headers. */
export async function getRequestUser(req: NextRequest) {
  const payload = await getPayload({ config: configPromise })
  const { user } = await payload.auth({ headers: req.headers }).catch(() => ({ user: null }))
  return { payload, user }
}

/**
 * Resolves a signed download URL for `fileName` / `src` / `key` / `mediaId`
 * matching HiveHynes `s3downloader.mjs` (`/get-image-url` -> `uploads/`, `/s3-file-url` -> `extra/`).
 *
 * Security:
 * - If `mediaId` or the resolved key/`src` exists in the `media` collection (which has public read access),
 *   anyone may request a signed GET URL for it.
 * - Arbitrary raw keys not registered in `media` require an authenticated user.
 */
export async function handleSignedDownloadRoute(
  req: NextRequest,
  options: {
    rawFileName?: string | null
    defaultFolder: 'uploads' | 'extra'
  },
): Promise<NextResponse> {
  const notConfigured = requireB2ConfiguredResponse()
  if (notConfigured) return notConfigured

  try {
    const { payload, user } = await getRequestUser(req)
    const reqUrl = new URL(req.url)

    const rawParam =
      options.rawFileName ||
      reqUrl.searchParams.get('src') ||
      reqUrl.searchParams.get('key') ||
      reqUrl.searchParams.get('fileName') ||
      ''
    const mediaId = reqUrl.searchParams.get('mediaId')
    const expiresIn = Math.min(
      Math.max(Number(reqUrl.searchParams.get('expiresIn')) || DEFAULT_SIGNED_URL_EXPIRY_SECONDS, 30),
      3600,
    )

    let targetSrcOrKey = rawParam ? decodeURIComponent(rawParam) : ''

    if (mediaId) {
      const mediaDoc = await payload
        .findByID({
          collection: 'media',
          id: mediaId,
          depth: 0,
        })
        .catch(() => null)

      if (!mediaDoc) {
        return NextResponse.json({ error: 'Media record not found' }, { status: 404 })
      }

      const docRecord = mediaDoc as unknown as {
        b2Key?: string | null
        src?: string | null
        url?: string | null
        b2Folder?: string | null
      }
      const docKey = docRecord.b2Key || (isBackblazeUrl(docRecord.src) ? docRecord.src : '')
      if (!docKey) {
        return NextResponse.json({
          url: docRecord.src || docRecord.url || '',
          storageProvider: 'local',
        })
      }
      targetSrcOrKey = docKey
    }

    if (!targetSrcOrKey) {
      return NextResponse.json(
        { error: 'Missing required fileName, src, key, or mediaId parameter' },
        { status: 400 },
      )
    }

    // If caller passed a non-Backblaze local URL, return it directly
    if (targetSrcOrKey.startsWith('/api/media/') || targetSrcOrKey.startsWith('/media/')) {
      return NextResponse.json({ url: targetSrcOrKey, storageProvider: 'local' })
    }

    const key = extractB2Key(targetSrcOrKey, options.defaultFolder)
    if (!key) {
      return NextResponse.json({ error: 'Invalid Backblaze key or src path' }, { status: 400 })
    }

    // Check DB registration if unauthenticated so arbitrary bucket paths stay private
    if (!user && !mediaId) {
      const registered = await payload.find({
        collection: 'media',
        limit: 1,
        depth: 0,
        where: {
          or: [
            { b2Key: { equals: key } },
            { src: { equals: targetSrcOrKey } },
          ],
        },
      })
      if (!registered.docs || registered.docs.length === 0) {
        return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
      }
    }

    const signed = await getSignedUrlForSrc(key, options.defaultFolder, expiresIn)
    return NextResponse.json({
      url: signed.url,
      key: signed.key,
      expiresIn: signed.expiresIn,
      storageProvider: 'backblaze',
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to generate signed URL'
    console.error('[media signed download route]', err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
