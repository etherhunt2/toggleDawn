'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { RichText } from '@payloadcms/richtext-lexical/react'
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileText,
  FileType2,
  Image as ImageIcon,
} from 'lucide-react'
import { textToLexicalJson } from '@/components/Planner/plannerTypes'
import { B2FileUploader } from '@/components/Media/B2FileUploader'
import { useResolvedMediaUrl } from '@/utilities/b2Media'
import { DetailTopActionsBar, type DetailBreadcrumbItem } from './DetailTopActionsBar'
import { extractLexicalPlainText, hasRichLexicalBlocks } from './chapterUtils'

export interface SerializedMediaAttachment {
  id?: number | string | null
  url?: string | null
  src?: string | null
  b2Key?: string | null
  b2Folder?: string | null
  storageProvider?: string | null
  mimeType?: string | null
  alt?: string | null
  filename?: string | null
}

export interface SerializedFlashCardDetail {
  id: number | string
  title: string
  slug: string
  contentType: 'text' | 'image' | 'pdf'
  textContent?: React.ComponentProps<typeof RichText>['data'] | null
  image?: SerializedMediaAttachment | null
  pdf?: SerializedMediaAttachment | null
  sortOrder?: number | null
  updatedAt?: string | null
  book?: { title: string; slug: string } | null
  chapter?: { title: string; slug: string } | null
}

interface FlashCardDetailClientProps {
  initialCard: SerializedFlashCardDetail
  canEdit: boolean
  routeContext: 'chapter' | 'standalone'
}

const TYPE_LABEL_MAP: Record<SerializedFlashCardDetail['contentType'], string> = {
  text: 'Text',
  image: 'Image',
  pdf: 'PDF',
}

