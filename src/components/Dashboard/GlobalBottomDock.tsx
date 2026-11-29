'use client'

import React, { useEffect, useRef } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { BottomNav } from './BottomNav'
import { DashboardModals } from './Modals'
import { CameraCaptureModal } from './CameraCaptureModal'
import { DopamineReward } from './DopamineReward'
import {
  useDashboardUIStore,
  useNotesStore,
  useTimeLogStore,
  useHabitStore,
  type DashboardDockTab,
} from '@/stores'

/**
 * GlobalBottomDock
 * ================
 * Mounted in `src/app/(frontend)/layout.tsx` so the Command Dock (`BottomNav`),
 * Quick Capture hub (`DashboardModals`), Camera intake modal, and Dopamine XP toast
 * work consistently across every frontend route while staying hidden on `/super-master`,
 * `/login`, and `/signup`.
 */
export const GlobalBottomDock: React.FC = () => {
  const pathname = usePathname()
  const router = useRouter()

  const activeTab = useDashboardUIStore((s) => s.activeTab)
  const activeModal = useDashboardUIStore((s) => s.activeModal)
  const dopamine = useDashboardUIStore((s) => s.dopamine)
  const projects = useDashboardUIStore((s) => s.projects)
  const missions = useDashboardUIStore((s) => s.missions)
  const userPreferences = useDashboardUIStore((s) => s.userPreferences)

  const setActiveTab = useDashboardUIStore((s) => s.setActiveTab)
  const setActiveModal = useDashboardUIStore((s) => s.setActiveModal)
  const openCapture = useDashboardUIStore((s) => s.openCapture)
  const triggerReward = useDashboardUIStore((s) => s.triggerReward)
  const clearReward = useDashboardUIStore((s) => s.clearReward)
  const setRelationOptions = useDashboardUIStore((s) => s.setRelationOptions)
  const setUserPreferences = useDashboardUIStore((s) => s.setUserPreferences)
  const bumpMissionProgress = useDashboardUIStore((s) => s.bumpMissionProgress)
  const bumpGoalsProgress = useDashboardUIStore((s) => s.bumpGoalsProgress)
  const setLastNoteSummary = useDashboardUIStore((s) => s.setLastNoteSummary)

  const relationsFetchedRef = useRef(false)
  const prefsFetchedRef = useRef(false)

  const isExcludedRoute =
    pathname === '/login' ||
    pathname === '/signup' ||
    pathname?.startsWith('/login') ||
    pathname?.startsWith('/signup') ||
    pathname?.startsWith('/super-master') ||
    pathname === '/planners/create' ||
    Boolean(pathname && /^\/planners\/[^/]+\/(edit|preview)/.test(pathname))

  // Lazily fetch projects & missions for Test Entry / Camera modals if opened away from `/`
  useEffect(() => {
    if (isExcludedRoute) return
    if (activeModal !== 'test-entry' && activeModal !== 'camera') return
    if ((projects.length > 0 && missions.length > 0) || relationsFetchedRef.current) return

    relationsFetchedRef.current = true
    let cancelled = false

    const loadRelations = async () => {
      try {
        const [projRes, missRes] = await Promise.all([
          fetch('/api/projects?limit=50&depth=0', { credentials: 'include' }),
          fetch('/api/missions?limit=50&depth=0', { credentials: 'include' }),
        ])
        if (cancelled) return
        const projJson = projRes.ok ? await projRes.json().catch(() => null) : null
        const missJson = missRes.ok ? await missRes.json().catch(() => null) : null

        const nextProjects = Array.isArray(projJson?.docs)
          ? projJson.docs.map((p: { id: number | string; title: string }) => ({ id: p.id, title: p.title }))
          : undefined
        const nextMissions = Array.isArray(missJson?.docs)
          ? missJson.docs.map((m: { id: number | string; title: string }) => ({ id: m.id, title: m.title }))
          : undefined

        if (nextProjects || nextMissions) {
          setRelationOptions(nextProjects, nextMissions)
        }
      } catch (_e) {
        // Ignore offline/network errors; form handles empty lists gracefully
      }
    }

    void loadRelations()
    return () => {
      cancelled = true
    }
  }, [activeModal, isExcludedRoute, projects.length, missions.length, setRelationOptions])

  // Lazily fetch user preferences for Operator Profile modal when opened outside `/`
  useEffect(() => {
    if (isExcludedRoute) return
    if (activeModal !== 'profile') return
    if (userPreferences || prefsFetchedRef.current) return

    prefsFetchedRef.current = true
    let cancelled = false

    const loadPrefs = async () => {
      try {
        const res = await fetch('/api/users/me', { credentials: 'include' })
        if (!res.ok || cancelled) return
        const data = await res.json().catch(() => null)
        if (!cancelled && data?.user?.preferences) {
          setUserPreferences(data.user.preferences)
        }
      } catch (_e) {
        // Offline / unauthenticated fallback stays clean
      }
    }

    void loadPrefs()
    return () => {
      cancelled = true
    }
  }, [activeModal, isExcludedRoute, userPreferences, setUserPreferences])

  if (isExcludedRoute) {
    return null
  }

  const effectiveActiveTab: 'home' | 'study' | 'schedule' | 'profile' | 'none' = (() => {
    if (activeModal === 'profile') return 'profile'
    if (
      pathname?.startsWith('/books') ||
      pathname?.startsWith('/flash-cards') ||
      pathname?.startsWith('/drafts')
    ) {
      return 'study'
    }
    if (pathname === '/' && activeTab === 'schedule') {
      return 'schedule'
    }
    if (pathname === '/') {
      return 'home'
    }
    return 'none'
  })()

  const handleTabChange = (tab: DashboardDockTab) => {
    if (tab === 'profile') {
      setActiveModal('profile')
      return
    }

    setActiveModal(null)
    setActiveTab(tab)

    if (tab === 'home') {
      if (pathname !== '/') {
        router.push('/')
      } else if (typeof window !== 'undefined') {
        if (window.location.search.includes('tab=schedule')) {
          router.replace('/')
        }
        window.scrollTo({ top: 0, behavior: 'smooth' })
      }
    } else if (tab === 'schedule') {
      if (pathname !== '/') {
        router.push('/?tab=schedule')
      }
    }
    // `study` navigates directly via <Link href="/books"> inside BottomNav
  }

  const handleModalSave = async (type: string, data: Record<string, unknown>) => {
    if (type === 'note') {
      const title =
        typeof data?.title === 'string' && data.title.trim()
          ? data.title
          : 'Untitled Briefing'
      setLastNoteSummary({ title })
      triggerReward('BRIEFING FILED', 30)
      try {
        const created = await useNotesStore.getState().createNote({
          title,
          noteType: 'note',
        })
        if (created?.slug) {
          setLastNoteSummary({ title, slug: created.slug })
        }
      } catch (_e) {}
    } else if (type === 'goal') {
      bumpGoalsProgress(5)
      triggerReward('OBJECTIVE LOCKED', 25)
    } else if (type === 'time') {
      bumpMissionProgress(6)
      triggerReward('OPS LOG RECORDED', 40)
      try {
        const mins = Number(data?.minutes) || 45
        const cat = typeof data?.category === 'string' && data.category ? data.category : 'Study'
        await useTimeLogStore.getState().createLog({
          category: cat.toLowerCase(),
          duration: mins,
          description: `Focus block - ${cat}`,
          startTime: new Date().toISOString(),
          endTime: new Date(Date.now() + mins * 60000).toISOString(),
        })
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('time-log-added'))
        }
      } catch (_e) {}
    } else if (type === 'habit') {
      triggerReward('PROTOCOL REINFORCED', 50)
      try {
        const habitTitle =
          (typeof data?.name === 'string' && data.name) ||
          (typeof data?.title === 'string' && data.title) ||
          'New Protocol'
        await useHabitStore.getState().addHabit({
          title: habitTitle,
          frequency: 'daily',
        })
      } catch (_e) {}
    } else if (type === 'camera') {
      triggerReward('ASSET UPLOADED TO VAULT', 20)
    } else if (type === 'time-log') {
      bumpMissionProgress(6)
      triggerReward('OPS LOG RECORDED', 40)
    } else if (type === 'test-entry') {
      triggerReward('SCORE LOGGED', 35)
    }
  }

  return (
    <>
      <BottomNav
        activeTab={effectiveActiveTab}
        onTabChange={handleTabChange}
        onPlusClick={openCapture}
      />

      {dopamine && (
        <DopamineReward
          message={dopamine.message}
          points={dopamine.points}
          onClose={clearReward}
        />
      )}

      <CameraCaptureModal
        isOpen={activeModal === 'camera'}
        onClose={() => setActiveModal(null)}
        onReward={(msg, pts) => triggerReward(msg, pts)}
        projects={projects}
        missions={missions}
      />

      <DashboardModals
        modalType={activeModal}
        onClose={() => setActiveModal(null)}
        onSwitchModal={(nextModal) => setActiveModal(nextModal)}
        userPreferences={userPreferences}
        onSaveItem={handleModalSave}
        projects={projects}
        missions={missions}
      />
    </>
  )
}
