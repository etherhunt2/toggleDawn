import type { Metadata } from 'next'
import React from 'react'
import { notFound, redirect } from 'next/navigation'
import { FlashCardDetailClient } from '@/components/Chapter/FlashCardDetailClient'
import { canManageChapterDoc } from '@/components/Chapter/chapterUtils'
import {
  getAuthenticatedChapterContext,
  serializeFlashCardDetail,
} from '@/components/Chapter/chapterServer'

type Args = {
  params: Promise<{ flashCardSlug: string }>
}

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Flash Card — ToggleDawn',
    description: 'Detailed flash card view in ToggleDawn.',
  }
}

/**
 * Direct standalone Single Flash Card detail route:
 * /flash-cards/{flashCardSlug}
 */
export default async function StandaloneFlashCardDetailPage({
  params: paramsPromise,
}: Args) {
  const { flashCardSlug } = await paramsPromise
  const decodedFlashCardSlug = decodeURIComponent(flashCardSlug)

  const { payload, user } = await getAuthenticatedChapterContext()

  if (!user) {
    redirect('/login')
  }

  const flashCardResult = await payload.find({
    collection: 'flash-cards',
    overrideAccess: false,
    user,
    limit: 1,
    pagination: false,
    depth: 2,
    where: {
      slug: { equals: decodedFlashCardSlug },
    },
  })

  const flashCard = flashCardResult.docs?.[0] || null
  if (!flashCard) return notFound()

  const serializedCard = serializeFlashCardDetail(flashCard)

  return (
    <FlashCardDetailClient
      key={`${serializedCard.id}:${serializedCard.updatedAt ?? ''}`}
      initialCard={serializedCard}
      canEdit={canManageChapterDoc(user, flashCard.owner)}
      routeContext="standalone"
    />
  )
}
