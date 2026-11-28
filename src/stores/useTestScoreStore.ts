/**
 * useTestScoreStore — Zustand store for test/exam score tracking,
 * relational Exam/Category/Mission lookups, offline sync queueing,
 * and decimal percentile performance analytics.
 */

import { create } from 'zustand'

export interface ExamOption {
  id: number
  title: string
  slug?: string
  shortCode?: string | null
  defaultDuration?: number | null
  defaultFullMarks?: number | null
  isSystem?: boolean | null
}

export interface TestCategoryOption {
  id: number
  title: string
  slug?: string | null
  type?: string | null
  color?: string | null
}

export interface TestScore {
  id: number
  title: string
  slug?: string
  totalDuration?: number | null
  categories?: Array<{ id: number; title: string; color?: string | null } | number> | null
  exam?: { id: number; title: string; shortCode?: string | null; slug?: string | null } | number | null
  examName?: string | null
  subject?: string | null
  rank?: number | null
  scoreObtained: number
  totalScore: number
  percentage?: number | null
  totalQuestions?: number | null
  attemptedQuestions?: number | null
  wrongQuestions?: number | null
  accuracyRate?: number | null
  percentile?: number | null
  examDate: string
  examType?: string | null
  notes?: string | null
  mission?: { id: number; title: string } | number | null
  project?: { id: number; title: string } | number | null
  createdAt?: string
  updatedAt?: string
}

export interface CreateTestScoreInput {
  title: string
  slug?: string
  totalDuration?: number
  categories?: number[]
  exam?: number
  mission?: number
  project?: number
  rank?: number
  scoreObtained: number
  totalScore: number
  totalQuestions?: number
  attemptedQuestions?: number
  wrongQuestions?: number
  accuracyRate?: number
  percentile?: number
  examName?: string
  subject?: string
  examDate?: string
  examType?: string
  notes?: string
}

interface TestScoreState {
  scores: TestScore[]
  exams: ExamOption[]
  categories: TestCategoryOption[]
  isLoading: boolean
  error: string | null
  totalDocs: number

  fetchScores: (params?: {
    examId?: number
    subject?: string
    limit?: number
    page?: number
  }) => Promise<void>
  fetchExams: () => Promise<ExamOption[]>
  createExam: (input: {
    title: string
    shortCode?: string
    defaultDuration?: number
    defaultFullMarks?: number
  }) => Promise<ExamOption | null>
  fetchCategories: () => Promise<TestCategoryOption[]>
  createCategory: (title: string) => Promise<TestCategoryOption | null>
  createScore: (data: CreateTestScoreInput) => Promise<TestScore | null>
  deleteScore: (id: number) => Promise<boolean>
  getAverageBySubject: () => Record<string, number>
  clearError: () => void
}

const round2 = (n: number) => Math.round(n * 100) / 100

