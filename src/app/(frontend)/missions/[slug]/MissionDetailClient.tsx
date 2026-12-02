'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  Clock,
  TrendingUp,
  CalendarClock,
  Layers,
  ShieldAlert,
  Flame,
  Calendar,
  ListChecks,
  Network,
  AlignLeft,
  Edit3,
  Pencil,
  Loader2,
  FolderKanban,
  Sun,
  Sunrise,
  Sunset,
  Moon,
  Crosshair,
  Gauge,
  Tag,
  User as UserIcon,
} from 'lucide-react'
import { PlannerSection } from '@/components/Planner/PlannerSection'
import { MissionRelationsSection } from '@/components/Missions/MissionRelationsSection'
import type { MissionDetailData, MissionDetailRecord } from '@/lib/missionDetailServer'

interface Props {
  data: MissionDetailData
  justUpdated?: boolean
}

const STATUS_COLORS: Record<string, string> = {
  active:
    'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/40',
  planning:
    'bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-500/20 dark:text-blue-300 dark:border-blue-500/40',
  paused:
    'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40',
  'on-hold':
    'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40',
  completed:
    'bg-sky-100 text-sky-800 border-sky-300 dark:bg-[#00f0ff]/20 dark:text-[#00f0ff] dark:border-[#00f0ff]/40',
  archived:
    'bg-slate-200 text-slate-600 border-slate-300 dark:bg-slate-500/20 dark:text-slate-400 dark:border-slate-500/40',
  terminated:
    'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-500/20 dark:text-rose-300 dark:border-rose-500/40',
  'admin-completed':
    'bg-sky-100 text-sky-800 border-sky-300 dark:bg-[#00f0ff]/20 dark:text-[#00f0ff] dark:border-[#00f0ff]/40',
}

const PRESET_ICON_EMOJI: Record<string, string> = {
  study: '📚',
  habit: '🏋️',
  hobby: '🎨',
  coding: '💻',
  'lead-gen': '📞',
  writing: '✍️',
  music: '🎵',
  meditation: '🧘',
  communication: '🗣️',
  research: '🔬',
  analytics: '📊',
  general: '🎯',
}

const PLANNER_TYPE_ICONS: Record<string, React.ReactNode> = {
  checklist: <ListChecks className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />,
  outline: <AlignLeft className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />,
  mindmap: <Network className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />,
  freeform: <Edit3 className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />,
}

const SLOT_ICONS: Record<string, React.ReactNode> = {
  morning: <Sunrise className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300" />,
  afternoon: <Sun className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />,
  evening: <Sunset className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />,
  night: <Moon className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />,
  custom: <Clock className="w-3.5 h-3.5 text-sky-600 dark:text-[#00f0ff]" />,
}

function formatHours(totalMinutes: number): string {
  if (totalMinutes < 60) return `${totalMinutes}m`
  const h = Math.floor(totalMinutes / 60)
  const m = totalMinutes % 60
  return m > 0 ? `${h}h ${m}m` : `${h}h`
}

function formatDate(dateStr: string): string {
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
  return formatDate(dateStr)
}

  export const MissionDetailClient: React.FC<Props> = ({ data, justUpdated = false }) => {
    const router = useRouter()
    const {
      canEdit,
      timeLogs,
      planners,
      books,
      chapters,
      relatedNotes,
      relatedFlashCards,
      habits,
      schedules,
      testScores,
      recentNotes,
      recentFlashCards,
      canvasPlanners,
    } = data

    const [missionOverride, setMissionOverride] = useState<{
      version: string
      doc: MissionDetailRecord
    } | null>(null)
    const serverVersion = `${data.mission.id}:${data.mission.updatedAt}`
    const mission =
      missionOverride && missionOverride.version === serverVersion
        ? missionOverride.doc
        : data.mission
    const setMission = (
      updater: MissionDetailRecord | ((prev: MissionDetailRecord) => MissionDetailRecord),
    ) => {
      setMissionOverride((prevOverride) => {
        const current =
          prevOverride && prevOverride.version === serverVersion
            ? prevOverride.doc
            : data.mission
        const next = typeof updater === 'function' ? updater(current) : updater
        return { version: serverVersion, doc: next }
      })
    }

    const [nowMs, setNowMs] = useState<number | null>(null)
    const [updatingStatus, setUpdatingStatus] = useState(false)
    const [feedbackBanner, setFeedbackBanner] = useState<{
      type: 'success' | 'error'
      text: string
  } | null > (
    justUpdated
      ? { type: 'success', text: 'Mission updated successfully.' }
      : null,
  )

  useEffect(() => {
    const frameId = window.requestAnimationFrame(() => setNowMs(Date.now()))
    return () => window.cancelAnimationFrame(frameId)
  }, [])

  const handleQuickStatusChange = async (nextStatus: MissionDetailRecord['status']) => {
    if (!canEdit || updatingStatus || nextStatus === mission.status) return
    setUpdatingStatus(true)
    setFeedbackBanner(null)
    try {
        const res = await fetch(`/api/missions/${mission.id}?depth=2`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            status: nextStatus,
            ...(mission.slug ? { slug: mission.slug, generateSlug: false } : {}),
          }),
        })
      const json = await res.json().catch(() => ({}))
      if(!res.ok) {
          const message =
          json?.errors?.[0]?.message ||
          json?.message ||
          `Failed to update status (HTTP ${res.status})`
        throw new Error(message)
    }
      const rawDoc = json.doc || json
    setMission((prev) => ({
      ...prev,
      ...rawDoc,
      status: rawDoc.status || nextStatus,
      project: prev.project,
      missionType: prev.missionType,
      categories: prev.categories,
      owner: prev.owner,
    }))
    setFeedbackBanner({
      type: 'success',
      text: `Mission status updated to ${nextStatus}.`,
    })
    router.refresh()
  } catch (err) {
    setFeedbackBanner({
      type: 'error',
      text: err instanceof Error ? err.message : 'Unable to update mission status.',
    })
  } finally {
    setUpdatingStatus(false)
  }
}

