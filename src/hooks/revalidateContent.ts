import type { CollectionAfterChangeHook, CollectionAfterDeleteHook, PayloadRequest } from 'payload'

import { revalidatePath, revalidateTag } from 'next/cache'

function extractRelationId(value: unknown): string | number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.length > 0) return value
  if (value && typeof value === 'object' && 'id' in value) {
    return extractRelationId((value as { id?: unknown }).id)
  }
  return null
}

async function resolveBookSlug(bookValue: unknown, req: PayloadRequest): Promise<string | null> {
  if (bookValue && typeof bookValue === 'object' && 'slug' in bookValue) {
    const slug = (bookValue as { slug?: unknown }).slug
    if (typeof slug === 'string' && slug.length > 0) return slug
  }

  const bookId = extractRelationId(bookValue)
  if (bookId === null) return null

  const book = await req.payload.findByID({
    collection: 'books',
    id: bookId,
    depth: 0,
    disableErrors: true,
    select: { slug: true },
  })
  return book?.slug || null
}

async function resolveNoteHierarchySlugs(
  chapterValue: unknown,
  req: PayloadRequest,
): Promise<{ chapterSlug: string; bookSlug: string } | null> {
  let chapterSlug: string | null = null
  let bookValue: unknown = null

  if (chapterValue && typeof chapterValue === 'object') {
    const obj = chapterValue as { slug?: unknown; book?: unknown }
    if (typeof obj.slug === 'string' && obj.slug.length > 0) {
      chapterSlug = obj.slug
    }
    bookValue = obj.book
  }

  // Only pass standalone read queries (never bind write req.transactionID) so lookups cannot abort mutations.
  if (!chapterSlug || (!extractRelationId(bookValue) && !(bookValue && typeof bookValue === 'object' && 'slug' in bookValue))) {
    const chapterId = extractRelationId(chapterValue)
    if (chapterId === null) return null

    const chapter = await req.payload.findByID({
      collection: 'chapters',
      id: chapterId,
      depth: 1,
      disableErrors: true,
      select: { slug: true, book: true },
    })
    chapterSlug = chapter?.slug || null
    bookValue = chapter?.book
  }

  if (!chapterSlug) return null

  const bookSlug = await resolveBookSlug(bookValue, req)
  if (!bookSlug) return null

  return { chapterSlug, bookSlug }
}

/**
 * Revalidates Next.js cached pages for Books, Chapters, and Notes
 * after content changes. Builds the correct SEO silo path.
 */
export const revalidateContent: CollectionAfterChangeHook = async ({
  doc,
  collection,
  req,
  context,
}) => {
  if (context.skipRevalidate || context.disableRevalidate) return doc

  const slug = collection?.slug

  try {
    req.payload.logger.info(`Revalidating ${slug}: ${doc.slug || doc.id}`)

    // Revalidate the collection tag for list pages
    revalidateTag(slug, 'max')

    if (slug === 'books' && doc.slug) {
      revalidatePath(`/books/${doc.slug}`)
    }

    if (slug === 'chapters' && doc.slug && doc.book) {
      const bookSlug = await resolveBookSlug(doc.book, req)
      if (bookSlug) {
        revalidatePath(`/books/${bookSlug}/${doc.slug}`)
        revalidatePath(`/books/${bookSlug}`)
      }
    }

    if (slug === 'notes' && doc.slug && doc.chapter) {
      const hierarchy = await resolveNoteHierarchySlugs(doc.chapter, req)
      if (hierarchy) {
        revalidatePath(`/books/${hierarchy.bookSlug}/${hierarchy.chapterSlug}/${doc.slug}`)
        revalidatePath(`/books/${hierarchy.bookSlug}/${hierarchy.chapterSlug}`)
      }
    }
  } catch (_e) {
    // Ignore cache revalidation errors outside of request context (e.g. CLI seeding)
  }

  return doc
}

/**
 * Revalidate on deletion of SEO content.
 */
export const revalidateContentDelete: CollectionAfterDeleteHook = async ({
  doc,
  collection,
  req,
}) => {
  const slug = collection?.slug
  try {
    req.payload.logger.info(`Revalidating after delete: ${slug}`)
    revalidateTag(slug, 'max')
  } catch (_e) {
    // Ignore cache revalidation errors outside of request context
  }
  return doc
}
