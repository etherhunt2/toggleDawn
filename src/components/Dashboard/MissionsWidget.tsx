'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  ChevronRight,
  Clock,
  Crosshair,
  Target,
} from 'lucide-react'
import type { DashboardData } from './types'

type MissionFilterTab = 'active' | 'inactive' | 'completed'

interface MissionsWidgetProps {
  missions?: DashboardData['missions']
  projects?: DashboardData['projects']
  timeLogs?: DashboardData['timeLogs']
}

const PRIORITY_RANK: Record<string, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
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

const STATUS_BADGE_STYLES: Record<string, string> = {
  active:
    'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/40',
  planning:
    'bg-sky-100 text-sky-800 border-sky-300 dark:bg-blue-500/20 dark:text-blue-300 dark:border-blue-500/40',
  paused:
    'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40',
  archived:
    'bg-slate-200 text-slate-700 border-slate-300 dark:bg-slate-500/20 dark:text-slate-400 dark:border-slate-500/40',
  completed:
    'bg-cyan-100 text-cyan-800 border-cyan-300 dark:bg-[#00f0ff]/20 dark:text-[#00f0ff] dark:border-[#00f0ff]/40',
  terminated:
    'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-500/20 dark:text-rose-300 dark:border-rose-500/40',
  'admin-completed':
    'bg-cyan-100 text-cyan-800 border-cyan-300 dark:bg-[#00f0ff]/20 dark:text-[#00f0ff] dark:border-[#00f0ff]/40',
}

const FILTER_TABS: ReadonlyArray<{ id: MissionFilterTab; label: string }> = [
  { id: 'active', label: 'Active' },
  { id: 'inactive', label: 'Inactive' },
  { id: 'completed', label: 'Completed' },
]

/** Classifies a mission into active, inactive, or completed bucket for the dashboard toggle. */
export function classifyMissionBucket(
  status?: string | null,
  adminStatus?: string | null,
): MissionFilterTab {
  if (adminStatus === 'admin-completed' || status === 'completed') {
    return 'completed'
  }
  if (
    adminStatus === 'terminated' ||
    status === 'paused' ||
    status === 'planning' ||
    status === 'archived'
  ) {
    return 'inactive'
  }
  return 'active'
}

function formatDurationCompact(minutes: number): string {
  if (minutes <= 0) return '0m'
  if (minutes < 60) return `${Math.round(minutes)}m`
  const h = Math.floor(minutes / 60)
  const m = Math.round(minutes % 60)
  return m > 0 ? `${h}h ${m}m` : `${h}h`
}

/**
 * Dashboard right-column widget showing the top 3 missions with progress bars
 * and a toggle between active, inactive, and completed missions.
 */
