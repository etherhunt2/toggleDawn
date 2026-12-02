import React from 'react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import {
  buildMissionDetailMetadata,
  getMissionDetailPageData,
} from '@/lib/missionDetailServer'
import { MissionDetailClient } from '../../missions/[slug]/MissionDetailClient'

export const dynamic = 'force-dynamic'

interface PageProps {
  params: Promise<{ slug: string }>
  searchParams?: Promise<{ updated?: string }>
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  return buildMissionDetailMetadata(slug)
}

export default async function SingleMissionPage({ params, searchParams }: PageProps) {
  const [{ slug }, resolvedSearch] = await Promise.all([
    params,
    searchParams ?? Promise.resolve(undefined),
  ])
  const data = await getMissionDetailPageData(slug)

  if (!data) {
    notFound()
  }

  return <MissionDetailClient data={data} justUpdated={resolvedSearch?.updated === '1'} />
}