export const useTestScoreStore = create<TestScoreState>()((set, get) => ({
  scores: [],
  exams: [],
  categories: [],
  isLoading: false,
  error: null,
  totalDocs: 0,

  fetchScores: async (params = {}) => {
    set({ isLoading: true, error: null })
    const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true

    if (!isOnline) {
      try {
        const { offlineGetAll } = await import('@/lib/offlineDB')
        const localScores = (await offlineGetAll('test-scores')) as unknown as TestScore[]
        set({
          scores: localScores,
          totalDocs: localScores.length,
          isLoading: false,
        })
        return
      } catch {
        set({ isLoading: false })
        return
      }
    }

    try {
      const sp = new URLSearchParams()
      if (params.examId !== undefined) sp.set('examId', String(params.examId))
      if (params.subject) sp.set('subject', params.subject)
      if (params.limit) sp.set('limit', String(params.limit))
      if (params.page) sp.set('page', String(params.page))
      sp.set('sort', '-examDate')
      sp.set('depth', '1')

      const res = await fetch(`/api/test-scores?${sp}`, { credentials: 'include' })
      if (!res.ok) throw new Error('Failed to fetch test scores')
      const data = await res.json()
      const docs = (data.docs || []) as TestScore[]

      // Merge any still-pending offline records so user sees unsynced entries immediately
      try {
        const { offlineGetPending } = await import('@/lib/offlineDB')
        const pendingAll = await offlineGetPending()
        const pendingScores = pendingAll
          .filter((r) => r._collection === 'test-scores' && r._operation === 'create')
          .map((r) => ({
            ...r,
            id: -(r._localId ?? 1),
          })) as unknown as TestScore[]

        const combined = [...pendingScores, ...docs]
        set({ scores: combined, totalDocs: data.totalDocs ?? combined.length, isLoading: false })
      } catch {
        set({ scores: docs, totalDocs: data.totalDocs ?? docs.length, isLoading: false })
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to fetch test scores'
      set({ isLoading: false, error: msg })
    }
  },

  fetchExams: async () => {
    const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true
    if (!isOnline) {
      try {
        const { offlineGetAll } = await import('@/lib/offlineDB')
        const cached = (await offlineGetAll('exams')) as unknown as ExamOption[]
        set({ exams: cached })
        return cached
      } catch {
        return []
      }
    }

    try {
      const res = await fetch('/api/exams?limit=100&sort=title', { credentials: 'include' })
      if (!res.ok) throw new Error('Failed to fetch exams')
      const data = await res.json()
      const exams = (data.docs || []) as ExamOption[]
      set({ exams })
      try {
        const { offlineCacheFromServer } = await import('@/lib/offlineDB')
        if (exams.length > 0) {
          await offlineCacheFromServer('exams', exams as unknown as Record<string, unknown>[])
        }
      } catch {
        // Non-fatal IDB cache failure
      }
      return exams
    } catch {
      return get().exams
    }
  },

  createExam: async (input) => {
    const title = input.title.trim()
    if (!title) return null
    try {
      const res = await fetch('/api/exams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          title,
          shortCode: input.shortCode?.trim() || undefined,
          defaultDuration: input.defaultDuration || undefined,
          defaultFullMarks: input.defaultFullMarks || undefined,
        }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err?.errors?.[0]?.message || 'Failed to create exam')
      }
      const result = await res.json()
      const created = (result.doc || result) as ExamOption
      set((state) => ({
        exams: [...state.exams, created].sort((a, b) => a.title.localeCompare(b.title)),
      }))
      return created
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to create exam'
      set({ error: msg })
      return null
    }
  },

  fetchCategories: async () => {
    const filterCategories = (list: TestCategoryOption[]) => {
      const examScoped = list.filter((c) => c.type === 'exam' || c.type === 'general')
      return examScoped.length > 0 ? examScoped : list
    }

    const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true
    if (!isOnline) {
      try {
        const { offlineGetAll } = await import('@/lib/offlineDB')
        const cached = filterCategories(
          (await offlineGetAll('categories')) as unknown as TestCategoryOption[],
        )
        set({ categories: cached })
        return cached
      } catch {
        return []
      }
    }

    try {
      const res = await fetch('/api/categories?limit=100&sort=title', {
        credentials: 'include',
      })
      if (!res.ok) throw new Error('Failed to fetch categories')
      const data = await res.json()
      const rawDocs = (data.docs || []) as TestCategoryOption[]
      const filtered = filterCategories(rawDocs)
      set({ categories: filtered })
      return filtered
    } catch {
      return get().categories
    }
  },

  createCategory: async (rawTitle) => {
    const title = rawTitle.trim()
    if (!title) return null
    try {
      const res = await fetch('/api/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          title,
          type: 'exam',
        }),
      })
      if (!res.ok) throw new Error('Failed to create category')
      const result = await res.json()
      const created = (result.doc || result) as TestCategoryOption
      set((state) => ({
        categories: [...state.categories, created].sort((a, b) => a.title.localeCompare(b.title)),
      }))
      return created
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to create category'
      set({ error: msg })
      return null
    }
  },

  createScore: async (data) => {
    set({ error: null })
    const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true

    const computedPct =
      data.totalScore > 0 ? round2((data.scoreObtained / data.totalScore) * 100) : 0
    const computedAccuracy =
      data.accuracyRate != null
        ? data.accuracyRate
        : data.attemptedQuestions != null &&
          data.attemptedQuestions > 0 &&
          data.wrongQuestions != null
        ? round2(
            (Math.max(0, data.attemptedQuestions - data.wrongQuestions) /
              data.attemptedQuestions) *
              100,
          )
        : undefined

    if (!isOnline) {
      const { offlineSave } = await import('@/lib/offlineDB')
      const { useOfflineStore } = await import('@/stores/useOfflineStore')
      const localId = await offlineSave('test-scores', {
        ...data,
        percentage: computedPct,
        accuracyRate: computedAccuracy,
        _operation: 'create',
      })

      const matchedExam = data.exam ? get().exams.find((ex) => ex.id === data.exam) : undefined
      const matchedCats = (data.categories || [])
        .map((cid) => get().categories.find((c) => c.id === cid) ?? cid)
        .filter(Boolean)

      const tempScore: TestScore = {
        id: -localId,
        title: data.title || data.examName || 'Untitled Test',
        slug: data.slug,
        totalDuration: data.totalDuration ?? null,
        categories: matchedCats,
        exam: matchedExam ?? data.exam ?? null,
        examName: matchedExam?.title || data.examName || data.title,
        subject: data.subject || matchedExam?.title || 'General',
        rank: data.rank ?? null,
        scoreObtained: data.scoreObtained,
        totalScore: data.totalScore,
        percentage: computedPct,
        totalQuestions: data.totalQuestions ?? null,
        attemptedQuestions: data.attemptedQuestions ?? null,
        wrongQuestions: data.wrongQuestions ?? null,
        accuracyRate: computedAccuracy ?? null,
        percentile: data.percentile ?? null,
        examDate: data.examDate || new Date().toISOString(),
        examType: data.examType || 'test',
        mission: data.mission ?? null,
        project: data.project ?? null,
        notes: data.notes ?? null,
        createdAt: new Date().toISOString(),
      }
      set((state) => ({ scores: [tempScore, ...state.scores], totalDocs: state.totalDocs + 1 }))
      await useOfflineStore.getState().refreshPendingCount()
      return tempScore
    }

    try {
      const res = await fetch('/api/test-scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        credentials: 'include',
      })
      const result = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(result?.error || result?.errors?.[0]?.message || 'Failed to create test score')
      }
      const created = result.doc as TestScore
      set((state) => ({ scores: [created, ...state.scores], totalDocs: state.totalDocs + 1 }))
      return created
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to create test score'
      set({ error: msg })
      return null
    }
  },

  deleteScore: async (id) => {
    try {
      const res = await fetch(`/api/test-scores/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      })
      if (!res.ok) return false
      set((state) => ({ scores: state.scores.filter((s) => s.id !== id) }))
      return true
    } catch {
      return false
    }
  },

  getAverageBySubject: () => {
    const { scores } = get()
    const groups: Record<string, { total: number; count: number }> = {}
    for (const s of scores) {
      const key =
        (typeof s.exam === 'object' && s.exam ? s.exam.title : null) || s.subject || s.title
      if (!groups[key]) groups[key] = { total: 0, count: 0 }
      const val = s.percentile ?? s.percentage
      if (val != null) {
        groups[key].total += val
        groups[key].count += 1
      }
    }
    const result: Record<string, number> = {}
    for (const [key, { total, count }] of Object.entries(groups)) {
      result[key] = count > 0 ? round2(total / count) : 0
    }
    return result
  },

  clearError: () => set({ error: null }),
}))
