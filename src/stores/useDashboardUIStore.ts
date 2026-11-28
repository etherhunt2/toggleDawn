'use client'

/**
 * useDashboardUIStore — Shared client UI state for the persistent BottomNav dock,
 * Quick Capture / Dashboard modals, OPS Schedule view tab, and Dopamine XP rewards
 * across all (frontend) routes.
 */

import { create } from 'zustand'
import type { DashboardModalType } from '@/components/Dashboard/Modals'

export type DashboardDockTab = 'home' | 'study' | 'schedule' | 'profile'

export interface DashboardRelationOption {
  id: number | string
  title: string
}

interface DashboardUIState {
  activeTab: DashboardDockTab
  activeModal: DashboardModalType
  dopamine: { message: string; points: number } | null
  projects: DashboardRelationOption[]
  missions: DashboardRelationOption[]
  userPreferences: Record<string, unknown> | null
  missionProgress: number
  goalsProgress: number
  lastNoteSummary: { title: string; slug?: string } | null

  setActiveTab: (tab: DashboardDockTab) => void
  setActiveModal: (modal: DashboardModalType) => void
  openCapture: () => void
  triggerReward: (message: string, points?: number) => void
  clearReward: () => void
  setRelationOptions: (
    projects?: DashboardRelationOption[],
    missions?: DashboardRelationOption[],
  ) => void
  setUserPreferences: (prefs: Record<string, unknown> | null) => void
  bumpMissionProgress: (delta?: number) => void
  bumpGoalsProgress: (delta?: number) => void
  setLastNoteSummary: (summary: { title: string; slug?: string } | null) => void
}

export const useDashboardUIStore = create<DashboardUIState>()((set) => ({
  activeTab: 'home',
  activeModal: null,
  dopamine: null,
  projects: [],
  missions: [],
  userPreferences: null,
  missionProgress: 64,
  goalsProgress: 80,
  lastNoteSummary: null,

  setActiveTab: (tab) => set({ activeTab: tab }),
  setActiveModal: (modal) => set({ activeModal: modal }),
  openCapture: () => set({ activeModal: 'capture' }),
  triggerReward: (message, points = 25) => set({ dopamine: { message, points } }),
  clearReward: () => set({ dopamine: null }),
  setRelationOptions: (projects, missions) =>
    set((state) => ({
      projects: projects && projects.length > 0 ? projects : state.projects,
      missions: missions && missions.length > 0 ? missions : state.missions,
    })),
  setUserPreferences: (prefs) => set({ userPreferences: prefs }),
  bumpMissionProgress: (delta = 6) =>
    set((state) => ({ missionProgress: Math.min(100, state.missionProgress + delta) })),
  bumpGoalsProgress: (delta = 5) =>
    set((state) => ({ goalsProgress: Math.min(100, state.goalsProgress + delta) })),
  setLastNoteSummary: (summary) => set({ lastNoteSummary: summary }),
}))
