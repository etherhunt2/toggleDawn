'use client'

import React, { useState, useEffect } from 'react'
import { Search } from 'lucide-react'
import { HUDHeader } from './HUDHeader'
import { QuickActions } from './QuickActions'
import { QuickInputRow } from './QuickInputRow'
import { AnalyticsChart } from './AnalyticsChart'
import { SummaryCards } from './SummaryCards'
import { ScheduleView } from './ScheduleView'
import { PieChartComponent } from './PieChart'
import { FlashCardWidget } from './FlashCardWidget'
import { GoogleTasksWidget } from './GoogleTasksWidget'
import { MissionsWidget } from './MissionsWidget'
import { DashboardSearchTerminal } from './DashboardSearchTerminal'
import { OpsTimerManageModal } from './OpsTimer/OpsTimerManageModal'
import { PomodoroRatingPrompt } from './OpsTimer/PomodoroRatingPrompt'
import { ProjectOverview } from './ProjectOverview'
import type { DashboardData } from './types'
import {
  useAuthStore,
  useNotesStore,
  useTimeLogStore,
  useTestScoreStore,
  useScheduleStore,
  useOpsTimerStore,
  useDashboardUIStore,
} from '@/stores'

export interface DashboardProps {
  initialData?: DashboardData
}

export const Dashboard: React.FC<DashboardProps> = ({ initialData }) => {
  const activeTab = useDashboardUIStore((s) => s.activeTab)
  const setActiveTab = useDashboardUIStore((s) => s.setActiveTab)
  const setActiveModal = useDashboardUIStore((s) => s.setActiveModal)
  const triggerReward = useDashboardUIStore((s) => s.triggerReward)
  const setRelationOptions = useDashboardUIStore((s) => s.setRelationOptions)
  const setUserPreferences = useDashboardUIStore((s) => s.setUserPreferences)
  const missionProgress = useDashboardUIStore((s) => s.missionProgress)
  const goalsProgress = useDashboardUIStore((s) => s.goalsProgress)
  const lastNoteSummary = useDashboardUIStore((s) => s.lastNoteSummary)

  // Prime Zustand stores with SSR initialData on mount
  useEffect(() => {
    setRelationOptions(
      initialData?.projects?.map((p) => ({ id: p.id, title: p.title })),
      initialData?.missions?.map((m) => ({ id: m.id, title: m.title })),
    )
    if (initialData?.user?.preferences) {
      setUserPreferences(initialData.user.preferences)
    }
    if (typeof window !== 'undefined' && window.location.search.includes('tab=schedule')) {
      setActiveTab('schedule')
    }

    if (initialData?.user && initialData.user.id) {
      useAuthStore.setState((s) => ({
        user: {
          ...s.user,
          id: Number(initialData.user!.id),
          email: initialData.user!.email || '',
          name: initialData.user!.name || undefined,
          profileImageUrl: initialData.user!.profileImageUrl || s.user?.profileImageUrl || null,
          authProvider: initialData.user!.authProvider || s.user?.authProvider || 'local',
        },
        isAuthenticated: true,
      }))
    }
    const initNotes = initialData?.notes
    if (initNotes && initNotes.length > 0) {
      useNotesStore.setState((s) => ({
        notes: s.notes.length > 0 ? s.notes : (initNotes as any),
        totalDocs: Math.max(s.totalDocs, initNotes.length),
      }))
    }
    const initLogs = initialData?.timeLogs
    if (initLogs && initLogs.length > 0) {
      useTimeLogStore.setState((s) => ({
        logs: s.logs.length > 0 ? s.logs : (initLogs as any),
        totalDocs: Math.max(s.totalDocs, initLogs.length),
      }))
    }
    const initTestScores = initialData?.testScores
    if (initTestScores && initTestScores.length > 0) {
      useTestScoreStore.setState((s) => ({
        scores: s.scores.length > 0 ? s.scores : (initTestScores as any),
        totalDocs: Math.max(s.totalDocs, initTestScores.length),
      }))
    }
    const initExams = initialData?.exams
    if (initExams && initExams.length > 0) {
      useTestScoreStore.setState((s) => ({
        exams: s.exams.length > 0 ? s.exams : (initExams as any),
      }))
    }
  }, [initialData, setActiveTab, setRelationOptions, setUserPreferences])

  // Zustand subscriptions
  const notes = useNotesStore((s) => s.notes)
  const scheduleEvents = useScheduleStore((s) => s.events)

  const [readingNoteTitle, setReadingNoteTitle] = useState(
    initialData?.notes?.[0]?.title
      ? `Summary: ${initialData.notes[0].title}`
      : 'Summary: last Reading Notes, Rotational Dynamics and Kinematics...',
  )
  const [readingNoteSlug, setReadingNoteSlug] = useState(
    initialData?.notes?.[0]?.slug || 'moment-of-inertia-formulas',
  )

  // Sync note title if notes or quick capture updates
  useEffect(() => {
    if (lastNoteSummary?.title) {
      setReadingNoteTitle(`Summary: ${lastNoteSummary.title}`)
      if (lastNoteSummary.slug) setReadingNoteSlug(lastNoteSummary.slug)
    }
  }, [lastNoteSummary])

  useEffect(() => {
    if (notes.length > 0 && notes[0]?.title) {
      setReadingNoteTitle(`Summary: ${notes[0].title}`)
      if (notes[0].slug) setReadingNoteSlug(notes[0].slug)
    }
  }, [notes])

  // OPS Timer subscriptions
  const isManageModalOpen = useOpsTimerStore((s) => s.isManageModalOpen)
  const openManageModal = useOpsTimerStore((s) => s.openManageModal)
  const closeManageModal = useOpsTimerStore((s) => s.closeManageModal)
  const syncWithDatabase = useOpsTimerStore((s) => s.syncWithDatabase)

  // Sync last paused session from database on mount / login
  useEffect(() => {
    syncWithDatabase()

    const handleSessionComplete = (e: Event) => {
      const detail = (e as CustomEvent)?.detail
      triggerReward(
        `OBJECTIVE COMPLETE // ${detail?.targetTitle || 'SPRINT'} (${detail?.durationMinutes || 25}M)`,
        75,
      )
    }

    const handleSessionQuit = (e: Event) => {
      const detail = (e as CustomEvent)?.detail
      triggerReward(
        `SESSION QUIT // ${detail?.elapsedMinutes || 0}M SAVED FOR ${detail?.targetTitle || 'OBJECTIVE'}`,
        15,
      )
    }

    const handleSessionTerminated = (e: Event) => {
      const detail = (e as CustomEvent)?.detail
      triggerReward(
        `SESSION TERMINATED // ALL DATA DESTROYED FOR ${detail?.targetTitle || 'OBJECTIVE'}`,
        0,
      )
    }

    window.addEventListener('toggledawn:session-complete', handleSessionComplete)
    window.addEventListener('toggledawn:session-quit', handleSessionQuit)
    window.addEventListener('toggledawn:session-terminated', handleSessionTerminated)

    return () => {
      window.removeEventListener('toggledawn:session-complete', handleSessionComplete)
      window.removeEventListener('toggledawn:session-quit', handleSessionQuit)
      window.removeEventListener('toggledawn:session-terminated', handleSessionTerminated)
    }
  }, [syncWithDatabase, triggerReward])

  const handleSaveQuickNote = async (noteText: string) => {
    setReadingNoteTitle(`Summary: ${noteText}`)
    triggerReward('INTEL CAPTURED', 15)
    try {
      const created = await useNotesStore.getState().createNote({
        title: noteText.slice(0, 50),
        noteType: 'note',
      })
      if (created?.slug) setReadingNoteSlug(created.slug)
    } catch (_e) {}
  }

  return (
    <div className="hud-bg min-h-screen text-slate-900 dark:text-slate-100 font-body flex flex-col items-center justify-start relative">
      {/* Scanline Overlay */}
      <div className="scanline-overlay" />

      {/* Content Layer */}
      <div className="relative z-10 w-full max-w-6xl flex flex-col min-h-screen">
        {/* HUD Top Bar */}
        <HUDHeader
          userName={initialData?.user?.name || initialData?.user?.email?.split('@')[0]}
        />

        {/* Main Scrollable Area */}
        <div className="flex-1 px-3 sm:px-4 md:px-6 py-4 sm:py-6 pb-36 sm:pb-48 overflow-y-auto hud-scroll">
          {activeTab === 'schedule' ? (
            <ScheduleView
              onBackToHome={() => setActiveTab('home')}
              onOpenLogTimeModal={() => setActiveModal('time')}
            />
          ) : (
            <div className="space-y-5 sm:space-y-6">
              {/* Title + Search Row */}
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4">
                <div>
                  <h1 className="font-hud text-lg sm:text-2xl md:text-3xl font-bold tracking-wider text-sky-700 dark:text-[#00f0ff] text-glow-cyan uppercase">
                    ToggleDawn
                  </h1>
                  <p className="font-data text-[10px] sm:text-xs tracking-[2px] text-slate-600 dark:text-slate-500 mt-0.5 uppercase">
                    Intelligence Operations Dashboard
                  </p>
                </div>

                {/* Search Terminal Powered by Elasticsearch */}
                <DashboardSearchTerminal />
              </div>

              {/* Command Modules (Quick Actions) */}
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-1 h-4 bg-sky-600/75 dark:bg-[#00f0ff]/60 rounded-full" />
                  <span className="font-hud text-[9px] sm:text-[10px] tracking-[3px] text-sky-800/80 dark:text-[#00f0ff]/50 uppercase font-semibold">
                    Command Modules
                  </span>
                </div>
                <QuickActions onActionClick={(action) => setActiveModal(action)} />
              </div>

              {/* Desktop: 2-column grid / Mobile: stacked */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
                {/* Left Column */}
                <div className="lg:col-span-7 min-w-0 space-y-5 sm:space-y-6">
                  {/* Data Terminals (Quick Inputs) */}
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-1 h-4 bg-amber-600/75 dark:bg-amber-500/60 rounded-full" />
                      <span className="font-hud text-[9px] sm:text-[10px] tracking-[3px] text-amber-800/80 dark:text-amber-500/50 uppercase font-semibold">
                        Data Terminals
                      </span>
                    </div>
                    <QuickInputRow
                      onSaveQuickNote={handleSaveQuickNote}
                      onManageTime={() => openManageModal(1)}
                    />
                  </div>

                  {/* Intelligence Feed (Analytics) */}
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-1 h-4 bg-purple-600/75 dark:bg-purple-500/60 rounded-full" />
                      <span className="font-hud text-[9px] sm:text-[10px] tracking-[3px] text-purple-800/80 dark:text-purple-500/50 uppercase font-semibold">
                        Intelligence Feed
                      </span>
                    </div>
                    <AnalyticsChart onManageTests={() => setActiveModal('test-entry')} />
                  </div>

                  {/* Time Distribution (Pie Chart) */}
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-1 h-4 bg-sky-600/75 dark:bg-[#00f0ff]/60 rounded-full" />
                      <span className="font-hud text-[9px] sm:text-[10px] tracking-[3px] text-sky-800/80 dark:text-[#00f0ff]/50 uppercase font-semibold">
                        Time Distribution
                      </span>
                    </div>
                    <PieChartComponent timeLogs={initialData?.timeLogs?.map(l => ({
                      category: l.category,
                      duration: l.duration,
                      startTime: l.startTime,
                    }))} />
                  </div>

                  {/* Project Overview */}
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-1 h-4 bg-emerald-600/75 dark:bg-emerald-500/60 rounded-full" />
                      <span className="font-hud text-[9px] sm:text-[10px] tracking-[3px] text-emerald-800/80 dark:text-emerald-500/50 uppercase font-semibold">
                        Project Overview
                      </span>
                    </div>
                    <ProjectOverview
                      projects={initialData?.projects}
                      missions={initialData?.missions}
                      timeLogs={initialData?.timeLogs}
                      notes={initialData?.notes}
                    />
                  </div>
                </div>

                {/* Right Column */}
                <div className="lg:col-span-5 min-w-0 space-y-5 sm:space-y-6">
                  {/* Flash Cards Widget */}
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-1 h-4 bg-sky-600/75 dark:bg-[#00f0ff]/60 rounded-full" />
                      <span className="font-hud text-[9px] sm:text-[10px] tracking-[3px] text-sky-800/80 dark:text-[#00f0ff]/50 uppercase font-semibold">
                        Flash Cards
                      </span>
                    </div>
                    <FlashCardWidget />
                  </div>

                  {/* Situation Briefing (Summary Cards) */}
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-1 h-4 bg-emerald-600/75 dark:bg-emerald-500/60 rounded-full" />
                      <span className="font-hud text-[9px] sm:text-[10px] tracking-[3px] text-emerald-800/80 dark:text-emerald-500/50 uppercase font-semibold">
                        Situation Briefing
                      </span>
                    </div>
                    <SummaryCards
                      readingNoteTitle={readingNoteTitle}
                      readingNoteSlug={readingNoteSlug}
                      plannerCount={scheduleEvents.length > 0 ? scheduleEvents.length : 6}
                      summaryCount={notes.length > 0 ? notes.length : 6}
                      missionProgress={missionProgress}
                      goalsProgress={goalsProgress}
                      onManagePlanner={() => setActiveModal('goal')}
                      onManageMissions={() => setActiveModal('goal')}
                      onManageGoals={() => setActiveModal('goal')}
                    />
                  </div>

                  {/* Google Tasks (Replaced former Score Entry / TestEntryForm slot) */}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-1 h-4 bg-[#4285F4]/80 rounded-full" />
                      <span className="font-hud text-[9px] sm:text-[10px] tracking-[3px] text-sky-800/85 dark:text-[#00f0ff]/60 uppercase font-semibold">
                        Google Tasks
                      </span>
                    </div>
                    <GoogleTasksWidget
                      onTaskCompleted={(title) =>
                        triggerReward(`TASK COMPLETE // ${title.slice(0, 32)}`, 20)
                      }
                    />
                  </div>

                  {/* Top 3 Missions Feed with Active / Inactive / Completed Toggle */}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-1 h-4 bg-emerald-500/80 rounded-full" />
                      <span className="font-hud text-[9px] sm:text-[10px] tracking-[3px] text-sky-800/85 dark:text-[#00f0ff]/60 uppercase font-semibold">
                        Missions Overview
                      </span>
                    </div>
                    <MissionsWidget
                      missions={initialData?.missions}
                      projects={initialData?.projects}
                      timeLogs={initialData?.timeLogs}
                    />
                  </div>
                </div>
              </div>

              {/* Extra clearance spacer so bottom Manage buttons never overlap with the floating dock */}
              <div className="h-14 sm:h-20" aria-hidden="true" />
            </div>
          )}
        </div>
      </div>

      {/* Strategic Mobile-First OPS Pomodoro Timer Modal */}
      <OpsTimerManageModal
        isOpen={isManageModalOpen}
        onClose={closeManageModal}
        habits={initialData?.habits}
        missions={initialData?.missions}
        projects={initialData?.projects}
        books={initialData?.books}
        chapters={initialData?.chapters}
      />

      {/* Floating 5-Point Emoji Pomodoro Rating Prompt */}
      <PomodoroRatingPrompt />
    </div>
  )
}
