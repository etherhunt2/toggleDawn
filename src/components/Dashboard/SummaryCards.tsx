'use client'

import React from 'react'
import Link from 'next/link'

export interface SummaryCardsProps {
  readingNoteTitle?: string
  readingNoteSlug?: string
  plannerCount?: number
  summaryCount?: number
  missionProgress?: number
  goalsProgress?: number
  onManagePlanner?: () => void
  onManageMissions?: () => void
  onManageGoals?: () => void
}

export const SummaryCards: React.FC<SummaryCardsProps> = ({
  readingNoteTitle = 'Summary: last Reading Notes, Rotational Dynamics and Kinematics...',
  readingNoteSlug = 'moment-of-inertia-formulas',
  plannerCount = 2,
  summaryCount = 16,
  missionProgress = 62,
  goalsProgress = 78,
  onManagePlanner,
  onManageMissions,
  onManageGoals,
}) => {
  return (
    <div className="grid grid-cols-2 gap-3 w-full">
      {/* 1. Last Intel Brief */}
      <div className="hud-card-3d corner-brackets p-3.5 sm:p-4 flex flex-col justify-between relative">
        <span className="stamp-classified">INTEL</span>
        <div>
          <h4 className="font-hud text-[9px] sm:text-[10px] tracking-[2px] text-sky-700 dark:text-[#00f0ff]/70 uppercase mb-2 font-bold">
            Last Intel Brief
          </h4>
          <p className="font-body text-[11px] sm:text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed mb-4">
            {readingNoteTitle}
          </p>
        </div>
        <Link
          href={`/books/${readingNoteSlug}`}
          className="hud-btn w-full py-2 rounded-lg text-[10px] text-center block font-semibold"
        >
          Continue
        </Link>
      </div>

      {/* 2. Ops Planner */}
      <div className="hud-card-3d corner-brackets p-3.5 sm:p-4 flex flex-col justify-between relative">
        <span className="stamp-classified">OPS</span>
        <div>
          <h4 className="font-hud text-[9px] sm:text-[10px] tracking-[2px] text-sky-700 dark:text-[#00f0ff]/70 uppercase mb-2 font-bold">
            Ops Planner
          </h4>
          <div className="font-data text-xs text-slate-700 dark:text-slate-300 space-y-1 mb-4">
            <p>
              PLANS: <span className="text-sky-700 dark:text-[#00f0ff] font-bold">{plannerCount}</span>
            </p>
            <p>
              BRIEFS: <span className="text-sky-700 dark:text-[#00f0ff] font-bold">{summaryCount}</span>
            </p>
          </div>
        </div>
        <button type="button" onClick={onManagePlanner} className="hud-btn w-full py-2 rounded-lg text-[10px] font-semibold cursor-pointer">
          Manage
        </button>
      </div>

      {/* 3. Mission Status */}
      <div className="hud-card-3d corner-brackets p-3.5 sm:p-4 flex flex-col justify-between relative">
        <span className="stamp-classified">PRIORITY</span>
        <div>
          <h4 className="font-hud text-[9px] sm:text-[10px] tracking-[2px] text-amber-700 dark:text-amber-500/70 uppercase mb-1.5 font-bold">
            Mission Status
          </h4>
          <div className="flex items-center justify-between mb-1">
            <span className="font-data text-[10px] text-amber-700/80 dark:text-amber-400/60">PROGRESS</span>
            <span className="font-data text-xs text-amber-700 dark:text-amber-400 font-bold">{missionProgress}%</span>
          </div>
          <div className="w-full h-1.5 bg-slate-200 dark:bg-black/40 rounded-full overflow-hidden mb-4">
            <div
              style={{ width: `${missionProgress}%` }}
              className="h-full bg-gradient-to-r from-amber-500 to-amber-400 dark:from-amber-600 dark:to-amber-400 rounded-full progress-glow shadow-[0_0_8px_rgba(245,158,11,0.35)] dark:shadow-[0_0_8px_rgba(245,158,11,0.5)] transition-all duration-500"
            />
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <Link
            href="/missions"
            className="hud-btn flex-1 py-2 rounded-lg text-[10px] text-center block font-semibold"
          >
            All Missions
          </Link>
          <button type="button" onClick={onManageMissions} className="hud-btn py-2 px-2.5 rounded-lg text-[10px] font-semibold cursor-pointer">
            +
          </button>
        </div>
      </div>

      {/* 4. Objective Tracker */}
      <div className="hud-card-3d corner-brackets p-3.5 sm:p-4 flex flex-col justify-between relative">
        <span className="stamp-classified">ACTIVE</span>
        <div>
          <h4 className="font-hud text-[9px] sm:text-[10px] tracking-[2px] text-sky-700 dark:text-[#00f0ff]/70 uppercase mb-1.5 font-bold">
            Objective Tracker
          </h4>
          <div className="flex items-center justify-between mb-1">
            <span className="font-data text-[10px] text-sky-700/80 dark:text-[#00f0ff]/60">PROGRESS</span>
            <span className="font-data text-xs text-sky-700 dark:text-[#00f0ff] font-bold">{goalsProgress}%</span>
          </div>
          <div className="w-full h-1.5 bg-slate-200 dark:bg-black/40 rounded-full overflow-hidden mb-4">
            <div
              style={{ width: `${goalsProgress}%` }}
              className="h-full bg-gradient-to-r from-sky-600 to-sky-400 dark:from-cyan-600 dark:to-[#00f0ff] rounded-full progress-glow shadow-[0_0_8px_rgba(2,132,199,0.3)] dark:shadow-[0_0_8px_rgba(0,240,255,0.5)] transition-all duration-500"
            />
          </div>
        </div>
        <button type="button" onClick={onManageGoals} className="hud-btn w-full py-2 rounded-lg text-[10px] font-semibold cursor-pointer">
          Manage
        </button>
      </div>
    </div>
  )
}