const projectColor = mission.project?.color || '#0ea5e9'
const editHref = `/mission/${encodeURIComponent(mission.slug || String(mission.id))}/edit`

// Weekly breakdown (last 7 days)
const weeklyBreakdown = useMemo(() => {
  const days: { label: string; minutes: number }[] = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const dayStr = d.toLocaleDateString('en-US', { weekday: 'short' })
    const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate())
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000)

    const minutesForDay = timeLogs
      .filter((tl) => {
        const logDate = new Date(tl.startTime)
        return logDate >= dayStart && logDate < dayEnd
      })
      .reduce((sum, tl) => sum + (tl.duration || 0), 0)

    days.push({ label: dayStr, minutes: minutesForDay })
  }
  return days
}, [timeLogs])

const totalMinutesLast7Days = useMemo(() => {
  if (nowMs === null) return 0
  const sevenDaysAgo = new Date(nowMs - 7 * 24 * 60 * 60 * 1000)
  return timeLogs
    .filter((tl) => new Date(tl.startTime) >= sevenDaysAgo)
    .reduce((sum, tl) => sum + (tl.duration || 0), 0)
}, [timeLogs, nowMs])

const totalMinutesAllTime = useMemo(() => {
  return timeLogs.reduce((sum, tl) => sum + (tl.duration || 0), 0)
}, [timeLogs])

const maxBarMinutes = Math.max(...weeklyBreakdown.map((d) => d.minutes), 1)

const deadlineDays =
  mission.deadline && nowMs !== null
    ? Math.ceil((new Date(mission.deadline).getTime() - nowMs) / (1000 * 60 * 60 * 24))
    : null

const overallProgress = mission.computedProgress ?? 0

const missionTypeName =
  mission.missionType?.name ||
  (mission.type ? mission.type.charAt(0).toUpperCase() + mission.type.slice(1) : 'Mission')
const missionTypeEmoji =
  (mission.missionType?.presetIcon && PRESET_ICON_EMOJI[mission.missionType.presetIcon]) ||
  (mission.type && PRESET_ICON_EMOJI[mission.type]) ||
  '🎯'

const streak = mission.streakData
const streakFollowed = streak?.totalFollowed || 0
const streakMissed = streak?.totalMissed || 0
const totalStreakDays = streakFollowed + streakMissed
const consistencyPercent =
  totalStreakDays > 0 ? Math.round((streakFollowed / totalStreakDays) * 100) : 0

const streakHistoryEntries = Array.isArray(streak?.streakHistory)
  ? (streak.streakHistory as Array<{ date?: string; status?: string }>).slice(-7)
  : []

