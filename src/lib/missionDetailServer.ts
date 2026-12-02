import type { Metadata } from 'next'
import { headers as getHeaders } from 'next/headers'
import configPromise from '@payload-config'
import { getPayload, type PayloadRequest } from 'payload'
import { redirect } from 'next/navigation'
import type {
  Book,
  Category,
  Chapter,
  FlashCard,
  Habit,
  Mission,
  MissionPlanner,
  MissionType,
  Note,
  Planner,
  Project,
  Schedule,
  TestScore,
  TimeLog,
} from '@/payload-types'
import { canManageChapterDoc } from '@/components/Chapter/chapterUtils'

export interface MissionProjectOption {
  id: number
  title: string
  slug?: string | null
  color?: string | null
}

export interface MissionTypeOption {
  id: number
  name: string
  presetIcon?: string | null
  description?: string | null
}

export interface MissionCategoryOption {
  id: number
  title: string
  color?: string | null
  type?: string | null
}

export interface MissionMeasurementDimension {
  blockType: string
  label: string
  weight: number
  description?: string | null
}

export interface MissionTargetSlot {
  slotName: 'morning' | 'afternoon' | 'evening' | 'night' | 'custom'
  customSlotLabel?: string | null
  targetMinutes: number
  startHour?: number | null
  endHour?: number | null
}

export interface MissionTargetConfig {
  mode: 'total' | 'daily' | 'weekly' | 'time-slots' | 'custom'
  totalTargetHours?: number | null
  dailyTargetHours?: number | null
  weeklyActiveDays?: Array<'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun'> | null
  hoursPerActiveDay?: number | null
  weeklyTotalTarget?: number | null
  timeSlots?: MissionTargetSlot[] | null
  customTargetDescription?: string | null
}

export interface MissionStreakData {
  currentStreak?: number | null
  longestStreak?: number | null
  totalFollowed?: number | null
  totalMissed?: number | null
  streakHistory?: unknown[] | null
}

export interface MissionDetailRecord {
  id: number
  title: string
  slug?: string | null
  description?: string | null
  type?: 'study' | 'habit' | 'hobby' | 'coding' | 'lead-gen' | null
  missionType?: {
    id: number
    name: string | null
    presetIcon?: string | null
    description?: string | null
    measurementDimensions?: MissionMeasurementDimension[]
  } | null
  status: 'planning' | 'active' | 'paused' | 'completed' | 'archived'
  adminStatus?: string | null
  computedProgress?: number | null
  adminForcedProgress?: number | null
  priority?: 'critical' | 'high' | 'medium' | 'low' | null
  deadline?: string | null
  startDate?: string | null
  notes?: string | null
  targetHours?: number | null
  targetConfig?: MissionTargetConfig | null
  streakData?: MissionStreakData | null
  project?: {
    id: number
    title: string | null
    slug?: string | null
    color: string | null
    status?: string | null
    priority?: string | null
    deadline?: string | null
    computedProgress?: number | null
  } | null
  categories: MissionCategoryOption[]
  owner?: {
    id: number
    name?: string | null
    email: string
  } | null
  createdAt: string
  updatedAt: string
}

export interface MissionBookRelation {
  id: number
  title: string
  slug?: string | null
  author?: string | null
  subject?: string | null
  totalPages?: number | null
  completionPercent: number
  progressStatus: string
  chapterCount: number
}

export interface MissionChapterRelation {
  id: number
  title: string
  slug?: string | null
  bookTitle: string
  bookSlug?: string | null
  pageCount?: number | null
  progressStatus: string
  completionPercent: number
}

export interface MissionNoteRelation {
  id: number
  title: string
  slug?: string | null
  noteType?: string | null
  isCompleted?: boolean
  chapterTitle?: string | null
  chapterSlug?: string | null
  bookSlug?: string | null
  updatedAt: string
}

export interface MissionFlashCardRelation {
  id: number
  title: string
  slug?: string | null
  contentType?: string | null
  bookTitle?: string | null
  chapterTitle?: string | null
  chapterSlug?: string | null
  bookSlug?: string | null
  updatedAt: string
}

export interface MissionHabitRelation {
  id: number
  title: string
  description?: string | null
  frequency: string
  streak: number
  bestStreak: number
  color: string
  isActive: boolean
  completedDatesCount: number
}

export interface MissionScheduleRelation {
  id: number
  title: string
  description?: string | null
  date: string
  startTime: string
  endTime: string
  category: string
  isRecurring: boolean
  color: string
  isCompleted: boolean
}

