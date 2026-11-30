import { NextResponse, type NextRequest } from 'next/server'
import { buildB2SrcUrl, generateSignedUrl, getBucketName, resolveB2Folder } from '@/lib/b2'
import { getRequestUser, requireB2ConfiguredResponse } from '@/lib/b2/routeHelpers'

/**
 * POST /api/media/complete
 * Body: { key, src?, filename?, mimeType?, filesize?, alt?, folder?, width?, height? }
 *
 * Persists the uploaded Backblaze B2 `src` path & metadata in Payload's `media` table
 * after a direct signed-URL PUT upload completes, returning the created doc and a
 * fresh signed GET URL for immediate rendering.
 */
export async function POST(req: NextRequest) {
  const notConfigured = requireB2ConfiguredResponse()
  if (notConfigured) return notConfigured

  try {
    const { payload, user } = await getRequestUser(req)
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
    }

    const body = (await req.json().catch(() => null)) as {
      key?: string
      src?: string
      filename?: string
      mimeType?: string
      filesize?: number
      alt?: string
      folder?: string
      width?: number
      height?: number
    } | null

    if (!body?.key && !body?.src) {
      return NextResponse.json({ error: 'key or src is required' }, { status: 400 })
    }

    const folder = resolveB2Folder(body.mimeType, body.folder)
    const key = (body.key || '').replace(/\\/g, '/').replace(/^\/+/, '')
    const canonicalSrc = body.src || buildB2SrcUrl(key)
    const storedBasename = key.split('/').filter(Boolean).pop() || body.filename || `file-${Date.now()}`

    const doc = await payload.create({
      collection: 'media',
      user,
      overrideAccess: false,
      context: { skipB2Upload: true },
      data: {
        alt: body.alt || body.filename || storedBasename,
        src: canonicalSrc,
        storageProvider: 'backblaze',
        b2Folder: key.startsWith('extra/') ? 'extra' : folder,
        b2Key: key,
        b2Filename: body.filename || storedBasename,
        b2MimeType: body.mimeType || 'application/octet-stream',
        b2Size: body.filesize ?? 0,
        filename: storedBasename,
        mimeType: body.mimeType || 'application/octet-stream',
        filesize: body.filesize ?? 0,
        ...(typeof body.width === 'number' ? { width: body.width } : {}),
        ...(typeof body.height === 'number' ? { height: body.height } : {}),
      },
    })

    const signedUrl = await generateSignedUrl(getBucketName(), key)

    return NextResponse.json({
      doc,
      b2Key: key,
      src: canonicalSrc,
      folder: key.startsWith('extra/') ? 'extra' : folder,
      signedUrl,
      message: 'Media metadata saved and linked to Backblaze B2.',
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to save media record'
    console.error('[media/complete POST]', err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