return (
  <div className="hud-bg min-h-screen text-slate-800 dark:text-slate-100 font-body">
    <div className="scanline-overlay" />

      <div className="relative z-10 max-w-5xl mx-auto px-3 sm:px-6 pt-6 sm:pt-8 pb-32 sm:pb-36">
        {/* Top Action Navigation */}
        <div className="flex items-center justify-between mb-6 gap-2 flex-wrap">
          <Link
            href="/missions"
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-white/80 dark:bg-white/5 border border-slate-200 dark:border-white/10 hover:border-sky-400 dark:hover:border-[#00f0ff]/30 hover:bg-slate-100 dark:hover:bg-white/10 transition-all group shadow-sm dark:shadow-none"
          >
            <ArrowLeft className="w-4 h-4 text-slate-500 dark:text-slate-400 group-hover:text-sky-600 dark:group-hover:text-[#00f0ff] transition-colors" />
            <span className="font-hud text-[10px] uppercase tracking-wider text-slate-600 dark:text-slate-400 group-hover:text-sky-700 dark:group-hover:text-[#00f0ff] transition-colors">
              Back to All Missions
            </span>
          </Link>

          <div className="flex items-center gap-2 flex-wrap">
            {mission.project && (
              <Link
                href={`/projects/${mission.project.slug || mission.project.id}`}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-white/80 dark:bg-black/40 border border-slate-200 dark:border-white/10 hover:border-emerald-500 dark:hover:border-emerald-500/40 transition-all shadow-sm dark:shadow-none"
              >
                <FolderKanban className="w-3.5 h-3.5" style={{ color: projectColor }} />
                <span className="font-hud text-[10px] uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  {mission.project.title || `Project #${mission.project.id}`}
                </span>
              </Link>
            )}

            <Link
              href={editHref}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-600 text-white hover:bg-sky-700 dark:bg-[#00f0ff]/15 dark:text-[#00f0ff] dark:border dark:border-[#00f0ff]/40 dark:hover:bg-[#00f0ff]/25 font-hud text-[10px] uppercase tracking-wider font-bold transition-all shadow-sm dark:shadow-none"
            >
              <Pencil className="w-3.5 h-3.5" />
              Edit Mission
          </Link>
        </div>
      </div>

      {/* Status / Edit Feedback Banner */}
      {feedbackBanner && (
        <div
          className={`mb-5 px-4 py-2.5 rounded-xl border text-xs font-body flex items-center justify-between gap-2 ${feedbackBanner.type === 'success'
            ? 'bg-emerald-50 border-emerald-300 text-emerald-800 dark:bg-emerald-500/10 dark:border-emerald-500/40 dark:text-emerald-300'
            : 'bg-rose-50 border-rose-300 text-rose-800 dark:bg-rose-500/10 dark:border-rose-500/40 dark:text-rose-300'
            }`}
        >
          <span>{feedbackBanner.text}</span>
          <button
            type="button"
            onClick={() => setFeedbackBanner(null)}
            className="font-hud text-[9px] uppercase tracking-wider opacity-75 hover:opacity-100 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Admin Override Banner */}
      {mission.adminStatus && mission.adminStatus !== 'none' && (
        <div
          className={`flex items-center gap-3 px-4 py-3 rounded-xl border mb-6 ${mission.adminStatus === 'terminated'
            ? 'bg-rose-50 border-rose-300 text-rose-800 dark:bg-rose-500/10 dark:border-rose-500/40 dark:text-rose-300'
            : 'bg-sky-50 border-sky-300 text-sky-800 dark:bg-[#00f0ff]/10 dark:border-[#00f0ff]/40 dark:text-[#00f0ff]'
            }`}
        >
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <div>
            <span className="font-hud text-[10px] uppercase tracking-[2px] font-bold block">
              {mission.adminStatus === 'terminated'
                ? '🛑 Admin Force-Terminated'
                : '✅ Admin Verified Complete'}
            </span>
            <span className="font-data text-[9px] opacity-80 dark:opacity-70">
              {mission.adminStatus === 'terminated'
                ? 'This mission has been forcefully terminated by an administrator.'
                : 'An administrator has officially marked this mission as verified complete.'}
            </span>
          </div>
        </div>
      )}

      {/* ═════════════════════════════════════ */}
      {/* MISSION HEADER + ALL METADATA         */}
      {/* ═════════════════════════════════════ */}
      <div
        className="hud-card relative overflow-hidden p-5 sm:p-6 mb-6"
        style={{
          borderLeftColor: projectColor,
          borderLeftWidth: '4px',
        }}
      >
        <div className="absolute top-1 left-1 w-3 h-3 border-t-2 border-l-2 border-sky-500/50 dark:border-[#00f0ff]/40 rounded-tl pointer-events-none" />
        <div className="absolute bottom-1 right-1 w-3 h-3 border-b-2 border-r-2 border-sky-500/50 dark:border-[#00f0ff]/40 rounded-br pointer-events-none" />

          <div className="flex items-start justify-between gap-4 mb-4 flex-wrap">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0 border text-xl"
                style={{
                  backgroundColor: `${projectColor}15`,
                  borderColor: `${projectColor}40`,
                }}
              >
                {missionTypeEmoji}
              </div>
              <div className="min-w-0">
                  <h1 className="font-hud text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
                    {mission.title}
                  </h1>
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    <span className="font-hud text-[8px] px-2 py-0.5 rounded border border-sky-300 dark:border-[#00f0ff]/30 bg-sky-50 dark:bg-[#00f0ff]/10 text-sky-700 dark:text-[#00f0ff] uppercase tracking-wider">
                      {missionTypeEmoji} {missionTypeName}
                    </span>

                    <span
                      className={`font-hud text-[8px] px-2 py-0.5 rounded border uppercase tracking-wider ${STATUS_COLORS[mission.status] || STATUS_COLORS.active}`}
                    >
                      {mission.status}
                    </span>

                    {mission.adminStatus && mission.adminStatus !== 'none' && (
                      <span
                        className={`font-hud text-[7px] px-1.5 py-0.5 rounded border uppercase tracking-wider ${STATUS_COLORS[mission.adminStatus] || STATUS_COLORS.active}`}
                      >
                        {mission.adminStatus === 'terminated' ? '🛑 Terminated' : '✅ Admin Verified'}
                      </span>
                    )}

                    {mission.priority && (
                      <span className="font-hud text-[7px] px-1.5 py-0.5 rounded border uppercase tracking-wider bg-slate-100 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400">
                        {mission.priority === 'critical'
                          ? '🔴'
                          : mission.priority === 'high'
                            ? '🟠'
                            : mission.priority === 'medium'
                              ? '🟡'
                              : '🟢'}{' '}
                        {mission.priority}
                      </span>
                    )}

                    {mission.categories.map((cat) => (
                      <span
                        key={cat.id}
                        className="inline-flex items-center gap-1 font-hud text-[7px] px-1.5 py-0.5 rounded border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-slate-700 dark:text-slate-300 uppercase tracking-wider"
                      >
                        <Tag className="w-2.5 h-2.5" style={{ color: cat.color || '#0284c7' }} />
                        {cat.title}
                      </span>
                    ))}
                  </div>
              </div>
            </div>

            {mission.slug && (
              <span className="font-data text-[9px] px-2 py-1 rounded bg-slate-100 dark:bg-black/40 border border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400">
                /{mission.slug}
              </span>
            )}
          </div>

          {mission.description && (
            <p className="font-body text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-4">
              {mission.description}
            </p>
          )}

          {/* Structured Mission Metadata Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 mb-4 p-3 rounded-xl bg-slate-50/90 dark:bg-black/25 border border-slate-200 dark:border-white/10 text-[10px]">
            <div>
              <span className="font-hud text-[7px] uppercase tracking-wider text-slate-500 block">
                Mission ID
              </span>
              <span className="font-data font-bold text-slate-800 dark:text-slate-200">
                #{mission.id}
              </span>
            </div>
            <div>
              <span className="font-hud text-[7px] uppercase tracking-wider text-slate-500 block">
                Start Date
              </span>
              <span className="font-data font-bold text-slate-800 dark:text-slate-200">
                {mission.startDate ? formatDate(mission.startDate) : '—'}
              </span>
            </div>
            <div>
              <span className="font-hud text-[7px] uppercase tracking-wider text-slate-500 block">
                Deadline Date
              </span>
              <span className="font-data font-bold text-slate-800 dark:text-slate-200">
                {mission.deadline ? formatDate(mission.deadline) : '—'}
              </span>
            </div>
            <div>
              <span className="font-hud text-[7px] uppercase tracking-wider text-slate-500 block">
                Target Hours
              </span>
              <span className="font-data font-bold text-sky-700 dark:text-[#00f0ff]">
                {mission.targetHours ? `${mission.targetHours}h` : 'Flexible'}
              </span>
            </div>
            <div>
              <span className="font-hud text-[7px] uppercase tracking-wider text-slate-500 block">
                Created / Updated
              </span>
              <span className="font-data text-slate-700 dark:text-slate-300">
                {formatDate(mission.createdAt)} · {getRelativeTime(mission.updatedAt)}
              </span>
            </div>
            <div>
              <span className="font-hud text-[7px] uppercase tracking-wider text-slate-500 block">
                Owner
              </span>
              <span className="font-data text-slate-700 dark:text-slate-300 inline-flex items-center gap-1 truncate max-w-full">
                <UserIcon className="w-2.5 h-2.5 shrink-0 text-slate-500" />
                {mission.owner?.name || mission.owner?.email || 'Operator'}
              </span>
            </div>
          </div>

          {/* Direct Status Switcher (No Delete button — users update status instead) */}
          <div className="mb-4 p-3 rounded-xl bg-slate-100/80 dark:bg-black/30 border border-slate-200 dark:border-white/10 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="font-hud text-[9px] uppercase tracking-[1.5px] text-slate-600 dark:text-slate-400 font-bold">
                Mission Status:
              </span>
              {updatingStatus && (
                <Loader2 className="w-3.5 h-3.5 text-sky-600 dark:text-[#00f0ff] animate-spin" />
              )}
              {!canEdit && (
                <span className="font-data text-[9px] text-amber-700 dark:text-amber-300">
                  (Read-only for current account)
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {(['planning', 'active', 'paused', 'completed', 'archived'] as const).map((st) => {
                        const isCurrent = mission.status === st
                        return (
                          <button
                            key={st}
                            type="button"
                            disabled={!canEdit || updatingStatus || isCurrent}
                            onClick={() => handleQuickStatusChange(st)}
                            className={`px-2.5 py-1 rounded-lg font-hud text-[9px] uppercase tracking-wider border transition-all ${isCurrent
                                ? `${STATUS_COLORS[st] || STATUS_COLORS.active} font-bold cursor-default`
                        : 'bg-white dark:bg-black/40 border-slate-200 dark:border-white/10 text-slate-600 hover:text-slate-900 hover:border-sky-400 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:border-[#00f0ff]/40 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'
                    }`}
                  >
              {st}
            </button>
            )
              })}
          </div>
        </div>

        {mission.notes && (
          <div className="mb-4 p-3 rounded-xl bg-amber-50/70 dark:bg-amber-500/[0.06] border border-amber-200 dark:border-amber-500/20">
            <span className="font-hud text-[9px] uppercase tracking-[1.5px] text-amber-800 dark:text-amber-300 font-bold block mb-1">
              Internal Mission Notes
            </span>
            <p className="font-body text-xs text-slate-700 dark:text-slate-300 whitespace-pre-line leading-relaxed">
              {mission.notes}
            </p>
          </div>
        )}

        {/* Stat row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/5 p-3 text-center">
            <Clock className="w-4 h-4 text-sky-600 dark:text-[#00f0ff]/70 mx-auto mb-1.5" />
            <span className="font-data text-lg font-bold text-sky-700 dark:text-[#00f0ff] block">
              {formatHours(totalMinutesLast7Days)}
            </span>
            <span className="font-data text-[8px] text-slate-500 uppercase tracking-wider">
              Last 7 Days
            </span>
          </div>

          <div className="rounded-xl bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/5 p-3 text-center">
            <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400/70 mx-auto mb-1.5" />
            <span className="font-data text-lg font-bold text-emerald-700 dark:text-emerald-300 block">
              {formatHours(totalMinutesAllTime)}
            </span>
            <span className="font-data text-[8px] text-slate-500 uppercase tracking-wider">
              Total Logged
            </span>
          </div>

          <div className="rounded-xl bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/5 p-3 text-center">
            <Flame className="w-4 h-4 text-amber-600 dark:text-amber-400/70 mx-auto mb-1.5" />
            <span className="font-data text-lg font-bold text-amber-700 dark:text-amber-300 block">
              {streak?.currentStreak || 0}d
            </span>
            <span className="font-data text-[8px] text-slate-500 uppercase tracking-wider">
              Current Streak
            </span>
          </div>

          <div className="rounded-xl bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/5 p-3 text-center">
            <CalendarClock className="w-4 h-4 text-purple-600 dark:text-purple-400/70 mx-auto mb-1.5" />
            <span
              className={`font-data text-lg font-bold block ${deadlineDays !== null && deadlineDays < 0
                ? 'text-rose-600 dark:text-rose-400'
                : deadlineDays !== null && deadlineDays <= 7
                  ? 'text-amber-600 dark:text-amber-300'
                  : 'text-slate-700 dark:text-slate-300'
                }`}
            >
              {deadlineDays !== null
                ? deadlineDays < 0
                  ? `${Math.abs(deadlineDays)}d over`
                  : `${deadlineDays}d`
                : '—'}
            </span>
            <span className="font-data text-[8px] text-slate-500 uppercase tracking-wider">
              {deadlineDays !== null && deadlineDays < 0 ? 'Overdue' : 'Deadline'}
            </span>
          </div>
        </div>

        {/* Overall progress bar */}
        <div className="mt-4 pt-3 border-t border-slate-200 dark:border-white/5">
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-data text-[9px] text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Crosshair className="w-3 h-3 text-sky-600 dark:text-[#00f0ff]" />
              Computed Progress
              {mission.adminForcedProgress !== null &&
                mission.adminForcedProgress !== undefined && (
                  <span className="text-[7px] text-amber-700 dark:text-amber-400 bg-amber-100 dark:bg-amber-500/10 px-1 py-0.2 rounded border border-amber-300 dark:border-amber-500/30 uppercase">
                    Admin Forced ({mission.adminForcedProgress}%)
                  </span>
                )}
            </span>
            <span className="font-data text-[10px] text-slate-700 dark:text-slate-300 font-bold">
              {overallProgress}%
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-200 dark:bg-black/60 border border-slate-300/60 dark:border-white/5 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{
                width: `${overallProgress}%`,
                backgroundColor: projectColor,
                boxShadow: `0 0 10px ${projectColor}50`,
              }}
            />
          </div>
        </div>
      </div>

      {/* ═════════════════════════════════════ */}
      {/* MISSION TYPE & MEASUREMENT AXES       */}
      {/* ═════════════════════════════════════ */}
      {mission.missionType &&
        mission.missionType.measurementDimensions &&
        mission.missionType.measurementDimensions.length > 0 && (
          <div className="hud-card p-4 sm:p-5 mb-6">
            <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
              <div className="flex items-center gap-2">
                <Gauge className="w-3.5 h-3.5 text-sky-600 dark:text-[#00f0ff]" />
                <span className="font-hud text-[10px] uppercase tracking-[2px] text-slate-700 dark:text-slate-300 font-bold">
                  Scoring Dimensions ({mission.missionType.name})
                </span>
              </div>
              {mission.missionType.description && (
                <span className="font-data text-[9px] text-slate-500 dark:text-slate-400">
                  {mission.missionType.description}
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {mission.missionType.measurementDimensions.map((dim, idx) => (
                <div
                  key={`${dim.blockType}-${idx}`}
                  className="p-3 rounded-xl bg-slate-100/80 dark:bg-black/30 border border-slate-200 dark:border-white/10"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-hud text-[10px] font-bold text-slate-800 dark:text-slate-200">
                      {dim.label}
                    </span>
                    <span className="font-data text-[10px] font-bold text-sky-700 dark:text-[#00f0ff]">
                      {dim.weight}%
                    </span>
                  </div>
                  <span className="font-data text-[8px] uppercase text-slate-500 block mt-0.5">
                    {dim.blockType}
                  </span>
                  {dim.description && (
                    <p className="font-body text-[10px] text-slate-600 dark:text-slate-400 mt-1">
                      {dim.description}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

      {/* ═════════════════════════════════════ */}
      {/* TARGET SCHEDULE CONFIGURATION         */}
      {/* ═════════════════════════════════════ */}
      {mission.targetConfig && (
        <div className="hud-card p-4 sm:p-5 mb-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-1 h-4 bg-amber-500/70 dark:bg-amber-500/60 rounded-full" />
              <Calendar className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span className="font-hud text-[10px] uppercase tracking-[2px] text-slate-700 dark:text-slate-300 font-bold">
                Target Schedule Configuration
              </span>
            </div>
            <span className="font-hud text-[8px] px-2 py-0.5 rounded border border-amber-300 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 uppercase tracking-wider">
              Mode: {mission.targetConfig.mode}
            </span>
          </div>

          {mission.targetConfig.mode === 'daily' && (
            <div className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-black/30 border border-slate-200 dark:border-white/5 flex items-center justify-between">
              <div>
                <span className="font-hud text-[10px] text-slate-800 dark:text-slate-200 uppercase font-bold block">
                  Daily Focus Goal
                </span>
                <span className="font-data text-[9px] text-slate-500">
                  Target every single day without interruption
                </span>
              </div>
              <span className="font-data text-xl font-bold text-amber-700 dark:text-amber-300">
                {mission.targetConfig.dailyTargetHours || 1}h / day
              </span>
            </div>
          )}

          {mission.targetConfig.mode === 'weekly' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-100/80 dark:bg-black/30 border border-slate-200 dark:border-white/5">
                <div>
                  <span className="font-hud text-[10px] text-slate-800 dark:text-slate-200 uppercase font-bold block">
                    Weekly Strike Rate
                  </span>
                  <span className="font-data text-[9px] text-slate-500">
                    {mission.targetConfig.hoursPerActiveDay || 0}h per active day
                  </span>
                </div>
                <span className="font-data text-xl font-bold text-emerald-700 dark:text-emerald-300">
                  {mission.targetConfig.weeklyTotalTarget ||
                    (mission.targetConfig.hoursPerActiveDay || 0) *
                    (mission.targetConfig.weeklyActiveDays?.length || 0)}
                  h / week
                </span>
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const).map((day) => {
                  const isActive = mission.targetConfig?.weeklyActiveDays?.includes(day)
                  return (
                    <div
                      key={day}
                      className={`p-2 rounded-lg text-center border transition-all ${isActive
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800 dark:bg-emerald-500/15 dark:border-emerald-500/40 dark:text-emerald-300 font-bold'
                        : 'bg-slate-100/60 border-slate-200 text-slate-500 dark:bg-black/20 dark:border-white/5 dark:text-slate-600'
                        }`}
                    >
                      <span className="font-hud text-[8px] uppercase tracking-wider block">
                        {day}
                      </span>
                      <span className="font-data text-[7px] mt-0.5 block">
                        {isActive ? `${mission.targetConfig?.hoursPerActiveDay}h` : '—'}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {mission.targetConfig.mode === 'time-slots' && (
            <div className="space-y-2">
              <p className="font-data text-[10px] text-slate-500 dark:text-slate-400 mb-2">
                Scheduled time-blocks for optimal executive functioning:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(mission.targetConfig.timeSlots || []).map((slot, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-slate-100/80 dark:bg-black/30 border border-slate-200 dark:border-white/5 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-white dark:bg-black/40 border border-slate-200 dark:border-white/10 flex items-center justify-center">
                        {SLOT_ICONS[slot.slotName] || (
                          <Clock className="w-3.5 h-3.5 text-sky-600 dark:text-[#00f0ff]" />
                        )}
                      </div>
                      <div>
                        <span className="font-hud text-[10px] text-slate-800 dark:text-slate-200 uppercase font-bold block">
                          {slot.customSlotLabel || slot.slotName}
                        </span>
                        {(slot.startHour !== null || slot.endHour !== null) && (
                          <span className="font-data text-[8px] text-slate-500">
                            {slot.startHour !== null ? `${slot.startHour}:00` : ''} -{' '}
                            {slot.endHour !== null ? `${slot.endHour}:00` : ''}
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="font-data text-sm font-bold text-sky-700 dark:text-[#00f0ff]">
                      {slot.targetMinutes}m
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {mission.targetConfig.mode === 'total' && (
            <div className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-black/30 border border-slate-200 dark:border-white/5 flex items-center justify-between">
              <div>
                <span className="font-hud text-[10px] text-slate-800 dark:text-slate-200 uppercase font-bold block">
                  Total Hours Objective
                </span>
                <span className="font-data text-[9px] text-slate-500">
                  Cumulative focus time across all operational sessions
                </span>
              </div>
              <span className="font-data text-xl font-bold text-sky-700 dark:text-[#00f0ff]">
                {mission.targetConfig.totalTargetHours || mission.targetHours || 0}h
              </span>
            </div>
          )}

          {mission.targetConfig.mode === 'custom' && (
            <div className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-black/30 border border-slate-200 dark:border-white/5">
              <span className="font-hud text-[9px] text-slate-600 dark:text-slate-400 uppercase tracking-wider block mb-1">
                Custom Strategy Notes:
              </span>
              <p className="font-body text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {mission.targetConfig.customTargetDescription ||
                  'Custom scheduling rules apply.'}
              </p>
            </div>
          )}
        </div>
      )}

      {/* ═════════════════════════════════════ */}
      {/* STREAK & CONSISTENCY CARD             */}
      {/* ═════════════════════════════════════ */}
                {streak &&
                  ((streak.totalFollowed ?? 0) > 0 ||
                    (streak.totalMissed ?? 0) > 0 ||
                    (streak.currentStreak ?? 0) > 0 ||
                    streakHistoryEntries.length > 0) && (
            <div className="hud-card p-4 sm:p-5 mb-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Flame className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <span className="font-hud text-[10px] uppercase tracking-[2px] text-slate-700 dark:text-slate-300 font-bold">
                    Strike Rate & Consistency Scorecard
                  </span>
                </div>
                <span className="font-data text-xs text-amber-700 dark:text-amber-300 font-bold">
                  {consistencyPercent}% Consistency
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                <div className="p-2.5 rounded-xl bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/5 text-center">
                  <span className="font-data text-lg font-bold text-amber-600 dark:text-amber-400 block">
                    {streak.currentStreak || 0}
                  </span>
                  <span className="font-data text-[8px] text-slate-500 uppercase tracking-wider">
                    Active Days Streak
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/5 text-center">
                  <span className="font-data text-lg font-bold text-purple-600 dark:text-purple-400 block">
                    {streak.longestStreak || 0}
                  </span>
                  <span className="font-data text-[8px] text-slate-500 uppercase tracking-wider">
                    Record Streak
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/5 text-center">
                  <span className="font-data text-lg font-bold text-emerald-600 dark:text-emerald-400 block">
                    {streak.totalFollowed || 0}
                  </span>
                  <span className="font-data text-[8px] text-slate-500 uppercase tracking-wider">
                    Days Followed
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/5 text-center">
                  <span className="font-data text-lg font-bold text-rose-600 dark:text-rose-400 block">
                    {streak.totalMissed || 0}
                  </span>
                  <span className="font-data text-[8px] text-slate-500 uppercase tracking-wider">
                    Days Cheated / Missed
                  </span>
                </div>
              </div>

              {totalStreakDays > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-1 text-[8px] font-data text-slate-500 dark:text-slate-400">
                    <span>Followed: {streakFollowed}d</span>
                    <span>Missed: {streakMissed}d</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-rose-200 dark:bg-rose-500/40 overflow-hidden flex">
                    <div
                      className="h-full bg-emerald-600 dark:bg-emerald-400 rounded-l"
                      style={{ width: `${consistencyPercent}%` }}
                    />
                  </div>
                </div>
              )}

              {streakHistoryEntries.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-3 pt-3 border-t border-slate-200 dark:border-white/5">
                  {streakHistoryEntries.map((entry, idx) => (
                    <span
                      key={idx}
                      className="font-data text-[8px] px-2 py-0.5 rounded bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300"
                    >
                      {entry.date || 'Day'}: {entry.status || 'logged'}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

        {/* ═════════════════════════════════════ */}
        {/* WEEKLY ACTIVITY CHART                 */}
        {/* ═════════════════════════════════════ */}
        <div className="hud-card p-4 sm:p-5 mb-6">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-1 h-4 bg-sky-600/70 dark:bg-[#00f0ff]/60 rounded-full" />
            <span className="font-hud text-[10px] uppercase tracking-[2px] text-slate-700 dark:text-slate-300 font-bold">
              Weekly Activity (Focus Hours)
            </span>
          </div>

          <div className="flex items-end gap-1.5 sm:gap-2 h-28 sm:h-32">
            {weeklyBreakdown.map((day, i) => {
              const heightPercent = maxBarMinutes > 0 ? (day.minutes / maxBarMinutes) * 100 : 0

              return (
                <div key={i} className="flex-1 flex flex-col items-center gap-1">
                  <span className="font-data text-[8px] text-slate-500 dark:text-slate-400">
                    {day.minutes > 0 ? formatHours(day.minutes) : ''}
                  </span>
                  <div className="w-full flex-1 flex items-end">
                    <div
                      className="w-full rounded-t transition-all duration-500"
                      style={{
                        height: `${Math.max(heightPercent, 4)}%`,
                        backgroundColor: day.minutes > 0 ? projectColor : 'var(--td-track-bg)',
                        boxShadow: day.minutes > 0 ? `0 0 8px ${projectColor}40` : 'none',
                        minHeight: '4px',
                      }}
                    />
                  </div>
                  <span className="font-data text-[9px] text-slate-500">{day.label}</span>
                </div>
              )
            })}
          </div>
        </div>

        {/* ═════════════════════════════════════ */}
        {/* RELATIONAL DATA HUB                   */}
        {/* ═════════════════════════════════════ */}
        <MissionRelationsSection
          project={mission.project}
          books={books}
          chapters={chapters}
          relatedNotes={relatedNotes}
          relatedFlashCards={relatedFlashCards}
          habits={habits}
          schedules={schedules}
          testScores={testScores}
          recentNotes={recentNotes}
          recentFlashCards={recentFlashCards}
        />

        {/* ═════════════════════════════════════ */}
        {/* MISSION PLANNERS                      */}
        {/* ═════════════════════════════════════ */}
        <div className="hud-card p-4 sm:p-5 mb-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-1 h-4 bg-purple-600/70 dark:bg-purple-500/60 rounded-full" />
              <Layers className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
              <span className="font-hud text-[10px] uppercase tracking-[2px] text-slate-700 dark:text-slate-300 font-bold">
                Mission Planners
              </span>
              <span className="font-data text-[9px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400">
                {planners.length}
              </span>
            </div>
          </div>

          {planners.length === 0 ? (
            <p className="font-data text-[11px] text-slate-500 text-center py-6">
              No legacy mission planners linked yet. Use Tactical Planners below to create canvas plans.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {planners.map((p) => (
                <div
                  key={p.id}
                  className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-black/30 border border-slate-200 dark:border-white/5 hover:border-purple-400 dark:hover:border-purple-500/30 transition-all"
                  style={{ borderLeftColor: p.color || '#0284c7', borderLeftWidth: '3px' }}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {PLANNER_TYPE_ICONS[p.planType] || (
                        <ListChecks className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                      )}
                      <span className="font-hud text-[11px] text-slate-800 dark:text-slate-200 font-bold truncate">
                        {p.title}
                      </span>
                    </div>
                    <span className="font-hud text-[7px] px-1.5 py-0.5 rounded bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 uppercase">
                      {p.planType}
                    </span>
                  </div>
                  {p.description && (
                    <p className="font-body text-[10px] text-slate-600 dark:text-slate-400 line-clamp-2 mb-2">
                      {p.description}
                    </p>
                  )}
                  <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-200 dark:border-white/5 text-[8px] font-data text-slate-500">
                    <span className="uppercase tracking-wider">Status: {p.status}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ═════════════════════════════════════ */}
        {/* TACTICAL PLANNERS (new canvas-based)  */}
        {/* ═════════════════════════════════════ */}
        <PlannerSection
          planners={canvasPlanners}
          missionId={mission.id}
          missionSlug={mission.slug || undefined}
          missionTitle={mission.title}
        />

        {/* ═════════════════════════════════════ */}
        {/* RECENT TIME LOGS                      */}
        {/* ═════════════════════════════════════ */}
        <div className="hud-card p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <div className="w-1 h-4 bg-amber-500/70 dark:bg-amber-500/60 rounded-full" />
              <span className="font-hud text-[10px] uppercase tracking-[2px] text-slate-700 dark:text-slate-300 font-bold">
                Mission Time Logs
              </span>
            </div>
            <span className="font-data text-[9px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400">
              {timeLogs.length}
            </span>
          </div>

          {timeLogs.length === 0 ? (
            <p className="font-data text-[11px] text-slate-500 text-center py-6">
              No time logs recorded for this mission yet. Start an OPS timer session to log focused time!
            </p>
          ) : (
            <div
              className="overflow-y-auto hud-scroll border border-slate-200 dark:border-white/10 rounded-xl bg-slate-50/90 dark:bg-black/20"
              style={{ maxHeight: '260px' }}
            >
              <div className="divide-y divide-slate-200 dark:divide-white/5">
                {timeLogs.slice(0, 30).map((tl) => (
                  <div
                    key={tl.id}
                    className="flex items-center justify-between gap-3 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <span className="font-body text-[11px] text-slate-700 dark:text-slate-300 block truncate">
                        {tl.description || tl.category}
                      </span>
                      <span className="font-data text-[8px] text-slate-500">
                        {getRelativeTime(tl.startTime)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-data text-[10px] font-bold text-sky-700 dark:text-[#00f0ff]">
                        {formatHours(tl.duration)}
                      </span>
                      <span className="font-hud text-[7px] px-1.5 py-0.5 rounded bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 uppercase">
                        {tl.category}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