export interface MissionTestScoreRelation {
  id: number
  title: string
  slug?: string | null
  examTitle?: string | null
  examShortCode?: string | null
  subject?: string | null
  scoreObtained: number
  totalScore: number
  percentage?: number | null
  accuracyRate?: number | null
  percentile?: number | null
  rank?: number | null
  examDate?: string | null
  examType?: string | null
}

export interface MissionDetailData {
  canEdit: boolean
  mission: MissionDetailRecord
  timeLogs: Array<{
    id: number
    category: string
    duration: number
    startTime: string
    endTime?: string | null
    description?: string | null
    mission: number | null
  }>
  planners: Array<{
    id: number
    title: string
    description?: string | null
    planType: string
    status: string
    color: string
    sortOrder: number
  }>
  canvasPlanners: Array<{
    id: number
    title: string
    slug?: string | null
    description?: string | null
    planTypes?: string[] | null
    status: string
    color: string
    sortOrder: number
    tags?: string[] | null
    category?: string[] | null
    updatedAt: string
  }>
  books: MissionBookRelation[]
  chapters: MissionChapterRelation[]
  relatedNotes: MissionNoteRelation[]
  relatedFlashCards: MissionFlashCardRelation[]
  habits: MissionHabitRelation[]
  schedules: MissionScheduleRelation[]
  testScores: MissionTestScoreRelation[]
  recentNotes: Array<{
    id: number
    title: string
    slug?: string | null
    updatedAt: string
  }>
  recentFlashCards: Array<{
    id: number
    title: string
    slug?: string | null
    updatedAt: string
  }>
  projectOptions: MissionProjectOption[]
  missionTypeOptions: MissionTypeOption[]
  categoryOptions: MissionCategoryOption[]
}

/** Resolves a single mission document by slug first, then numeric ID fallback. */
async function findMissionDocBySlugOrId(rawSlug: string): Promise<{ mission: Mission | null }> {
  const payload = await getPayload({ config: configPromise })
  const decoded = decodeURIComponent(rawSlug)

  const slugQuery = await payload.find({
    collection: 'missions',
    where: { slug: { equals: decoded } },
    limit: 1,
    depth: 2,
  })

  if (slugQuery.docs?.[0]) {
    return { mission: slugQuery.docs[0] }
  }

  if (/^\d+$/.test(decoded)) {
    const idQuery = await payload.find({
      collection: 'missions',
      where: { id: { equals: Number(decoded) } },
      limit: 1,
      depth: 2,
    })
    if (idQuery.docs?.[0]) {
      return { mission: idQuery.docs[0] }
    }
  }

  return { mission: null }
}

/** Builds SEO metadata for `/mission/[slug]`, `/mission/[slug]/edit`, and `/missions/[slug]`. */
export async function buildMissionDetailMetadata(
  rawSlug: string,
  suffix = 'Mission Detail',
): Promise<Metadata> {
  try {
    const { mission } = await findMissionDocBySlugOrId(rawSlug)
    if (!mission) {
      return { title: 'Mission Not Found — ToggleDawn' }
    }
    return {
      title: `${mission.title} — ${suffix} | ToggleDawn`,
      description:
        mission.description ||
        `Track operational telemetry, schedules, and relational records for ${mission.title}.`,
    }
  } catch {
    return { title: `${suffix} — ToggleDawn` }
  }
}

