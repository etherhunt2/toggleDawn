'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { FileText, Layers } from 'lucide-react'
import { ChapterNotesList, type ChapterNoteItem } from './ChapterNotesList'
import { ChapterFlashCardsList, type ChapterFlashCardItem } from './ChapterFlashCardsList'

interface ChapterContentViewProps {
  bookTitle: string
  bookSlug: string
  chapterTitle: string
  chapterSlug: string
  chapterDescription?: string | null
  notes: ChapterNoteItem[]
  flashCards: ChapterFlashCardItem[]
  initialView?: 'notes' | 'flash-cards'
}

export const ChapterContentView: React.FC<ChapterContentViewProps> = ({
  bookTitle,
  bookSlug,
  chapterTitle,
  chapterSlug,
  chapterDescription,
  notes,
  flashCards,
  initialView = 'notes',
}) => {
  const router = useRouter()
  const [activeView, setActiveView] = useState<'notes' | 'flash-cards'>(initialView)
  const [deletedNoteIds, setDeletedNoteIds] = useState<string[]>([])
  const [deletedFlashCardIds, setDeletedFlashCardIds] = useState<string[]>([])

  const notesList = useMemo(
    () => notes.filter((item) => !deletedNoteIds.includes(String(item.id))),
    [notes, deletedNoteIds],
  )

  const flashCardsList = useMemo(
    () => flashCards.filter((item) => !deletedFlashCardIds.includes(String(item.id))),
    [flashCards, deletedFlashCardIds],
  )

  const handleNoteDeleted = (deletedId: number | string) => {
    setDeletedNoteIds((prev) => [...prev, String(deletedId)])
    router.refresh()
  }

  const handleFlashCardDeleted = (deletedId: number | string) => {
    setDeletedFlashCardIds((prev) => [...prev, String(deletedId)])
    router.refresh()
  }

  return (
    <main className="pt-16 pb-32 sm:pb-36">
      <section className="container py-12">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="mb-6 text-sm text-muted-foreground">
          <Link href="/books" className="hover:underline">
            Books
          </Link>
          <span className="mx-2">/</span>
          <Link href={`/books/${encodeURIComponent(bookSlug)}`} className="hover:underline">
            {bookTitle}
          </Link>
          <span className="mx-2">/</span>
          <span className="font-medium text-foreground">{chapterTitle}</span>
        </nav>

        <h1 className="text-4xl font-bold mb-4 text-slate-900 dark:text-foreground">
          {chapterTitle}
        </h1>

        {chapterDescription && (
          <p className="text-muted-foreground mt-2 mb-8">{chapterDescription}</p>
        )}

        {/* Section Header Row: Dynamic Title (Left) + Toggle Button (Right) */}
        <div className="flex items-center justify-between gap-4 flex-wrap mt-12 mb-6">
          <h2 className="text-2xl font-semibold text-slate-900 dark:text-foreground">
            {activeView === 'notes' ? 'Notes' : 'Flash Cards'}
          </h2>

          <div
            role="tablist"
            aria-label="Toggle between Notes and Flash Cards"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-black/50 border border-slate-200 dark:border-white/10 shadow-xs"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeView === 'notes'}
              onClick={() => setActiveView('notes')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all cursor-pointer ${activeView === 'notes'
                ? 'bg-white dark:bg-[#00f0ff]/15 text-sky-700 dark:text-[#00f0ff] border border-sky-300 dark:border-[#00f0ff]/40 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-transparent'
                }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Notes</span>
              <span
                className={`text-[11px] px-1.5 py-0.2 rounded-full ${activeView === 'notes'
                  ? 'bg-sky-100 dark:bg-[#00f0ff]/20 text-sky-800 dark:text-[#00f0ff]'
                  : 'bg-slate-200/80 dark:bg-white/10 text-slate-600 dark:text-slate-400'
                  }`}
              >
                {notesList.length}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeView === 'flash-cards'}
              onClick={() => setActiveView('flash-cards')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all cursor-pointer ${activeView === 'flash-cards'
                ? 'bg-white dark:bg-[#00ff9d]/15 text-emerald-700 dark:text-[#00ff9d] border border-emerald-300 dark:border-[#00ff9d]/40 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-transparent'
                }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Flash Cards</span>
              <span
                className={`text-[11px] px-1.5 py-0.2 rounded-full ${activeView === 'flash-cards'
                  ? 'bg-emerald-100 dark:bg-[#00ff9d]/20 text-emerald-800 dark:text-[#00ff9d]'
                  : 'bg-slate-200/80 dark:bg-white/10 text-slate-600 dark:text-slate-400'
                  }`}
              >
                {flashCardsList.length}
              </span>
            </button>
          </div>
        </div>

        {activeView === 'notes' ? (
          <ChapterNotesList
            bookSlug={bookSlug}
            chapterSlug={chapterSlug}
            notes={notesList}
            onDeleted={handleNoteDeleted}
          />
        ) : (
          <ChapterFlashCardsList
            bookSlug={bookSlug}
            chapterSlug={chapterSlug}
            chapterTitle={chapterTitle}
            flashCards={flashCardsList}
            onDeleted={handleFlashCardDeleted}
          />
        )}
      </section>
    </main>
  )
}
