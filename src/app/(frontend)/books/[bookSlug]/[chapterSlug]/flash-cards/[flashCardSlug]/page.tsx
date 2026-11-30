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
  params: Promise<{ bookSlug: string; chapterSlug: string; flashCardSlug: string }>
}

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Flash Card — ToggleDawn',
    description: 'Detailed flash card view in ToggleDawn.',
  }
}

/**
 * Single Flash Card detail page within a book & chapter silo:
 * /books/{bookSlug}/{chapterSlug}/flash-cards/{flashCardSlug}
 */
export default async function ChapterFlashCardDetailPage({
  params: paramsPromise,
}: Args) {
  const { bookSlug, chapterSlug, flashCardSlug } = await paramsPromise
  const decodedBookSlug = decodeURIComponent(bookSlug)
  const decodedChapterSlug = decodeURIComponent(chapterSlug)
  const decodedFlashCardSlug = decodeURIComponent(flashCardSlug)

  const { payload, user } = await getAuthenticatedChapterContext()

  if (!user) {
    redirect('/login')
  }

  const bookResult = await payload.find({
    collection: 'books',
    limit: 1,
    pagination: false,
    where: { slug: { equals: decodedBookSlug } },
    select: { id: true, title: true, slug: true },
  })
  const book = bookResult.docs?.[0] || null
  if (!book) return notFound()

  const chapterResult = await payload.find({
    collection: 'chapters',
    limit: 1,
    pagination: false,
    where: {
      slug: { equals: decodedChapterSlug },
      book: { equals: book.id },
    },
    select: { id: true, title: true, slug: true },
  })
  const chapter = chapterResult.docs?.[0] || null
  if (!chapter) return notFound()

  const flashCardResult = await payload.find({
    collection: 'flash-cards',
    overrideAccess: false,
    user,
    limit: 1,
    pagination: false,
    depth: 1,
    where: {
      slug: { equals: decodedFlashCardSlug },
      chapter: { equals: chapter.id },
    },
  })

  const flashCard = flashCardResult.docs?.[0] || null
  if (!flashCard) return notFound()

  const serializedCard = serializeFlashCardDetail(
    flashCard,
    { title: book.title, slug: book.slug },
    { title: chapter.title, slug: chapter.slug },
  )

  return (
    <FlashCardDetailClient
      key={`${serializedCard.id}:${serializedCard.updatedAt ?? ''}`}
      initialCard={serializedCard}
      canEdit={canManageChapterDoc(user, flashCard.owner)}
      routeContext="chapter"
    />
  )
}
