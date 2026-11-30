import type { Metadata } from 'next'

import configPromise from '@payload-config'
import { getPayload } from 'payload'
import React, { cache } from 'react'
import { draftMode, headers as getHeaders } from 'next/headers'
import { notFound } from 'next/navigation'

import { generateMeta } from '@/utilities/generateMeta'
import { ChapterContentView } from '@/components/Chapter/ChapterContentView'
import { canManageChapterDoc, getFlashCardExcerpt } from '@/components/Chapter/chapterUtils'
import type { ChapterNoteItem } from '@/components/Chapter/ChapterNotesList'
import type { ChapterFlashCardItem } from '@/components/Chapter/ChapterFlashCardsList'

type Args = {
  params: Promise<{ bookSlug: string; chapterSlug: string }>
  searchParams?: Promise<{ view?: string }>
}

/**
 * Single Chapter page — /books/{bookSlug}/{chapterSlug}
 * Shows chapter details and toggles between its Notes and Flash Cards components.
 */
export default async function ChapterPage({
  params: paramsPromise,
  searchParams: searchParamsPromise,
}: Args) {
  const [{ bookSlug, chapterSlug }, resolvedSearchParams] = await Promise.all([
    paramsPromise,
    searchParamsPromise ?? Promise.resolve(undefined),
  ])
  const initialView = resolvedSearchParams?.view === 'flash-cards' ? 'flash-cards' : 'notes'
  const decodedBookSlug = decodeURIComponent(bookSlug)
  const decodedChapterSlug = decodeURIComponent(chapterSlug)

  const { book, chapter } = await queryChapterBySlug({
    bookSlug: decodedBookSlug,
    chapterSlug: decodedChapterSlug,
  })

  if (!book || !chapter) return notFound()

  const payload = await getPayload({ config: configPromise })
  const headers = await getHeaders()

  let user = null
  try {
    const authResult = await payload.auth({ headers })
    user = authResult.user || null
  } catch {
    user = null
  }

  // Fetch notes for this chapter
  const notes = await payload.find({
    collection: 'notes',
    draft: false,
    overrideAccess: false,
    user: user || undefined,
    where: {
      chapter: { equals: chapter.id },
      _status: { equals: 'published' },
    },
    sort: 'sortOrder',
    limit: 200,
    select: {
      title: true,
      slug: true,
      noteType: true,
      isCompleted: true,
      sortOrder: true,
      owner: true,
    },
  })

  // Fetch related flash cards for this chapter (respecting ownOnly access control)
  let serializedFlashCards: ChapterFlashCardItem[] = []
  if (user) {
    try {
      const flashCardsRes = await payload.find({
        collection: 'flash-cards',
        overrideAccess: false,
        user,
        where: {
          chapter: { equals: chapter.id },
        },
        sort: 'sortOrder',
        limit: 200,
        depth: 1,
        select: {
          title: true,
          slug: true,
          contentType: true,
          textContent: true,
          image: true,
          pdf: true,
          sortOrder: true,
          owner: true,
        },
      })

      serializedFlashCards = (flashCardsRes.docs || []).map((fc) => {
        const contentType = (fc.contentType as ChapterFlashCardItem['contentType']) || 'text'
        const image =
          fc.image && typeof fc.image === 'object'
            ? { url: fc.image.url ?? null, alt: fc.image.alt ?? null }
            : null
        const pdf =
          fc.pdf && typeof fc.pdf === 'object'
            ? { url: fc.pdf.url ?? null, filename: fc.pdf.filename ?? null }
            : null

        return {
          id: fc.id,
          title: fc.title,
          slug: fc.slug || String(fc.id),
          contentType,
          excerpt: getFlashCardExcerpt({
            contentType,
            textContent: fc.textContent,
            image,
            pdf,
          }),
          canDelete: canManageChapterDoc(user, fc.owner),
        }
      })
    } catch {
      serializedFlashCards = []
    }
  }

  const serializedNotes: ChapterNoteItem[] = (notes.docs || []).map((n) => ({
    id: n.id,
    title: n.title,
    slug: n.slug ?? null,
    noteType: n.noteType ?? null,
    isCompleted: n.isCompleted ?? null,
    canDelete: canManageChapterDoc(user, n.owner),
  }))

  return (
    <ChapterContentView
      bookTitle={book.title}
      bookSlug={decodedBookSlug}
      chapterTitle={chapter.title}
      chapterSlug={decodedChapterSlug}
      chapterDescription={chapter.description}
      notes={serializedNotes}
      flashCards={serializedFlashCards}
      initialView={initialView}
    />
  )
}

export async function generateStaticParams() {
  const payload = await getPayload({ config: configPromise })

  const chapters = await payload.find({
    collection: 'chapters',
    draft: false,
    limit: 1000,
    overrideAccess: false,
    pagination: false,
    depth: 1,
    select: { slug: true, book: true },
  })

  return (
    chapters.docs
      ?.filter((doc) => typeof doc.book === 'object' && doc.book?.slug)
      .map((doc) => ({
        bookSlug: (doc.book as any).slug,
        chapterSlug: doc.slug,
      })) || []
  )
}

export async function generateMetadata({ params: paramsPromise }: Args): Promise<Metadata> {
  const { bookSlug, chapterSlug } = await paramsPromise
  const { chapter } = await queryChapterBySlug({
    bookSlug: decodeURIComponent(bookSlug),
    chapterSlug: decodeURIComponent(chapterSlug),
  })
  return generateMeta({ doc: chapter })
}

const queryChapterBySlug = cache(
  async ({ bookSlug, chapterSlug }: { bookSlug: string; chapterSlug: string }) => {
    const { isEnabled: draft } = await draftMode()
    const payload = await getPayload({ config: configPromise })

    // First find the book
    const bookResult = await payload.find({
      collection: 'books',
      draft,
      limit: 1,
      pagination: false,
      overrideAccess: draft,
      where: { slug: { equals: bookSlug } },
      select: { id: true, title: true, slug: true },
    })

    const book = bookResult.docs?.[0] || null
    if (!book) return { book: null, chapter: null }

    // Then find the chapter within that book
    const chapterResult = await payload.find({
      collection: 'chapters',
      draft,
      limit: 1,
      pagination: false,
      overrideAccess: draft,
      where: {
        slug: { equals: chapterSlug },
        book: { equals: book.id },
      },
    })

    return {
      book,
      chapter: chapterResult.docs?.[0] || null,
    }
  },
)
