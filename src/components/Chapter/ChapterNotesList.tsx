'use client'

import React from 'react'
import Link from 'next/link'
import { CheckCircle2, FileText } from 'lucide-react'
import { ChapterDeleteButton } from './ChapterDeleteButton'

export interface ChapterNoteItem {
  id: number | string
  title: string
  slug?: string | null
  noteType?: string | null
  isCompleted?: boolean | null
  canDelete?: boolean
}

interface ChapterNotesListProps {
  bookSlug: string
  chapterSlug: string
  notes: ChapterNoteItem[]
  onDeleted?: (id: number | string) => void
}

export const ChapterNotesList: React.FC<ChapterNotesListProps> = ({
  bookSlug,
  chapterSlug,
  notes,
  onDeleted,
}) => {
  if (notes.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-border bg-white/90 dark:bg-card/70 p-8 text-center">
        <FileText className="w-8 h-8 text-slate-400 dark:text-muted-foreground mx-auto mb-3" />
        <p className="text-slate-600 dark:text-muted-foreground">
          No notes in this chapter yet.
        </p>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 gap-4">
      {notes.map((note, index) => (
        <div
          key={note.id}
          className="min-w-0 overflow-hidden flex items-center justify-between gap-3 sm:gap-4 p-4 rounded-xl border border-slate-200 dark:border-border bg-white/90 dark:bg-card/70 hover:border-sky-500 dark:hover:border-primary shadow-xs hover:shadow-md dark:shadow-none transition-all group"
        >
          <Link
            href={`/books/${encodeURIComponent(bookSlug)}/${encodeURIComponent(chapterSlug)}/${encodeURIComponent(note.slug || String(note.id))}`}
            className="flex-1 min-w-0 flex items-center gap-4"
          >
            <span className="text-2xl font-bold text-slate-400 dark:text-muted-foreground group-hover:text-sky-600 dark:group-hover:text-primary w-10 text-center shrink-0 transition-colors">
              {index + 1}
            </span>
            <div className="flex-1 min-w-0">
              <h3 className="text-lg font-medium text-slate-900 dark:text-foreground group-hover:text-sky-700 dark:group-hover:text-primary transition-colors truncate">
                {note.title}
              </h3>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                {note.noteType && (
                  <span className="text-xs uppercase tracking-wider px-2 py-0.5 rounded bg-slate-100 dark:bg-muted text-slate-600 dark:text-muted-foreground border border-slate-200 dark:border-border">
                    {note.noteType}
                  </span>
                )}
                {note.isCompleted && (
                  <span className="inline-flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Completed
                  </span>
                )}
              </div>
            </div>
          </Link>

          {note.canDelete && (
            <ChapterDeleteButton
              endpoint={`/api/notes/${note.id}`}
              itemLabel={note.title}
              itemType="note"
              onDeleted={() => onDeleted?.(note.id)}
            />
          )}
        </div>
      ))}
    </div>
  )
}