function serializeMissionRecord(mission: Mission): MissionDetailRecord {
  const projectObj =
    typeof mission.project === 'object' && mission.project
      ? {
          id: mission.project.id,
          title: mission.project.title || null,
          slug: mission.project.slug || null,
          color: mission.project.color || null,
          status: mission.project.status || null,
          priority: mission.project.priority || null,
          deadline: mission.project.deadline || null,
          computedProgress: mission.project.computedProgress ?? null,
        }
      : null

  const missionTypeObj =
    typeof mission.missionType === 'object' && mission.missionType
      ? {
          id: mission.missionType.id,
          name: mission.missionType.name || null,
          presetIcon: mission.missionType.presetIcon || null,
          description: mission.missionType.description || null,
          measurementDimensions: Array.isArray(mission.missionType.measurementDimensions)
            ? mission.missionType.measurementDimensions.map((dim) => ({
                blockType: dim.blockType,
                label: dim.label || dim.blockType,
                weight: dim.weight ?? 0,
                description: 'description' in dim ? dim.description || null : null,
              }))
            : [],
        }
      : null

  const normalizedCategories: MissionCategoryOption[] = Array.isArray(mission.categories)
    ? mission.categories
        .filter((cat): cat is Category => typeof cat === 'object' && cat !== null)
        .map((cat) => ({
          id: cat.id,
          title: cat.title,
          color: cat.color || null,
          type: cat.type || null,
        }))
    : []

  const ownerObj =
    typeof mission.owner === 'object' && mission.owner
      ? {
          id: mission.owner.id,
          name: mission.owner.name || null,
          email: mission.owner.email,
        }
      : null

  const normalizedStreakHistory = Array.isArray(mission.streakData?.streakHistory)
    ? mission.streakData.streakHistory
    : null

  return {
    id: mission.id,
    title: mission.title,
    slug: mission.slug || null,
    description: mission.description || null,
    type: mission.type || null,
    missionType: missionTypeObj,
    status: mission.status || 'active',
    adminStatus: mission.adminStatus || 'none',
    computedProgress: mission.computedProgress ?? 0,
    adminForcedProgress: mission.adminForcedProgress ?? null,
    priority: mission.priority || 'medium',
    deadline: mission.deadline || null,
    startDate: mission.startDate || null,
    notes: mission.notes || null,
    targetHours: mission.targetHours ?? null,
    targetConfig: mission.targetConfig || null,
    streakData: mission.streakData
      ? {
          currentStreak: mission.streakData.currentStreak,
          longestStreak: mission.streakData.longestStreak,
          totalFollowed: mission.streakData.totalFollowed,
          totalMissed: mission.streakData.totalMissed,
          streakHistory: normalizedStreakHistory,
        }
      : null,
    project: projectObj,
    categories: normalizedCategories,
    owner: ownerObj,
    createdAt: mission.createdAt,
    updatedAt: mission.updatedAt,
  }
}

/**
 * Loads an authenticated user's single mission view and full relational graph
 * (time logs, habits, books/chapters/notes/flash cards, schedules, test scores,
 * planners, plus selectable projects, mission types, and categories).
 * Redirects unauthenticated visitors to `/login`.
 */
