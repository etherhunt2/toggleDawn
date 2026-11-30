/**
 * DELETE /api/media/delete
 * Body: { key?: string, mediaId?: number | string }
 *
 * Deletes the Payload Media document (if `mediaId` is provided — Payload's `afterDelete` hook
 * automatically cleans up the Backblaze B2 object) or deletes directly from B2 by `key`.
 */
import { NextResponse, type NextRequest } from 'next/server'
import { deleteFromB2, extractB2Key, isB2Configured } from '@/lib/b2'
import { getRequestUser } from '@/lib/b2/routeHelpers'

export async function DELETE(req: NextRequest) {
  try {
    const { payload, user } = await getRequestUser(req)
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
    }

    const body = (await req.json().catch(() => null)) as {
      key?: string
      mediaId?: number | string
    } | null

    if (!body?.key && !body?.mediaId) {
      return NextResponse.json({ error: 'Missing required key or mediaId' }, { status: 400 })
    }

    if (body.mediaId) {
      const deletedDoc = await payload.delete({
        collection: 'media',
        id: body.mediaId,
        user,
        overrideAccess: false,
      })

      return NextResponse.json({
        message: 'Media deleted successfully',
        id: body.mediaId,
        key: (deletedDoc as unknown as { b2Key?: string | null })?.b2Key || body.key || null,
      })
    }

    if (!isB2Configured()) {
      return NextResponse.json({ error: 'Backblaze B2 credentials are not configured' }, { status: 503 })
    }

    const resolvedKey = extractB2Key(body.key!, 'uploads') || body.key!
    await deleteFromB2(resolvedKey)

    return NextResponse.json({
      message: 'File deleted successfully from Backblaze B2',
      key: resolvedKey,
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Delete failed'
    console.error('[media/delete DELETE]', err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
