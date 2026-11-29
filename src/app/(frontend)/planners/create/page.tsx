import type { Metadata } from 'next'
import { headers as getHeaders } from 'next/headers'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { redirect } from 'next/navigation'
import React from 'react'

import { CreatePlannerClient } from './CreatePlannerClient'
import { hasGoogleCalendarScope } from '@/lib/googleCalendar'

interface Props {
  searchParams: Promise<{ mission?: string; project?: string }>
}

export const metadata: Metadata = {
  title: 'Create Planner — ToggleDawn',
  description: 'Create a new tactical planner with flow charts, checklists, and more.',
}

export default async function CreatePlannerPage({ searchParams }: Props) {
  const params = await searchParams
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

  // Fetch missions and projects for dropdowns
  const [missionsRes, projectsRes] = await Promise.all([
    payload.find({ collection: 'missions', limit: 200, depth: 0, sort: 'title' }),
    payload.find({ collection: 'projects', limit: 200, depth: 0, sort: 'title' }),
  ])

  const isGoogleConnected = user.authProvider === 'google' || Boolean(user.googleId)
  const hasCalendarScope = hasGoogleCalendarScope(user.authData?.scope)

  return (
    <CreatePlannerClient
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
      preSelectedMissionId={params.mission ? Number(params.mission) : undefined}
      preSelectedProjectId={params.project ? Number(params.project) : undefined}
      isGoogleConnected={isGoogleConnected}
      hasCalendarScope={hasCalendarScope}
    />
  )
}
