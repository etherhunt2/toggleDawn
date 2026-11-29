import { NextRequest, NextResponse } from 'next/server'
import { draftMode } from 'next/headers'
import { getPayload } from 'payload'
import configPromise from '@payload-config'

/**
 * Enables Payload/Next draft preview session for ANY authenticated user (admin or non-admin)
 * who owns the target planner, without exposing PREVIEW_SECRET to client code.
 */
export async function POST(req: NextRequest) {
  try {
    const payload = await getPayload({ config: configPromise })
    const { user } = await payload.auth({ headers: req.headers })

    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
    }

    const body = (await req.json().catch(() => ({}))) as { slug?: string; id?: number }
    const slug = body.slug?.trim()

    if (body.id) {
      const planner = await payload
        .findByID({
          collection: 'planners',
          id: body.id,
          depth: 0,
          user,
          overrideAccess: false,
        })
        .catch(() => null)
      if (!planner) {
        return NextResponse.json({ error: 'Planner not found or forbidden' }, { status: 403 })
      }
    }

    const draft = await draftMode()
    draft.enable()

    return NextResponse.json({
      enabled: true,
      previewUrl: slug ? `/planners/${encodeURIComponent(slug)}/preview` : '/planners',
    })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to enable preview session' },
      { status: 500 },
    )
  }
}
