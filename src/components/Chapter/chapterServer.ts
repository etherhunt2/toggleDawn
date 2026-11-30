import configPromise from '@payload-config'
import { headers as getHeaders } from 'next/headers'
import { getPayload } from 'payload'
import type { Book, Chapter, FlashCard, User } from '@/payload-types'
import type { SerializedFlashCardDetail } from './FlashCardDetailClient'

/**
 * Resolves Payload instance and currently authenticated user from request cookies/headers.
 */
export async function getAuthenticatedChapterContext() {
  const payload = await getPayload({ config: configPromise })
  const headers = await getHeaders()

  let user: User | null = null
  try {
    const authResult = await payload.auth({ headers })
    user = (authResult.user as User | undefined) || null
  } catch {
    user = null
  }

  return { payload, user }
}

/**
 * Serializes a populated FlashCard document for the detail client view.
 */
export function serializeFlashCardDetail(
  fc: FlashCard,
  fallbackBook?: { title: string; slug: string } | null,
  fallbackChapter?: { title: string; slug: string } | null,
): SerializedFlashCardDetail {
  const populatedBook =
    fc.book && typeof fc.book === 'object' ? (fc.book as Book) : null
  const populatedChapter =
    fc.chapter && typeof fc.chapter === 'object' ? (fc.chapter as Chapter) : null

  const bookInfo =
    populatedBook?.slug && populatedBook?.title
      ? { title: populatedBook.title, slug: populatedBook.slug }
      : fallbackBook || null

  const chapterInfo =
    populatedChapter?.slug && populatedChapter?.title
      ? { title: populatedChapter.title, slug: populatedChapter.slug }
      : fallbackChapter || null

  return {
    id: fc.id,
    title: fc.title,
    slug: fc.slug || String(fc.id),
    contentType: (fc.contentType as SerializedFlashCardDetail['contentType']) || 'text',
    textContent: (fc.textContent as SerializedFlashCardDetail['textContent']) ?? null,
    image:
      fc.image && typeof fc.image === 'object'
        ? {
            id: fc.image.id ?? null,
            url: fc.image.url ?? null,
            src: fc.image.src ?? null,
            b2Key: fc.image.b2Key ?? null,
            b2Folder: fc.image.b2Folder ?? null,
            storageProvider: fc.image.storageProvider ?? null,
            mimeType: fc.image.mimeType ?? null,
            alt: fc.image.alt ?? null,
            filename: fc.image.filename ?? null,
          }
        : null,
    pdf:
      fc.pdf && typeof fc.pdf === 'object'
        ? {
            id: fc.pdf.id ?? null,
            url: fc.pdf.url ?? null,
            src: fc.pdf.src ?? null,
            b2Key: fc.pdf.b2Key ?? null,
            b2Folder: fc.pdf.b2Folder ?? null,
            storageProvider: fc.pdf.storageProvider ?? null,
            mimeType: fc.pdf.mimeType ?? null,
            filename: fc.pdf.filename ?? null,
          }
        : null,
    sortOrder: fc.sortOrder ?? null,
    updatedAt: fc.updatedAt ?? null,
    book: bookInfo,
    chapter: chapterInfo,
  }
}