export const MissionsWidget: React.FC<MissionsWidgetProps> = ({
  missions = [],
  projects = [],
  timeLogs = [],
}) => {
  const [selectedTab, setSelectedTab] = useState<MissionFilterTab>('active')

  const projectMap = useMemo(() => {
    const map = new Map<string, { title: string; color?: string | null }>()
    for (const p of projects) {
      map.set(String(p.id), { title: p.title, color: p.color })
    }
    return map
  }, [projects])

  const loggedMinutesByMission = useMemo(() => {
    const map = new Map<string, number>()
    for (const tl of timeLogs) {
      if (tl.mission === null || tl.mission === undefined) continue
      const key = String(tl.mission)
      map.set(key, (map.get(key) || 0) + (tl.duration || 0))
    }
    return map
  }, [timeLogs])

  const counts = useMemo(() => {
    const result: Record<MissionFilterTab, number> = {
      active: 0,
      inactive: 0,
      completed: 0,
    }
    for (const m of missions) {
      result[classifyMissionBucket(m.status, m.adminStatus)] += 1
    }
    return result
  }, [missions])

  const topThreeMissions = useMemo(() => {
    return missions
      .filter((m) => classifyMissionBucket(m.status, m.adminStatus) === selectedTab)
      .map((m) => {
        const loggedMinutes = loggedMinutesByMission.get(String(m.id)) || 0
        const targetHours =
          m.targetConfig?.totalTargetHours ||
          m.targetHours ||
          m.targetConfig?.weeklyTotalTarget ||
          m.targetConfig?.dailyTargetHours ||
          0
        const localProgress =
          targetHours > 0
            ? Math.min(100, Math.round((loggedMinutes / 60 / targetHours) * 100))
            : 0
        const rawProgress =
          typeof m.computedProgress === 'number' && m.computedProgress > 0
            ? m.computedProgress
            : m.status === 'completed' || m.adminStatus === 'admin-completed'
              ? 100
              : localProgress
        const progress = Math.max(0, Math.min(100, Math.round(rawProgress)))
        const linkedProject =
          m.project !== null && m.project !== undefined
            ? projectMap.get(String(m.project)) || null
            : null

        return {
          ...m,
          loggedMinutes,
          targetHours,
          progress,
          linkedProject,
        }
      })
      .sort((a, b) => {
        const rankDiff =
          (PRIORITY_RANK[a.priority || 'medium'] ?? 2) -
          (PRIORITY_RANK[b.priority || 'medium'] ?? 2)
        if (rankDiff !== 0) return rankDiff
        const aTime = a.updatedAt ? new Date(a.updatedAt).getTime() : 0
        const bTime = b.updatedAt ? new Date(b.updatedAt).getTime() : 0
        if (bTime !== aTime) return bTime - aTime
        return b.progress - a.progress
      })
      .slice(0, 3)
  }, [missions, selectedTab, loggedMinutesByMission, projectMap])

  return (
    <div className="hud-card-3d corner-brackets p-4 flex flex-col gap-3">
      {/* Header Row: Title + View All CTA */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-sky-100 border border-sky-300 dark:bg-[#00f0ff]/10 dark:border-[#00f0ff]/30 flex items-center justify-center shrink-0">
            <Target className="w-3.5 h-3.5 text-sky-700 dark:text-[#00f0ff]" />
          </div>
          <div className="min-w-0">
            <h3 className="font-hud text-[11px] uppercase tracking-[2px] text-slate-900 dark:text-slate-100 font-bold truncate">
              Missions Feed
            </h3>
            <p className="font-data text-[9px] text-slate-500 dark:text-slate-400">
              Top {Math.min(3, counts[selectedTab])} of {counts[selectedTab]} {selectedTab}
            </p>
          </div>
        </div>

        <Link
          href="/missions"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-600 text-white hover:bg-sky-700 dark:bg-[#00f0ff]/15 dark:text-[#00f0ff] dark:border dark:border-[#00f0ff]/35 dark:hover:bg-[#00f0ff]/25 font-hud text-[9px] uppercase tracking-wider font-bold transition-colors shrink-0"
        >
          View All
          <ArrowRight className="w-3 h-3" />
        </Link>
      </div>

      {/* 3-State Status Toggle: Active / Inactive / Completed */}
      <div
        role="tablist"
        aria-label="Filter dashboard missions by status"
        className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100/90 dark:bg-black/40 border border-slate-200 dark:border-white/10"
      >
        {FILTER_TABS.map((tab) => {
          const isSelected = selectedTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setSelectedTab(tab.id)}
              className={`px-2 py-1.5 rounded-lg font-hud text-[9px] uppercase tracking-wider font-semibold transition-all cursor-pointer flex items-center justify-center gap-1 ${
                isSelected
                  ? 'bg-white text-sky-700 border border-sky-300 shadow-sm dark:bg-[#00f0ff]/15 dark:text-[#00f0ff] dark:border-[#00f0ff]/40 dark:shadow-none'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 border border-transparent'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`font-data text-[8px] px-1 py-0.2 rounded ${
                  isSelected
                    ? 'bg-sky-100 text-sky-700 dark:bg-[#00f0ff]/20 dark:text-[#00f0ff]'
                    : 'bg-slate-200/80 text-slate-600 dark:bg-white/5 dark:text-slate-500'
                }`}
              >
                {counts[tab.id]}
              </span>
            </button>
          )
        })}
      </div>

      {/* Top 3 Missions List */}
      {topThreeMissions.length === 0 ? (
        <div className="py-6 px-3 rounded-xl bg-slate-50/80 dark:bg-black/25 border border-dashed border-slate-200 dark:border-white/10 text-center">
          <Crosshair className="w-6 h-6 text-slate-400 dark:text-slate-600 mx-auto mb-1.5" />
          <p className="font-hud text-[10px] uppercase tracking-wider text-slate-600 dark:text-slate-400 font-semibold">
            No {selectedTab} missions
          </p>
          <p className="font-data text-[9px] text-slate-500 mt-0.5">
            Switch filter above or inspect all missions on the archive page.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {topThreeMissions.map((m) => {
            const accentColor = m.linkedProject?.color || '#0284c7'
            const emoji =
              (m.missionType?.presetIcon && PRESET_ICON_EMOJI[m.missionType.presetIcon]) ||
              (m.type && PRESET_ICON_EMOJI[m.type]) ||
              '🎯'
            const effectiveStatus =
              m.adminStatus && m.adminStatus !== 'none' ? m.adminStatus : m.status || 'active'

            return (
              <Link
                key={m.id}
                href={`/mission/${m.slug || m.id}`}
                className="group block rounded-xl bg-slate-50/90 hover:bg-sky-50/70 dark:bg-black/30 dark:hover:bg-white/[0.04] border border-slate-200 hover:border-sky-400 dark:border-white/10 dark:hover:border-[#00f0ff]/40 p-3 transition-all"
                style={{ borderLeftColor: accentColor, borderLeftWidth: '3px' }}
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-sm shrink-0" aria-hidden="true">
                      {emoji}
                    </span>
                    <div className="min-w-0">
                      <span className="font-hud text-[11px] font-bold text-slate-900 dark:text-slate-100 group-hover:text-sky-700 dark:group-hover:text-[#00f0ff] transition-colors truncate block">
                        {m.title}
                      </span>
                      <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                        {m.linkedProject && (
                          <span className="font-data text-[8px] text-slate-500 dark:text-slate-400 truncate max-w-[140px]">
                            {m.linkedProject.title}
                          </span>
                        )}
                        <span
                          className={`font-hud text-[7px] px-1.5 py-0.2 rounded border uppercase tracking-wider ${STATUS_BADGE_STYLES[effectiveStatus] || STATUS_BADGE_STYLES.active}`}
                        >
                          {effectiveStatus}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {m.loggedMinutes > 0 && (
                      <span className="font-data text-[9px] text-slate-600 dark:text-slate-400 flex items-center gap-0.5">
                        <Clock className="w-2.5 h-2.5 text-sky-600 dark:text-[#00f0ff]/70" />
                        {formatDurationCompact(m.loggedMinutes)}
                      </span>
                    )}
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-600 group-hover:text-sky-700 dark:group-hover:text-[#00f0ff] transition-colors" />
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-black/60 border border-slate-300/60 dark:border-white/5 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${m.progress}%`,
                        backgroundColor: accentColor,
                        boxShadow: `0 0 6px ${accentColor}45`,
                      }}
                    />
                  </div>
                  <span className="font-data text-[9px] font-bold text-slate-700 dark:text-slate-300 w-8 text-right shrink-0">
                    {m.progress}%
                  </span>
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
