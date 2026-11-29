import { headers as getHeaders } from 'next/headers'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { redirect, notFound } from 'next/navigation'
import React from 'react'
import { PlannerPreviewClient } from './PlannerPreviewClient'
import { LivePreviewListener } from '@/components/LivePreviewListener'
import { hasGoogleCalendarScope } from '@/lib/googleCalendar'

interface Props {
  params: Promise<{ slug: string }>
}

export default async function PlannerPreviewPage({ params }: Props) {
  const { slug } = await params
  const decodedSlug = decodeURIComponent(slug)

  const payload = await getPayload({ config: configPromise })
  const headers = await getHeaders()

  let user: any = null
  try {
    const authResult = await payload.auth({ headers })
    user = authResult.user || null
  } catch {
    user = null
  }
  if (!user) redirect('/login')

  let planner: any = null
  try {
    const res = await payload.find({
      collection: 'planners',
      where: { slug: { equals: decodedSlug } },
      limit: 1,
      depth: 1,
      user,
      overrideAccess: false,
    })
    planner = res.docs?.[0] || null
    if (!planner && !isNaN(Number(decodedSlug))) {
      planner = await payload.findByID({
        collection: 'planners',
        id: Number(decodedSlug),
        depth: 1,
        user,
        overrideAccess: false,
      })
    }
  } catch {
    notFound()
  }
  if (!planner) notFound()

  return (
    <>
      <LivePreviewListener />
      <PlannerPreviewClient
        planner={{
          id: planner.id,
          title: planner.title,
          slug: planner.slug || null,
          description: planner.description || null,
          status: planner.status,
          color: planner.color || '#00f0ff',
          category: planner.category || [],
          tags: planner.tags || [],
          canvasData: planner.canvasData || {},
          richContent: planner.richContent || null,
          missionId: typeof planner.mission === 'object' ? planner.mission?.id : planner.mission,
          projectId: typeof planner.project === 'object' ? planner.project?.id : planner.project,
        }}
        isGoogleConnected={user.authProvider === 'google' || Boolean(user.googleId)}
        hasCalendarScope={hasGoogleCalendarScope(user.authData?.scope)}
      />
    </>
  )
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params
  try {
    const payload = await getPayload({ config: configPromise })
    const res = await payload.find({
      collection: 'planners',
      where: { slug: { equals: decodeURIComponent(slug) } },
      limit: 1,
      depth: 0,
    })
    const p = res.docs?.[0]
    if (p) return { title: `Preview: ${p.title} — ToggleDawn` }
  } catch {}
  return { title: 'Preview Planner — ToggleDawn' }
}