export const FlashCardDetailClient: React.FC<FlashCardDetailClientProps> = ({
  initialCard,
  canEdit,
  routeContext,
}) => {
  const router = useRouter()
  const [card, setCard] = useState<SerializedFlashCardDetail>(initialCard)
  const [isEditing, setIsEditing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saveMessage, setSaveMessage] = useState<string | null>(null)

  const [titleDraft, setTitleDraft] = useState(initialCard.title)
  const [contentTypeDraft, setContentTypeDraft] = useState<SerializedFlashCardDetail['contentType']>(
    initialCard.contentType,
  )
  const [sortOrderDraft, setSortOrderDraft] = useState<string>(
    initialCard.sortOrder !== null && initialCard.sortOrder !== undefined
      ? String(initialCard.sortOrder)
      : '0',
  )
  const [textDraft, setTextDraft] = useState(() => extractLexicalPlainText(initialCard.textContent))
  const [imageMediaDraft, setImageMediaDraft] = useState<SerializedMediaAttachment | null>(
    initialCard.image ?? null,
  )
  const [pdfMediaDraft, setPdfMediaDraft] = useState<SerializedMediaAttachment | null>(
    initialCard.pdf ?? null,
  )

  const { resolvedUrl: resolvedImageUrl, isLoading: loadingImage } = useResolvedMediaUrl(
    card.contentType === 'image' ? card.image : null,
    'uploads',
  )
  const { resolvedUrl: resolvedPdfUrl, isLoading: loadingPdf } = useResolvedMediaUrl(
    card.contentType === 'pdf' ? card.pdf : null,
    'extra',
  )

  const hasComplexBlocks = hasRichLexicalBlocks(card.textContent)

  const syncDraftsFromCard = () => {
    setTitleDraft(card.title)
    setContentTypeDraft(card.contentType)
    setSortOrderDraft(
      card.sortOrder !== null && card.sortOrder !== undefined ? String(card.sortOrder) : '0',
    )
    setTextDraft(extractLexicalPlainText(card.textContent))
    setImageMediaDraft(card.image ?? null)
    setPdfMediaDraft(card.pdf ?? null)
  }

  const handleStartEdit = () => {
    syncDraftsFromCard()
    setError(null)
    setSaveMessage(null)
    setIsEditing(true)
  }

  const handleCancelEdit = () => {
    syncDraftsFromCard()
    setError(null)
    setIsEditing(false)
  }

  const handleSaveEdit = async () => {
    const trimmedTitle = titleDraft.trim()
    if (!trimmedTitle) {
      setError('Title is required.')
      return
    }

    setIsSaving(true)
    setError(null)
    setSaveMessage(null)

    try {
      const parsedOrder = Number(sortOrderDraft)
      const nextSortOrder = Number.isFinite(parsedOrder) ? parsedOrder : 0

      const payload: Record<string, unknown> = {
        title: trimmedTitle,
        slug: card.slug,
        generateSlug: false,
        contentType: contentTypeDraft,
        sortOrder: nextSortOrder,
      }

      if (contentTypeDraft === 'text') {
        payload.textContent = textToLexicalJson(textDraft)
      } else if (contentTypeDraft === 'image' && imageMediaDraft?.id) {
        payload.image = imageMediaDraft.id
      } else if (contentTypeDraft === 'pdf' && pdfMediaDraft?.id) {
        payload.pdf = pdfMediaDraft.id
      }

      const response = await fetch(`/api/flash-cards/${card.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      })

      const data = await response.json().catch(() => null)
      if (!response.ok) {
        const message =
          data?.errors?.[0]?.message || data?.message || 'Failed to save flash card'
        throw new Error(message)
      }

      const updatedDoc = data?.doc || data
      const nextSlug = updatedDoc?.slug || card.slug

      setCard((prev) => ({
        ...prev,
        title: updatedDoc?.title ?? trimmedTitle,
        slug: nextSlug,
        contentType: updatedDoc?.contentType ?? contentTypeDraft,
        sortOrder: updatedDoc?.sortOrder ?? nextSortOrder,
        textContent:
          updatedDoc?.textContent ??
          (contentTypeDraft === 'text'
            ? (payload.textContent as SerializedFlashCardDetail['textContent'])
            : prev.textContent),
        image:
          contentTypeDraft === 'image'
            ? imageMediaDraft || prev.image
            : prev.image,
        pdf:
          contentTypeDraft === 'pdf'
            ? pdfMediaDraft || prev.pdf
            : prev.pdf,
        updatedAt: updatedDoc?.updatedAt ?? new Date().toISOString(),
      }))

      setIsEditing(false)
      setSaveMessage('Flash card updated.')

      if (nextSlug !== card.slug) {
        if (routeContext === 'chapter' && card.book?.slug && card.chapter?.slug) {
          router.replace(
            `/books/${encodeURIComponent(card.book.slug)}/${encodeURIComponent(card.chapter.slug)}/flash-cards/${encodeURIComponent(nextSlug)}`,
          )
        } else {
          router.replace(`/flash-cards/${encodeURIComponent(nextSlug)}`)
        }
      } else {
        router.refresh()
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save flash card')
    } finally {
      setIsSaving(false)
    }
  }

  const breadcrumbs: DetailBreadcrumbItem[] =
    card.book && card.chapter
      ? [
          { label: 'Books', href: '/books' },
          { label: card.book.title, href: `/books/${encodeURIComponent(card.book.slug)}` },
          {
            label: card.chapter.title,
            href: `/books/${encodeURIComponent(card.book.slug)}/${encodeURIComponent(card.chapter.slug)}?view=flash-cards`,
          },
          { label: card.title },
        ]
      : [
          { label: 'Flash Cards', href: '/flash-cards' },
          { label: card.title },
        ]

  const backHref =
    card.book && card.chapter
      ? `/books/${encodeURIComponent(card.book.slug)}/${encodeURIComponent(card.chapter.slug)}?view=flash-cards`
      : '/flash-cards'

  const backLabel = card.chapter ? `Back to ${card.chapter.title}` : 'Back to Flash Cards'

  return (
    <main className="pt-16 pb-32 sm:pb-36">
      <article className="container py-12 max-w-3xl mx-auto">
        <DetailTopActionsBar
          breadcrumbs={breadcrumbs}
          backHref={backHref}
          backLabel={backLabel}
          canEdit={canEdit}
          isEditing={isEditing}
          isSaving={isSaving}
          editLabel="Edit"
          onStartEdit={handleStartEdit}
          onCancelEdit={handleCancelEdit}
          onSaveEdit={handleSaveEdit}
        />

        {saveMessage && (
          <div className="mb-6 flex items-center gap-2 rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{saveMessage}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-6 flex items-center gap-2 rounded-xl border border-red-200 dark:border-red-800/60 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-sm text-red-700 dark:text-red-300"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {isEditing ? (
          <div className="rounded-2xl border border-slate-200 dark:border-border bg-white dark:bg-card/80 p-6 sm:p-8 shadow-sm dark:shadow-none space-y-5">
            <div>
              <label
                htmlFor="fc-edit-title"
                className="block text-sm font-medium text-slate-800 dark:text-foreground mb-1.5"
              >
                Title
              </label>
              <input
                id="fc-edit-title"
                type="text"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-border bg-white dark:bg-background text-slate-900 dark:text-foreground focus:outline-none focus:ring-2 focus:ring-sky-500 dark:focus:ring-primary"
                placeholder="Flash card title"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="fc-edit-type"
                  className="block text-sm font-medium text-slate-800 dark:text-foreground mb-1.5"
                >
                  Content Type
                </label>
                <select
                  id="fc-edit-type"
                  value={contentTypeDraft}
                  onChange={(e) =>
                    setContentTypeDraft(e.target.value as SerializedFlashCardDetail['contentType'])
                  }
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-border bg-white dark:bg-background text-slate-900 dark:text-foreground focus:outline-none focus:ring-2 focus:ring-sky-500 dark:focus:ring-primary"
                >
                  <option value="text">Text</option>
                  <option value="image">Image</option>
                  <option value="pdf">PDF</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="fc-edit-order"
                  className="block text-sm font-medium text-slate-800 dark:text-foreground mb-1.5"
                >
                  Sort Order
                </label>
                <input
                  id="fc-edit-order"
                  type="number"
                  value={sortOrderDraft}
                  onChange={(e) => setSortOrderDraft(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-border bg-white dark:bg-background text-slate-900 dark:text-foreground focus:outline-none focus:ring-2 focus:ring-sky-500 dark:focus:ring-primary"
                />
              </div>
            </div>

            {contentTypeDraft === 'text' ? (
              <div>
                <label
                  htmlFor="fc-edit-text"
                  className="block text-sm font-medium text-slate-800 dark:text-foreground mb-1.5"
                >
                  Flash Card Content
                </label>
                {hasComplexBlocks && (
                  <p className="mb-2 text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 rounded-lg px-3 py-2">
                    Note: This card contains specialized rich-text blocks. Saving plain text will convert the body into standard paragraphs.
                  </p>
                )}
                <textarea
                  id="fc-edit-text"
                  rows={8}
                  value={textDraft}
                  onChange={(e) => setTextDraft(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-border bg-white dark:bg-background text-slate-900 dark:text-foreground focus:outline-none focus:ring-2 focus:ring-sky-500 dark:focus:ring-primary font-sans text-sm leading-relaxed"
                  placeholder="Write flash card study text..."
                />
              </div>
            ) : contentTypeDraft === 'image' ? (
              <div className="space-y-3">
                {imageMediaDraft?.filename && (
                  <p className="text-xs font-data text-slate-600 dark:text-slate-400">
                    Current attached image: <strong>{imageMediaDraft.filename}</strong>
                  </p>
                )}
                <B2FileUploader
                  accept="image/*"
                  folder="uploads"
                  altText={titleDraft || card.title}
                  label="Upload New Flash Card Image (Backblaze B2 Signed URL)"
                  onUploadComplete={(uploaded) => {
                    setImageMediaDraft({
                      id: uploaded.mediaId,
                      url: uploaded.signedUrl,
                      src: uploaded.src,
                      b2Key: uploaded.b2Key,
                      b2Folder: uploaded.folder || 'uploads',
                      storageProvider: 'backblaze',
                      mimeType: uploaded.mimeType,
                      filename: uploaded.filename,
                      alt: titleDraft || card.title,
                    })
                  }}
                />
              </div>
            ) : (
              <div className="space-y-3">
                {pdfMediaDraft?.filename && (
                  <p className="text-xs font-data text-slate-600 dark:text-slate-400">
                    Current attached PDF: <strong>{pdfMediaDraft.filename}</strong>
                  </p>
                )}
                <B2FileUploader
                  accept=".pdf,application/pdf"
                  folder="extra"
                  altText={titleDraft || card.title}
                  label="Upload New Flash Card PDF (Backblaze B2 Signed URL)"
                  onUploadComplete={(uploaded) => {
                    setPdfMediaDraft({
                      id: uploaded.mediaId,
                      url: uploaded.signedUrl,
                      src: uploaded.src,
                      b2Key: uploaded.b2Key,
                      b2Folder: uploaded.folder || 'extra',
                      storageProvider: 'backblaze',
                      mimeType: uploaded.mimeType,
                      filename: uploaded.filename,
                    })
                  }}
                />
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2 flex-wrap mb-4">
              <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-wider px-2.5 py-1 rounded-md bg-slate-100 dark:bg-muted text-slate-700 dark:text-muted-foreground border border-slate-200 dark:border-border font-medium">
                {card.contentType === 'image' ? (
                  <ImageIcon className="w-3.5 h-3.5" />
                ) : card.contentType === 'pdf' ? (
                  <FileType2 className="w-3.5 h-3.5" />
                ) : (
                  <FileText className="w-3.5 h-3.5" />
                )}
                {TYPE_LABEL_MAP[card.contentType] || card.contentType} Flash Card
              </span>

              {card.chapter && card.book && (
                <Link
                  href={`/books/${encodeURIComponent(card.book.slug)}/${encodeURIComponent(card.chapter.slug)}?view=flash-cards`}
                  className="text-xs px-2.5 py-1 rounded-md bg-sky-50 dark:bg-primary/10 text-sky-700 dark:text-primary border border-sky-200 dark:border-primary/30 hover:underline"
                >
                  {card.chapter.title}
                </Link>
              )}
            </div>

            <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-foreground mb-8">
              {card.title}
            </h1>

            <div className="rounded-2xl border border-slate-200 dark:border-border bg-white/95 dark:bg-card/80 p-6 sm:p-8 shadow-sm dark:shadow-none">
              {card.contentType === 'text' && card.textContent && (
                <div className="prose prose-slate prose-lg dark:prose-invert max-w-none">
                  <RichText data={card.textContent} />
                </div>
              )}

              {card.contentType === 'text' && !card.textContent && (
                <p className="text-slate-500 dark:text-muted-foreground">
                  No text content recorded for this flash card.
                </p>
              )}

              {card.contentType === 'image' && (
                <div className="space-y-4">
                  {loadingImage ? (
                    <div className="h-64 rounded-xl animate-pulse bg-slate-200 dark:bg-white/10" />
                  ) : resolvedImageUrl ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={resolvedImageUrl}
                        alt={card.image?.alt || card.title}
                        className="w-full h-auto max-h-[600px] object-contain rounded-xl border border-slate-200 dark:border-border bg-slate-50 dark:bg-black/30"
                      />
                      {card.image?.alt && (
                        <p className="text-sm text-slate-600 dark:text-muted-foreground">
                          {card.image.alt}
                        </p>
                      )}
                      <a
                        href={resolvedImageUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-sky-700 dark:text-primary hover:underline"
                      >
                        <ExternalLink className="w-4 h-4" />
                        Open full image
                      </a>
                    </>
                  ) : (
                    <p className="text-slate-500 dark:text-muted-foreground">
                      Image attachment unavailable.
                    </p>
                  )}
                </div>
              )}

              {card.contentType === 'pdf' && (
                <div className="space-y-4">
                  {loadingPdf ? (
                    <div className="h-[540px] rounded-xl animate-pulse bg-slate-200 dark:bg-white/10" />
                  ) : resolvedPdfUrl ? (
                    <>
                      <div className="flex items-center justify-between gap-4 flex-wrap">
                        <span className="text-sm font-medium text-slate-700 dark:text-foreground">
                          {card.pdf?.filename || 'Attached PDF'}
                        </span>
                        <a
                          href={resolvedPdfUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium bg-sky-50 dark:bg-primary/15 text-sky-700 dark:text-primary border border-sky-200 dark:border-primary/30 hover:bg-sky-100 dark:hover:bg-primary/25 transition-colors"
                        >
                          <ExternalLink className="w-4 h-4" />
                          Open PDF
                        </a>
                      </div>
                      <iframe
                        src={resolvedPdfUrl}
                        title={card.title}
                        className="w-full h-[540px] rounded-xl border border-slate-200 dark:border-border bg-slate-50 dark:bg-black/30"
                      />
                    </>
                  ) : (
                    <p className="text-slate-500 dark:text-muted-foreground">
                      PDF attachment unavailable.
                    </p>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </article>
    </main>
  )
}