export async function getMissionDetailPageData(
  rawSlug: string,
): Promise<MissionDetailData | null> {
  const payload = await getPayload({ config: configPromise })
  const headers = await getHeaders()

  let user: PayloadRequest['user'] = null
  try {
    const authRes = await payload.auth({ headers })
    user = authRes.user || null
  } catch {
    user = null
  }

  if (!user) {
    redirect('/login')
  }

  const { mission } = await findMissionDocBySlugOrId(rawSlug)
  if (!mission) {
    return null
  }

  const [
    timeLogsRes,
    legacyPlannersRes,
    canvasPlannersRes,
    booksRes,
    habitsRes,
    schedulesRes,
    testScoresRes,
    recentNotesRes,
    recentFlashCardsRes,
    projectsRes,
    missionTypesRes,
    categoriesRes,
  ] = await Promise.all([
    payload.find({
      collection: 'time-logs',
      where: { mission: { equals: mission.id } },
      limit: 200,
      sort: '-startTime',
      depth: 0,
    }),
    payload.find({
      collection: 'mission-planners',
      where: { mission: { equals: mission.id } },
      limit: 50,
      sort: 'sortOrder',
      depth: 0,
    }),
    payload.find({
      collection: 'planners',
      where: { mission: { equals: mission.id } },
      limit: 50,
      sort: 'sortOrder',
      depth: 0,
    }),
    payload.find({
      collection: 'books',
      where: { mission: { equals: mission.id } },
      limit: 50,
      sort: '-updatedAt',
      depth: 0,
    }),
    payload.find({
      collection: 'habits',
      where: { mission: { equals: mission.id } },
      limit: 50,
      sort: '-updatedAt',
      depth: 0,
    }),
    payload.find({
      collection: 'schedules',
      where: { mission: { equals: mission.id } },
      limit: 50,
      sort: '-date',
      depth: 0,
    }),
    payload.find({
      collection: 'test-scores',
      where: { mission: { equals: mission.id } },
      limit: 50,
      sort: '-examDate',
      depth: 1,
    }),
    payload.find({
      collection: 'notes',
      limit: 6,
      sort: '-updatedAt',
      depth: 0,
    }),
    payload.find({
      collection: 'flash-cards',
      limit: 6,
      sort: '-updatedAt',
      depth: 0,
    }),
    payload.find({
      collection: 'projects',
      limit: 100,
      sort: 'title',
      depth: 0,
    }),
    payload.find({
      collection: 'mission-types',
      limit: 100,
      sort: 'name',
      depth: 0,
    }),
    payload.find({
      collection: 'categories',
      where: { type: { in: ['mission', 'general'] } },
      limit: 100,
      sort: 'title',
      depth: 0,
    }),
  ])

  const booksDocs = booksRes.docs || []
  const bookIds = booksDocs.map((b) => b.id)

  // Resolve chapters, notes, and flash cards associated with this mission's books
  let chaptersDocs: Chapter[] = []
  let bookLinkedNotes: Note[] = []
  let bookLinkedFlashCards: FlashCard[] = []

  if (bookIds.length > 0) {
    const chaptersRes = await payload.find({
      collection: 'chapters',
      where: { book: { in: bookIds } },
      limit: 200,
      sort: 'sortOrder',
      depth: 1,
    })
    chaptersDocs = chaptersRes.docs || []
    const chapterIds = chaptersDocs.map((c) => c.id)

    const [notesForBooksRes, flashCardsForBooksRes] = await Promise.all([
      chapterIds.length > 0
        ? payload.find({
            collection: 'notes',
            where: { chapter: { in: chapterIds } },
            limit: 50,
            sort: '-updatedAt',
            depth: 2,
          })
        : Promise.resolve({ docs: [] as Note[] }),
      payload.find({
        collection: 'flash-cards',
        where:
          chapterIds.length > 0
            ? {
                or: [{ book: { in: bookIds } }, { chapter: { in: chapterIds } }],
              }
            : { book: { in: bookIds } },
        limit: 50,
        sort: '-updatedAt',
        depth: 2,
      }),
    ])

    bookLinkedNotes = notesForBooksRes.docs || []
    bookLinkedFlashCards = flashCardsForBooksRes.docs || []
  }

  const chapterCountByBook = new Map<number, number>()
  for (const ch of chaptersDocs) {
    const bId = typeof ch.book === 'object' && ch.book ? ch.book.id : ch.book
    if (typeof bId === 'number') {
      chapterCountByBook.set(bId, (chapterCountByBook.get(bId) || 0) + 1)
    }
  }

  const serializedBooks: MissionBookRelation[] = booksDocs.map((b: Book) => ({
    id: b.id,
    title: b.title,
    slug: b.slug || null,
    author: b.author || null,
    subject: b.subject || null,
    totalPages: b.totalPages ?? null,
    completionPercent: b.completionPercent ?? 0,
    progressStatus: b.progressStatus || 'not-started',
    chapterCount: chapterCountByBook.get(b.id) || 0,
  }))

  const serializedChapters: MissionChapterRelation[] = chaptersDocs.map((ch: Chapter) => {
    const bookRel = typeof ch.book === 'object' && ch.book ? ch.book : null
    return {
      id: ch.id,
      title: ch.title,
      slug: ch.slug || null,
      bookTitle: bookRel?.title || 'Book',
      bookSlug: bookRel?.slug || null,
      pageCount: ch.pageCount ?? null,
      progressStatus: ch.progressStatus || 'not-started',
      completionPercent: ch.completionPercent ?? 0,
    }
  })

  const serializedRelatedNotes: MissionNoteRelation[] = bookLinkedNotes.map((n: Note) => {
    const ch = typeof n.chapter === 'object' && n.chapter ? n.chapter : null
    const bk = ch && typeof ch.book === 'object' && ch.book ? ch.book : null
    return {
      id: n.id,
      title: n.title,
      slug: n.slug || null,
      noteType: n.noteType || null,
      isCompleted: Boolean(n.isCompleted),
      chapterTitle: ch?.title || null,
      chapterSlug: ch?.slug || null,
      bookSlug: bk?.slug || null,
      updatedAt: n.updatedAt,
    }
  })

  const serializedRelatedFlashCards: MissionFlashCardRelation[] = bookLinkedFlashCards.map(
    (fc: FlashCard) => {
      const ch = typeof fc.chapter === 'object' && fc.chapter ? fc.chapter : null
      const directBk = typeof fc.book === 'object' && fc.book ? fc.book : null
      const chBk = ch && typeof ch.book === 'object' && ch.book ? ch.book : null
      const bk = directBk || chBk
      return {
        id: fc.id,
        title: fc.title,
        slug: fc.slug || null,
        contentType: fc.contentType || null,
        bookTitle: bk?.title || null,
        chapterTitle: ch?.title || null,
        chapterSlug: ch?.slug || null,
        bookSlug: bk?.slug || null,
        updatedAt: fc.updatedAt,
      }
    },
  )

  return {
    canEdit: canManageChapterDoc(user, mission.owner),
    mission: serializeMissionRecord(mission),
    timeLogs: (timeLogsRes.docs || []).map((tl: TimeLog) => ({
      id: tl.id,
      category: tl.category || 'study',
      duration: tl.duration || 0,
      startTime: tl.startTime,
      endTime: tl.endTime || null,
      description: tl.description || null,
      mission: typeof tl.mission === 'object' && tl.mission ? tl.mission.id : tl.mission ?? null,
    })),
    planners: (legacyPlannersRes.docs || []).map((p: MissionPlanner) => ({
      id: p.id,
      title: p.title,
      description: p.description || null,
      planType: p.planType || 'checklist',
      status: p.status || 'active',
      color: p.color || '#0284c7',
      sortOrder: p.sortOrder ?? 0,
    })),
    canvasPlanners: (canvasPlannersRes.docs || []).map((cp: Planner) => ({
      id: cp.id,
      title: cp.title,
      slug: cp.slug || null,
      description: cp.description || null,
      planTypes: Array.isArray(cp.planTypes) ? cp.planTypes : null,
      status: cp.status || 'active',
      color: cp.color || '#0284c7',
      sortOrder: cp.sortOrder ?? 0,
      tags: Array.isArray(cp.tags) ? cp.tags : null,
      category: Array.isArray(cp.category) ? cp.category : null,
      updatedAt: cp.updatedAt,
    })),
    books: serializedBooks,
    chapters: serializedChapters,
    relatedNotes: serializedRelatedNotes,
    relatedFlashCards: serializedRelatedFlashCards,
    habits: (habitsRes.docs || []).map((h: Habit) => ({
      id: h.id,
      title: h.title,
      description: h.description || null,
      frequency: h.frequency || 'daily',
      streak: h.streak ?? 0,
      bestStreak: h.bestStreak ?? 0,
      color: h.color || '#10b981',
      isActive: Boolean(h.isActive ?? true),
      completedDatesCount: Array.isArray(h.completedDates) ? h.completedDates.length : 0,
    })),
    schedules: (schedulesRes.docs || []).map((s: Schedule) => ({
      id: s.id,
      title: s.title,
      description: s.description || null,
      date: s.date,
      startTime: s.startTime,
      endTime: s.endTime,
      category: s.category || 'study',
      isRecurring: Boolean(s.isRecurring),
      color: s.color || '#0284c7',
      isCompleted: Boolean(s.isCompleted),
    })),
    testScores: (testScoresRes.docs || []).map((ts: TestScore) => {
      const examRel = typeof ts.exam === 'object' && ts.exam ? ts.exam : null
      return {
        id: ts.id,
        title: ts.title || ts.examName || 'Test Score',
        slug: ts.slug || null,
        examTitle: examRel?.title || ts.examName || null,
        examShortCode: examRel?.shortCode || null,
        subject: ts.subject || null,
        scoreObtained: ts.scoreObtained,
        totalScore: ts.totalScore,
        percentage: ts.percentage ?? null,
        accuracyRate: ts.accuracyRate ?? null,
        percentile: ts.percentile ?? null,
        rank: ts.rank ?? null,
        examDate: ts.examDate || null,
        examType: ts.examType || null,
      }
    }),
    recentNotes: (recentNotesRes.docs || []).map((n: Note) => ({
      id: n.id,
      title: n.title,
      slug: n.slug || null,
      updatedAt: n.updatedAt,
    })),
    recentFlashCards: (recentFlashCardsRes.docs || []).map((fc: FlashCard) => ({
      id: fc.id,
      title: fc.title,
      slug: fc.slug || null,
      updatedAt: fc.updatedAt,
    })),
    projectOptions: (projectsRes.docs || []).map((proj: Project) => ({
      id: proj.id,
      title: proj.title,
      slug: proj.slug || null,
      color: proj.color || null,
    })),
    missionTypeOptions: (missionTypesRes.docs || []).map((mt: MissionType) => ({
      id: mt.id,
      name: mt.name,
      presetIcon: mt.presetIcon || null,
      description: mt.description || null,
    })),
    categoryOptions: (categoriesRes.docs || []).map((cat: Category) => ({
      id: cat.id,
      title: cat.title,
      color: cat.color || null,
      type: cat.type || null,
    })),
  }
}
