import type { Metadata } from 'next'
import { headers as getHeaders } from 'next/headers'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { redirect } from 'next/navigation'
import React from 'react'

import { PlannersListClient } from './PlannersListClient'

export const metadata: Metadata = {
  title: 'All Planners — ToggleDawn',
  description: 'View and manage all your tactical planners across projects and missions.',
}

export default async function PlannersPage() {
  const payload = await getPayload({ config: configPromise })
  const headers = await getHeaders()

  let user = null
  try {
    const authResult = await payload.auth({ headers })
    user = authResult.user || null
  } catch {
    user = null
  }
  if (!user) redirect('/login')

  const [plannersRes, missionsRes, projectsRes] = await Promise.all([
    payload.find({ collection: 'planners', limit: 500, depth: 1, sort: '-updatedAt' }),
    payload.find({ collection: 'missions', limit: 500, depth: 0, sort: 'title' }),
    payload.find({ collection: 'projects', limit: 500, depth: 0, sort: 'title' }),
  ])

  const isGoogleConnected = (user as any).authProvider === 'google'

  const serializedPlanners = (plannersRes.docs || []).map((p: any) => ({
    id: p.id,
    title: p.title,
    slug: p.slug || null,
    description: p.description || null,
    planTypes: p.planTypes || [],
    status: p.status || 'draft',
    color: p.color || '#00f0ff',
    tags: p.tags || [],
    category: p.category || [],
    sortOrder: p.sortOrder || 0,
    mission:
      p.mission && typeof p.mission === 'object'
        ? { id: p.mission.id, title: p.mission.title, slug: p.mission.slug || null }
        : null,
    project:
      p.project && typeof p.project === 'object'
        ? { id: p.project.id, title: p.project.title, slug: p.project.slug || null, color: p.project.color || null }
        : null,
    updatedAt: p.updatedAt,
    createdAt: p.createdAt,
  }))

  return (
    <PlannersListClient
      planners={serializedPlanners}
      missions={(missionsRes.docs || []).map((m: any) => ({
        id: m.id,
        title: m.title,
        slug: m.slug || null,
      }))}
      projects={(projectsRes.docs || []).map((p: any) => ({
        id: p.id,
        title: p.title,
        slug: p.slug || null,
        color: p.color || null,
      }))}
      isGoogleConnected={isGoogleConnected}
    />
  )
}
