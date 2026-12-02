'use client'

import React from 'react'
import Link from 'next/link'
import { FileText, FileType2, Image as ImageIcon, Layers } from 'lucide-react'
import { ChapterDeleteButton } from './ChapterDeleteButton'

export interface ChapterFlashCardItem {
  id: number | string
  title: string
  slug: string
  contentType: 'text' | 'image' | 'pdf'
  excerpt: string
  canDelete?: boolean
}

interface ChapterFlashCardsListProps {
  bookSlug: string
  chapterSlug: string
  chapterTitle: string
  flashCards: ChapterFlashCardItem[]
  onDeleted?: (id: number | string) => void
}

const CONTENT_TYPE_META: Record<
  ChapterFlashCardItem['contentType'],
  { label: string; icon: React.ComponentType<{ className?: string }> }
> = {
  text: { label: 'Text', icon: FileText },
  image: { label: 'Image', icon: ImageIcon },
  pdf: { label: 'PDF', icon: FileType2 },
}

export const ChapterFlashCardsList: React.FC<ChapterFlashCardsListProps> = ({
  bookSlug,
  chapterSlug,
  chapterTitle,
  flashCards,
  onDeleted,
}) => {
  if (flashCards.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-border bg-white/90 dark:bg-card/70 p-8 text-center">
        <Layers className="w-8 h-8 text-slate-400 dark:text-muted-foreground mx-auto mb-3" />
        <p className="text-slate-700 dark:text-foreground font-medium mb-1">
          No flash cards for &ldquo;{chapterTitle}&rdquo; yet
        </p>
        <p className="text-sm text-slate-500 dark:text-muted-foreground mb-4">
          Create flash cards linked to this chapter in Flash Cards to review them here.
        </p>
        <Link
          href="/flash-cards"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-sky-600 text-white hover:bg-sky-700 dark:bg-primary dark:text-primary-foreground dark:hover:bg-primary/90 transition-colors"
        >
          Open Flash Cards
        </Link>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 gap-4">
      {flashCards.map((card, index) => {
        const meta = CONTENT_TYPE_META[card.contentType] || CONTENT_TYPE_META.text
        const Icon = meta.icon
        const detailHref = `/books/${encodeURIComponent(bookSlug)}/${encodeURIComponent(chapterSlug)}/flash-cards/${encodeURIComponent(card.slug)}`

        return (
          <div
            key={card.id}
            className="min-w-0 overflow-hidden flex items-center justify-between gap-3 sm:gap-4 p-4 rounded-xl border border-slate-200 dark:border-border bg-white/90 dark:bg-card/70 hover:border-sky-500 dark:hover:border-primary shadow-xs hover:shadow-md dark:shadow-none transition-all group"
          >
            <Link href={detailHref} className="flex-1 min-w-0 flex items-start gap-4">
              <span className="text-2xl font-bold text-slate-400 dark:text-muted-foreground group-hover:text-sky-600 dark:group-hover:text-primary w-10 text-center shrink-0 pt-0.5 transition-colors">
                {index + 1}
              </span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-lg font-medium text-slate-900 dark:text-foreground group-hover:text-sky-700 dark:group-hover:text-primary transition-colors truncate">
                    {card.title}
                  </h3>
                  <span className="inline-flex items-center gap-1 text-xs uppercase tracking-wider px-2 py-0.5 rounded bg-slate-100 dark:bg-muted text-slate-600 dark:text-muted-foreground border border-slate-200 dark:border-border shrink-0">
                    <Icon className="w-3 h-3" />
                    {meta.label}
                  </span>
                </div>
                {card.excerpt && (
                  <p className="text-sm text-slate-600 dark:text-muted-foreground mt-1.5 break-words">
                    {card.excerpt}
                  </p>
                )}
              </div>
            </Link>

            {card.canDelete && (
              <ChapterDeleteButton
                endpoint={`/api/flash-cards/${card.id}`}
                itemLabel={card.title}
                itemType="flash card"
                onDeleted={() => onDeleted?.(card.id)}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}
