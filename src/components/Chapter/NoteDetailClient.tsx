'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { RichText } from '@payloadcms/richtext-lexical/react'
import { AlertCircle, CheckCircle2 } from 'lucide-react'
import { textToLexicalJson } from '@/components/Planner/plannerTypes'
import { DetailTopActionsBar, type DetailBreadcrumbItem } from './DetailTopActionsBar'
import { extractLexicalPlainText, hasRichLexicalBlocks } from './chapterUtils'

type NoteTypeValue = 'note' | 'flashcard' | 'summary' | 'formula'

export interface SerializedNoteDetail {
  id: number | string
  title: string
  slug: string
  noteType?: NoteTypeValue | null
  isCompleted?: boolean | null
  content?: React.ComponentProps<typeof RichText>['data'] | null
  book: { title: string; slug: string }
  chapter: { title: string; slug: string }
}

interface NoteDetailClientProps {
  initialNote: SerializedNoteDetail
  canEdit: boolean
}

export const NoteDetailClient: React.FC<NoteDetailClientProps> = ({
  initialNote,
  canEdit,
}) => {
  const router = useRouter()
  const [note, setNote] = useState<SerializedNoteDetail>(initialNote)
  const [isEditing, setIsEditing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saveMessage, setSaveMessage] = useState<string | null>(null)

  const [titleDraft, setTitleDraft] = useState(initialNote.title)
  const [noteTypeDraft, setNoteTypeDraft] = useState<NoteTypeValue>(
    initialNote.noteType || 'note',
  )
  const [isCompletedDraft, setIsCompletedDraft] = useState<boolean>(
    Boolean(initialNote.isCompleted),
  )
  const [contentDraft, setContentDraft] = useState(() =>
    extractLexicalPlainText(initialNote.content),
  )

  const hasComplexBlocks = hasRichLexicalBlocks(note.content)

  const syncDraftsFromNote = () => {
    setTitleDraft(note.title)
    setNoteTypeDraft(note.noteType || 'note')
    setIsCompletedDraft(Boolean(note.isCompleted))
    setContentDraft(extractLexicalPlainText(note.content))
  }

  const handleStartEdit = () => {
    syncDraftsFromNote()
    setError(null)
    setSaveMessage(null)
    setIsEditing(true)
  }

  const handleCancelEdit = () => {
    syncDraftsFromNote()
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
      const nextContent = textToLexicalJson(contentDraft)

      const response = await fetch(`/api/notes/${note.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          title: trimmedTitle,
          slug: note.slug,
          generateSlug: false,
          noteType: noteTypeDraft,
          isCompleted: isCompletedDraft,
          content: nextContent,
          _status: 'published',
        }),
      })

      const data = await response.json().catch(() => null)
      if (!response.ok) {
        const message =
          data?.errors?.[0]?.message || data?.message || 'Failed to save note'
        throw new Error(message)
      }

      const updatedDoc = data?.doc || data
      const nextSlug = updatedDoc?.slug || note.slug

      setNote((prev) => ({
        ...prev,
        title: updatedDoc?.title ?? trimmedTitle,
        slug: nextSlug,
        noteType: updatedDoc?.noteType ?? noteTypeDraft,
        isCompleted: updatedDoc?.isCompleted ?? isCompletedDraft,
        content:
          updatedDoc?.content ??
          (nextContent as unknown as SerializedNoteDetail['content']),
      }))

      setIsEditing(false)
      setSaveMessage('Note updated.')

      if (nextSlug !== note.slug) {
        router.replace(
          `/books/${encodeURIComponent(note.book.slug)}/${encodeURIComponent(note.chapter.slug)}/${encodeURIComponent(nextSlug)}`,
        )
      } else {
        router.refresh()
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save note')
    } finally {
      setIsSaving(false)
    }
  }

  const breadcrumbs: DetailBreadcrumbItem[] = [
    { label: 'Books', href: '/books' },
    { label: note.book.title, href: `/books/${encodeURIComponent(note.book.slug)}` },
    {
      label: note.chapter.title,
      href: `/books/${encodeURIComponent(note.book.slug)}/${encodeURIComponent(note.chapter.slug)}`,
    },
    { label: note.title },
  ]

  const backHref = `/books/${encodeURIComponent(note.book.slug)}/${encodeURIComponent(note.chapter.slug)}`

  return (
    <main className="pt-16 pb-32 sm:pb-36">
      <article className="container py-12 max-w-3xl mx-auto">
        <DetailTopActionsBar
          breadcrumbs={breadcrumbs}
          backHref={backHref}
          backLabel={`Back to ${note.chapter.title}`}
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
                htmlFor="note-edit-title"
                className="block text-sm font-medium text-slate-800 dark:text-foreground mb-1.5"
              >
                Title
              </label>
              <input
                id="note-edit-title"
                type="text"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-border bg-white dark:bg-background text-slate-900 dark:text-foreground focus:outline-none focus:ring-2 focus:ring-sky-500 dark:focus:ring-primary"
                placeholder="Note title"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <div>
                <label
                  htmlFor="note-edit-type"
                  className="block text-sm font-medium text-slate-800 dark:text-foreground mb-1.5"
                >
                  Note Type
                </label>
                <select
                  id="note-edit-type"
                  value={noteTypeDraft}
                  onChange={(e) => setNoteTypeDraft(e.target.value as NoteTypeValue)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-border bg-white dark:bg-background text-slate-900 dark:text-foreground focus:outline-none focus:ring-2 focus:ring-sky-500 dark:focus:ring-primary"
                >
                  <option value="note">Note</option>
                  <option value="flashcard">Flashcard</option>
                  <option value="summary">Summary</option>
                  <option value="formula">Formula Sheet</option>
                </select>
              </div>

              <label className="inline-flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-border bg-slate-50 dark:bg-muted/40 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isCompletedDraft}
                  onChange={(e) => setIsCompletedDraft(e.target.checked)}
                  className="w-4 h-4 rounded accent-emerald-600"
                />
                <span className="text-sm font-medium text-slate-800 dark:text-foreground">
                  Mark as Completed
                </span>
              </label>
            </div>

            <div>
              <label
                htmlFor="note-edit-content"
                className="block text-sm font-medium text-slate-800 dark:text-foreground mb-1.5"
              >
                Content
              </label>
              {hasComplexBlocks && (
                <p className="mb-2 text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 rounded-lg px-3 py-2">
                  Note: This note contains rich blocks (code, banner, or media). Saving plain text here replaces those blocks with paragraphs.
                </p>
              )}
              <textarea
                id="note-edit-content"
                rows={12}
                value={contentDraft}
                onChange={(e) => setContentDraft(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-border bg-white dark:bg-background text-slate-900 dark:text-foreground focus:outline-none focus:ring-2 focus:ring-sky-500 dark:focus:ring-primary font-sans text-sm leading-relaxed"
                placeholder="Write your study note..."
              />
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2 flex-wrap mb-4">
              {note.noteType && (
                <span className="inline-block text-xs uppercase tracking-wider px-2.5 py-1 rounded-md bg-slate-100 dark:bg-muted text-slate-700 dark:text-muted-foreground border border-slate-200 dark:border-border font-medium">
                  {note.noteType}
                </span>
              )}
              {note.isCompleted && (
                <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Completed
                </span>
              )}
            </div>

            <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-foreground mb-8">
              {note.title}
            </h1>

            <div className="rounded-2xl border border-slate-200 dark:border-border bg-white/95 dark:bg-card/80 p-6 sm:p-8 shadow-sm dark:shadow-none">
              {note.content ? (
                <div className="prose prose-slate prose-lg dark:prose-invert max-w-none">
                  <RichText data={note.content} />
                </div>
              ) : (
                <p className="text-slate-500 dark:text-muted-foreground">
                  No note content available yet.
                </p>
              )}
            </div>
          </>
        )}
      </article>
    </main>
  )
}
