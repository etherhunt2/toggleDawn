import React from 'react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import {
  buildMissionDetailMetadata,
  getMissionDetailPageData,
} from '@/lib/missionDetailServer'
import { MissionEditPageClient } from '../../../mission/[slug]/edit/MissionEditPageClient'

export const dynamic = 'force-dynamic'

interface PageProps {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  return buildMissionDetailMetadata(slug, 'Edit Mission')
}

export default async function LegacyMissionEditPage({ params }: PageProps) {
  const { slug } = await params
  const data = await getMissionDetailPageData(slug)

  if (!data) {
    notFound()
  }

  return <MissionEditPageClient data={data} />
}
