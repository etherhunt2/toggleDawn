'use client'

import React from 'react'
import Link from 'next/link'
import {
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  FileText,
  Flame,
  FolderKanban,
  Layers,
  Repeat,
  Zap,
} from 'lucide-react'
import type { MissionDetailData } from '@/lib/missionDetailServer'

interface MissionRelationsSectionProps {
  project: MissionDetailData['mission']['project']
  books: MissionDetailData['books']
  chapters: MissionDetailData['chapters']
  relatedNotes: MissionDetailData['relatedNotes']
  relatedFlashCards: MissionDetailData['relatedFlashCards']
  habits: MissionDetailData['habits']
  schedules: MissionDetailData['schedules']
  testScores: MissionDetailData['testScores']
  recentNotes: MissionDetailData['recentNotes']
  recentFlashCards: MissionDetailData['recentFlashCards']
}

function formatShortDate(dateStr?: string | null): string {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function getRelativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime()
  const minutes = Math.floor(diff / 60000)
  if (minutes < 60) return `${Math.max(0, minutes)}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return formatShortDate(dateStr)
}

/**
 * Displays all database relations linked to a Mission:
 * parent Project, Books & Chapters, Study Notes & Flash Cards, Habits,
 * Scheduled Blocks, and Test Scores.
 */
export const MissionRelationsSection: React.FC<MissionRelationsSectionProps> = ({
  project,
  books,
  chapters,
  relatedNotes,
  relatedFlashCards,
  habits,
  schedules,
  testScores,
  recentNotes,
  recentFlashCards,
}) => {
  const notesToDisplay =
    relatedNotes.length > 0
      ? relatedNotes
      : recentNotes.map((n) => ({
          id: n.id,
          title: n.title,
          slug: n.slug,
          noteType: null,
          isCompleted: false,
          chapterTitle: null,
          chapterSlug: null,
          bookSlug: null,
          updatedAt: n.updatedAt,
        }))

  const cardsToDisplay =
    relatedFlashCards.length > 0
      ? relatedFlashCards
      : recentFlashCards.map((fc) => ({
          id: fc.id,
          title: fc.title,
          slug: fc.slug,
          contentType: null,
          bookTitle: null,
          chapterTitle: null,
          chapterSlug: null,
          bookSlug: null,
          updatedAt: fc.updatedAt,
        }))

  return (
    <div className="space-y-6 mb-6">
      {/* ═════════════════════════════════════ */}
      {/* PARENT PROJECT + LINKED BOOKS         */}
      {/* ═════════════════════════════════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Parent Project Context */}
        <div className="hud-card p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-1 h-4 bg-emerald-500/80 rounded-full" />
              <FolderKanban
                className="w-3.5 h-3.5"
                style={{ color: project?.color || '#0284c7' }}
              />
              <span className="font-hud text-[10px] uppercase tracking-[2px] text-slate-700 dark:text-slate-300 font-bold">
                Parent Project
              </span>
            </div>
            {project && (
              <Link
                href={`/projects/${project.slug || project.id}`}
                className="inline-flex items-center gap-1 font-hud text-[9px] uppercase tracking-wider text-sky-700 dark:text-[#00f0ff] hover:underline"
              >
                Open Project
                <ChevronRight className="w-3 h-3" />
              </Link>
            )}
          </div>

          {!project ? (
            <p className="font-data text-[10px] text-slate-500 py-4 text-center">
              No parent project assigned.
            </p>
          ) : (
            <Link
              href={`/projects/${project.slug || project.id}`}
              className="group block p-3.5 rounded-xl bg-slate-100/80 hover:bg-sky-50/70 dark:bg-black/30 dark:hover:bg-white/[0.04] border border-slate-200 dark:border-white/10 hover:border-sky-400 dark:hover:border-[#00f0ff]/40 transition-all"
              style={{ borderLeftColor: project.color || '#0284c7', borderLeftWidth: '3px' }}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="font-hud text-xs font-bold text-slate-900 dark:text-slate-100 group-hover:text-sky-700 dark:group-hover:text-[#00f0ff] truncate">
                  {project.title}
                </span>
                {project.status && (
                  <span className="font-hud text-[8px] px-1.5 py-0.5 rounded border border-slate-300 dark:border-white/15 bg-white dark:bg-white/5 text-slate-700 dark:text-slate-300 uppercase">
                    {project.status}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3 flex-wrap text-[9px] font-data text-slate-500 dark:text-slate-400">
                {project.priority && <span className="uppercase">Priority: {project.priority}</span>}
                {project.deadline && <span>Deadline: {formatShortDate(project.deadline)}</span>}
                {typeof project.computedProgress === 'number' && (
                  <span className="font-bold text-sky-700 dark:text-[#00f0ff]">
                    Progress: {project.computedProgress}%
                  </span>
                )}
              </div>
            </Link>
          )}
        </div>

        {/* Linked Books */}
        <div className="hud-card p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-1 h-4 bg-sky-600/80 dark:bg-[#00f0ff]/70 rounded-full" />
              <BookOpen className="w-3.5 h-3.5 text-sky-600 dark:text-[#00f0ff]" />
              <span className="font-hud text-[10px] uppercase tracking-[2px] text-slate-700 dark:text-slate-300 font-bold">
                Linked Books
              </span>
              <span className="font-data text-[9px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400">
                {books.length}
              </span>
            </div>
            <Link
              href="/books"
              className="inline-flex items-center gap-1 font-hud text-[9px] uppercase tracking-wider text-sky-700 dark:text-[#00f0ff] hover:underline"
            >
              Library
              <ChevronRight className="w-3 h-3" />
            </Link>
          </div>

          {books.length === 0 ? (
            <p className="font-data text-[10px] text-slate-500 py-4 text-center">
              No books linked to this mission yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {books.map((book) => {
                const bookChapters = chapters.filter((ch) =>
                  book.slug ? ch.bookSlug === book.slug : ch.bookTitle === book.title,
                )
                return (
                  <div
                    key={book.id}
                    className="p-3 rounded-xl bg-slate-100/80 dark:bg-black/30 border border-slate-200 dark:border-white/10"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={book.slug ? `/books/${book.slug}` : '/books'}
                        className="font-hud text-xs font-bold text-slate-900 dark:text-slate-100 hover:text-sky-700 dark:hover:text-[#00f0ff] transition-colors"
                      >
                        {book.title}
                      </Link>
                      <span className="font-hud text-[7px] px-1.5 py-0.5 rounded bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 uppercase shrink-0">
                        {book.progressStatus}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 flex-wrap mt-1 text-[9px] font-data text-slate-500 dark:text-slate-400">
                      {book.author && <span>By {book.author}</span>}
                      {book.subject && <span>{book.subject}</span>}
                      {book.totalPages ? <span>{book.totalPages} pages</span> : null}
                      <span>{book.chapterCount} chapters</span>
                      <span className="font-bold text-sky-700 dark:text-[#00f0ff]">
                        {book.completionPercent}% read
                      </span>
                    </div>

                    {bookChapters.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2 pt-2 border-t border-slate-200 dark:border-white/5">
                        {bookChapters.slice(0, 6).map((ch) => (
                          <Link
                            key={ch.id}
                            href={
                              book.slug && ch.slug
                                ? `/books/${book.slug}/${ch.slug}`
                                : book.slug
                                  ? `/books/${book.slug}`
                                  : '/books'
                            }
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white dark:bg-black/40 border border-slate-200 dark:border-white/10 hover:border-sky-400 dark:hover:border-[#00f0ff]/40 text-[9px] font-data text-slate-700 dark:text-slate-300"
                          >
                            <Layers className="w-2.5 h-2.5 text-sky-600 dark:text-[#00f0ff]" />
                            {ch.title}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* ═════════════════════════════════════ */}
      {/* HABITS + SCHEDULES + TEST SCORES      */}
      {/* ═════════════════════════════════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Linked Habits */}
        <div className="hud-card p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Flame className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span className="font-hud text-[10px] uppercase tracking-[2px] text-slate-700 dark:text-slate-300 font-bold">
                Linked Habits
              </span>
            </div>
            <span className="font-data text-[9px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400">
              {habits.length}
            </span>
          </div>

          {habits.length === 0 ? (
            <p className="font-data text-[10px] text-slate-500 text-center py-4">
              No habits linked to this mission.
            </p>
          ) : (
            <div className="space-y-2">
              {habits.map((h) => (
                <div
                  key={h.id}
                  className="p-2.5 rounded-xl bg-slate-100/80 dark:bg-black/30 border border-slate-200 dark:border-white/10"
                  style={{ borderLeftColor: h.color || '#10b981', borderLeftWidth: '3px' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-hud text-[11px] font-bold text-slate-800 dark:text-slate-200 truncate">
                      {h.title}
                    </span>
                    <span className="font-hud text-[7px] px-1.5 py-0.5 rounded bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 uppercase shrink-0">
                      {h.frequency}
                    </span>
                  </div>
                  {h.description && (
                    <p className="font-body text-[10px] text-slate-600 dark:text-slate-400 line-clamp-2 mt-1">
                      {h.description}
                    </p>
                  )}
                  <div className="flex items-center gap-3 mt-1.5 text-[9px] font-data text-slate-500 dark:text-slate-400">
                    <span className="font-bold text-amber-600 dark:text-amber-300">
                      Streak: {h.streak}d
                    </span>
                    <span>Best: {h.bestStreak}d</span>
                    <span>{h.isActive ? 'Active' : 'Paused'}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Linked Schedules */}
        <div className="hud-card p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <CalendarDays className="w-3.5 h-3.5 text-sky-600 dark:text-[#00f0ff]" />
              <span className="font-hud text-[10px] uppercase tracking-[2px] text-slate-700 dark:text-slate-300 font-bold">
                Linked Schedules
              </span>
            </div>
            <span className="font-data text-[9px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400">
              {schedules.length}
            </span>
          </div>

          {schedules.length === 0 ? (
            <p className="font-data text-[10px] text-slate-500 text-center py-4">
              No schedule blocks linked to this mission.
            </p>
          ) : (
            <div className="space-y-2">
              {schedules.map((s) => (
                <div
                  key={s.id}
                  className="p-2.5 rounded-xl bg-slate-100/80 dark:bg-black/30 border border-slate-200 dark:border-white/10"
                  style={{ borderLeftColor: s.color || '#0284c7', borderLeftWidth: '3px' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-hud text-[11px] font-bold text-slate-800 dark:text-slate-200 truncate">
                      {s.title}
                    </span>
                    {s.isCompleted && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                  </div>
                  <div className="flex items-center gap-2 flex-wrap mt-1 text-[9px] font-data text-slate-500 dark:text-slate-400">
                    <span>{formatShortDate(s.date)}</span>
                    <span>
                      {s.startTime}–{s.endTime}
                    </span>
                    <span className="uppercase">{s.category}</span>
                    {s.isRecurring && (
                      <span className="inline-flex items-center gap-0.5 text-sky-700 dark:text-[#00f0ff]">
                        <Repeat className="w-2.5 h-2.5" />
                        Recurring
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Linked Test Scores */}
        <div className="hud-card p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Award className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
              <span className="font-hud text-[10px] uppercase tracking-[2px] text-slate-700 dark:text-slate-300 font-bold">
                Linked Test Scores
              </span>
            </div>
            <span className="font-data text-[9px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400">
              {testScores.length}
            </span>
          </div>

          {testScores.length === 0 ? (
            <p className="font-data text-[10px] text-slate-500 text-center py-4">
              No exam scores linked to this mission.
            </p>
          ) : (
            <div className="space-y-2">
              {testScores.map((ts) => (
                <div
                  key={ts.id}
                  className="p-2.5 rounded-xl bg-slate-100/80 dark:bg-black/30 border border-slate-200 dark:border-white/10"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-hud text-[11px] font-bold text-slate-800 dark:text-slate-200 truncate">
                      {ts.title}
                    </span>
                    <span className="font-data text-[10px] font-bold text-purple-700 dark:text-purple-300 shrink-0">
                      {ts.scoreObtained}/{ts.totalScore}
                      {typeof ts.percentage === 'number' ? ` (${ts.percentage}%)` : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap mt-1 text-[9px] font-data text-slate-500 dark:text-slate-400">
                    {(ts.examShortCode || ts.examTitle) && (
                      <span className="uppercase">{ts.examShortCode || ts.examTitle}</span>
                    )}
                    {ts.subject && <span>{ts.subject}</span>}
                    {typeof ts.rank === 'number' && <span>Rank #{ts.rank}</span>}
                    {typeof ts.percentile === 'number' && <span>{ts.percentile}%ile</span>}
                    {ts.examDate && <span>{formatShortDate(ts.examDate)}</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ═════════════════════════════════════ */}
      {/* RELATED NOTES & FLASH CARDS           */}
      {/* ═════════════════════════════════════ */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Notes */}
        <div className="hud-card p-4">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <FileText className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span className="font-hud text-[10px] uppercase tracking-[2px] text-slate-700 dark:text-slate-300 font-bold">
                {relatedNotes.length > 0 ? 'Mission Book Notes' : 'Recent Study Notes'}
              </span>
            </div>
            <span className="font-data text-[9px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400">
              {notesToDisplay.length}
            </span>
          </div>
          {notesToDisplay.length === 0 ? (
            <p className="font-data text-[10px] text-slate-500 text-center py-4">
              No notes captured yet.
            </p>
          ) : (
            <div className="space-y-1.5">
              {notesToDisplay.map((n) => {
                const href =
                  n.bookSlug && n.chapterSlug
                    ? `/books/${n.bookSlug}/${n.chapterSlug}/${n.slug || n.id}`
                    : n.slug
                      ? `/${n.slug}`
                      : '/books'
                return (
                  <Link
                    key={n.id}
                    href={href}
                    className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-slate-100/80 hover:bg-sky-50/70 dark:bg-black/30 dark:hover:bg-white/[0.04] border border-slate-200 dark:border-white/5 hover:border-sky-400 dark:hover:border-[#00f0ff]/35 transition-colors"
                  >
                    <div className="min-w-0">
                      <span className="font-body text-[11px] font-medium text-slate-800 dark:text-slate-200 truncate block">
                        {n.title}
                      </span>
                      {(n.chapterTitle || n.noteType) && (
                        <span className="font-data text-[8px] text-slate-500 truncate block">
                          {[n.chapterTitle, n.noteType].filter(Boolean).join(' · ')}
                        </span>
                      )}
                    </div>
                    <span className="font-data text-[8px] text-slate-500 shrink-0">
                      {getRelativeTime(n.updatedAt)}
                    </span>
                  </Link>
                )
              })}
            </div>
          )}
        </div>

        {/* Flash Cards */}
        <div className="hud-card p-4">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Zap className="w-3.5 h-3.5 text-sky-600 dark:text-[#00f0ff]" />
              <span className="font-hud text-[10px] uppercase tracking-[2px] text-slate-700 dark:text-slate-300 font-bold">
                {relatedFlashCards.length > 0 ? 'Mission Flash Cards' : 'Recent Flash Cards'}
              </span>
            </div>
            <span className="font-data text-[9px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400">
              {cardsToDisplay.length}
            </span>
          </div>
          {cardsToDisplay.length === 0 ? (
            <p className="font-data text-[10px] text-slate-500 text-center py-4">
              No flash cards active yet.
            </p>
          ) : (
            <div className="space-y-1.5">
              {cardsToDisplay.map((fc) => {
                const href = `/flash-cards/${fc.slug || fc.id}`
                return (
                  <Link
                    key={fc.id}
                    href={href}
                    className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-slate-100/80 hover:bg-sky-50/70 dark:bg-black/30 dark:hover:bg-white/[0.04] border border-slate-200 dark:border-white/5 hover:border-sky-400 dark:hover:border-[#00f0ff]/35 transition-colors"
                  >
                    <div className="min-w-0">
                      <span className="font-body text-[11px] font-medium text-slate-800 dark:text-slate-200 truncate block">
                        {fc.title}
                      </span>
                      {(fc.chapterTitle || fc.bookTitle || fc.contentType) && (
                        <span className="font-data text-[8px] text-slate-500 truncate block">
                          {[fc.bookTitle, fc.chapterTitle, fc.contentType].filter(Boolean).join(' · ')}
                        </span>
                      )}
                    </div>
                    <span className="font-data text-[8px] text-slate-500 shrink-0">
                      {getRelativeTime(fc.updatedAt)}
                    </span>
                  </Link>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
