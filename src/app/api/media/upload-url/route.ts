import { NextResponse, type NextRequest } from 'next/server'
import { createPresignedUpload } from '@/lib/b2'
import { getRequestUser, requireB2ConfiguredResponse } from '@/lib/b2/routeHelpers'

/**
 * POST /api/media/upload-url
 * Body: { filename: string, mimeType: string, folder?: 'uploads' | 'extra', expiresIn?: number }
 *
 * Generates a pre-signed PUT URL using `s3Utils.generateSignedUploadUrl` + `b2Controller`
 * so the browser can upload directly to Backblaze B2 via signed URL before calling
 * `POST /api/media/complete` to record the `src` path in PostgreSQL.
 */
export async function POST(req: NextRequest) {
  const notConfigured = requireB2ConfiguredResponse()
  if (notConfigured) return notConfigured

  try {
    const { user } = await getRequestUser(req)
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
    }

    const body = (await req.json().catch(() => null)) as {
      filename?: string
      mimeType?: string
      folder?: string
      expiresIn?: number
    } | null

    if (!body?.filename) {
      return NextResponse.json({ error: 'filename is required' }, { status: 400 })
    }

    const presigned = await createPresignedUpload({
      filename: body.filename,
      mimeType: body.mimeType || 'application/octet-stream',
      folder: body.folder || null,
      expiresIn: body.expiresIn,
    })

    return NextResponse.json({
      ...presigned,
      method: 'PUT',
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to create signed upload URL'
    console.error('[media/upload-url POST]', err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
