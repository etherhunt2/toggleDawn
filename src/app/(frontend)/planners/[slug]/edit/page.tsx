import { headers as getHeaders } from 'next/headers'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { redirect, notFound } from 'next/navigation'
import React from 'react'
import { EditPlannerClient } from './EditPlannerClient'
import { hasGoogleCalendarScope } from '@/lib/googleCalendar'

interface Props {
  params: Promise<{ slug: string }>
}

export default async function EditPlannerPage({ params }: Props) {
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

  // Find planner by slug or numeric ID
  let planner: any = null
  try {
    const res = await payload.find({
      collection: 'planners',
      where: { slug: { equals: decodedSlug } },
      limit: 1,
      depth: 1,
    })
    planner = res.docs?.[0] || null

    if (!planner && !isNaN(Number(decodedSlug))) {
      planner = await payload.findByID({
        collection: 'planners',
        id: Number(decodedSlug),
        depth: 1,
      })
    }
  } catch {
    notFound()
  }
  if (!planner) notFound()

  const [missionsRes, projectsRes] = await Promise.all([
    payload.find({ collection: 'missions', limit: 200, depth: 0, sort: 'title' }),
    payload.find({ collection: 'projects', limit: 200, depth: 0, sort: 'title' }),
  ])

  const canvasData = planner.canvasData || {}
  const isGoogleConnected = user.authProvider === 'google' || Boolean(user.googleId)
  const hasCalendarScope = hasGoogleCalendarScope(user.authData?.scope)

  return (
    <EditPlannerClient
      planner={{
        id: planner.id,
        title: planner.title,
        slug: planner.slug || null,
        description: planner.description || null,
        status: planner.status,
        planTypes: planner.planTypes || [],
        category: planner.category || [],
        tags: planner.tags || [],
        color: planner.color || '#00f0ff',
        canvasData,
        richContent: planner.richContent || null,
        missionId: typeof planner.mission === 'object' ? planner.mission?.id : planner.mission,
        projectId: typeof planner.project === 'object' ? planner.project?.id : planner.project,
      }}
      missions={(missionsRes.docs || []).map((m: any) => ({
        id: m.id,
        title: m.title,
        slug: m.slug || null,
      }))}
      projects={(projectsRes.docs || []).map((p: any) => ({
        id: p.id,
        title: p.title,
        slug: p.slug || null,
      }))}
      isGoogleConnected={isGoogleConnected}
      hasCalendarScope={hasCalendarScope}
    />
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
    const planner = res.docs?.[0]
    if (planner) {
      return { title: `Edit: ${planner.title} — ToggleDawn` }
    }
  } catch {}
  return { title: 'Edit Planner — ToggleDawn' }
}
