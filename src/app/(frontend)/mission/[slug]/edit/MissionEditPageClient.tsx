'use client'

import React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, FolderKanban, ShieldAlert, Target } from 'lucide-react'
import { MissionEditForm } from '@/components/Missions/MissionEditForm'
import type { MissionDetailData, MissionDetailRecord } from '@/lib/missionDetailServer'

interface MissionEditPageClientProps {
  data: MissionDetailData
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

/**
 * Dedicated full-page Mission Edit view (`/mission/[slug]/edit`).
 * Modifies mission metadata, status, categories, targets, streaks, and notes;
 * never exposes a delete button.
 */
export const MissionEditPageClient: React.FC<MissionEditPageClientProps> = ({ data }) => {
  const router = useRouter()
  const { mission, canEdit, projectOptions, missionTypeOptions, categoryOptions } = data

  const detailPath = `/mission/${encodeURIComponent(mission.slug || String(mission.id))}`
  const projectColor = mission.project?.color || '#0284c7'
  const emoji =
    (mission.missionType?.presetIcon && PRESET_ICON_EMOJI[mission.missionType.presetIcon]) ||
    (mission.type && PRESET_ICON_EMOJI[mission.type]) ||
    '🎯'

  const handleSaved = (updated: MissionDetailRecord) => {
    const nextPath = `/mission/${encodeURIComponent(updated.slug || String(updated.id))}?updated=1`
    router.push(nextPath)
    router.refresh()
  }

  return (
    <div className="hud-bg min-h-screen text-slate-800 dark:text-slate-100 font-body">
      <div className="scanline-overlay" />

      <div className="relative z-10 max-w-4xl mx-auto px-3 sm:px-6 pt-6 sm:pt-8 pb-32 sm:pb-36">
        {/* Top Navigation Row */}
        <div className="flex items-center justify-between mb-6 gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <Link
              href={detailPath}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-white/80 dark:bg-white/5 border border-slate-200 dark:border-white/10 hover:border-sky-400 dark:hover:border-[#00f0ff]/30 hover:bg-slate-100 dark:hover:bg-white/10 transition-all group shadow-sm dark:shadow-none"
            >
              <ArrowLeft className="w-4 h-4 text-slate-500 dark:text-slate-400 group-hover:text-sky-600 dark:group-hover:text-[#00f0ff] transition-colors" />
              <span className="font-hud text-[10px] uppercase tracking-wider text-slate-600 dark:text-slate-400 group-hover:text-sky-700 dark:group-hover:text-[#00f0ff] transition-colors">
                Back to Mission
              </span>
            </Link>

            <Link
              href="/missions"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/80 dark:bg-white/5 border border-slate-200 dark:border-white/10 hover:border-sky-400 dark:hover:border-[#00f0ff]/30 text-slate-600 dark:text-slate-400 hover:text-sky-700 dark:hover:text-[#00f0ff] transition-all font-hud text-[10px] uppercase tracking-wider shadow-sm dark:shadow-none"
            >
              <Target className="w-3.5 h-3.5" />
              All Missions
            </Link>
          </div>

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
        </div>

        {/* Admin Override Notice (if set) */}
        {mission.adminStatus && mission.adminStatus !== 'none' && (
          <div
            className={`flex items-center gap-3 px-4 py-3 rounded-xl border mb-6 ${
              mission.adminStatus === 'terminated'
                ? 'bg-rose-50 border-rose-300 text-rose-800 dark:bg-rose-500/10 dark:border-rose-500/40 dark:text-rose-300'
                : 'bg-sky-50 border-sky-300 text-sky-800 dark:bg-[#00f0ff]/10 dark:border-[#00f0ff]/40 dark:text-[#00f0ff]'
            }`}
          >
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <div>
              <span className="font-hud text-[10px] uppercase tracking-[2px] font-bold block">
                {mission.adminStatus === 'terminated'
                  ? 'Admin Force-Terminated'
                  : 'Admin Verified Complete'}
              </span>
              <span className="font-data text-[9px] opacity-80">
                Admin override fields can only be changed from the /super-master panel.
              </span>
            </div>
          </div>
        )}

        {/* Main Edit Container Card */}
        <div
          className="hud-card relative overflow-hidden p-5 sm:p-6"
          style={{
            borderLeftColor: projectColor,
            borderLeftWidth: '4px',
          }}
        >
          <div className="flex items-center gap-3 pb-5 mb-5 border-b border-slate-200 dark:border-white/10">
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border text-xl"
              style={{
                backgroundColor: `${projectColor}15`,
                borderColor: `${projectColor}40`,
              }}
            >
              {emoji}
            </div>
            <div className="min-w-0">
              <span className="font-hud text-[9px] uppercase tracking-[2px] text-sky-700 dark:text-[#00f0ff] font-bold block">
                Edit Mission Configuration
              </span>
              <h1 className="font-hud text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 truncate">
                {mission.title}
              </h1>
            </div>
          </div>

          <MissionEditForm
            mission={mission}
            canEdit={canEdit}
            projectOptions={projectOptions}
            missionTypeOptions={missionTypeOptions}
            categoryOptions={categoryOptions}
            onCancel={() => router.push(detailPath)}
            onSaved={handleSaved}
          />
        </div>
      </div>
    </div>
  )
}
