import { NextRequest, NextResponse } from 'next/server'
import { getPayload, type Where } from 'payload'
import configPromise from '@payload-config'

const toSlug = (raw: string): string =>
  raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `test-${Date.now()}`

const parseOptionalInt = (val: unknown): number | undefined => {
  if (val === null || val === undefined || val === '') return undefined
  const num = Number(val)
  if (!Number.isFinite(num)) return undefined
  return Math.trunc(num)
}

const parseOptionalNum = (val: unknown): number | undefined => {
  if (val === null || val === undefined || val === '') return undefined
  const num = Number(val)
  if (!Number.isFinite(num)) return undefined
  return num
}

const extractRelationId = (val: unknown): number | undefined => {
  if (typeof val === 'number' && Number.isFinite(val)) return val
  if (typeof val === 'string' && val.trim() !== '' && Number.isFinite(Number(val))) {
    return Number(val)
  }
  if (typeof val === 'object' && val !== null && 'id' in val) {
    return extractRelationId((val as { id: unknown }).id)
  }
  return undefined
}

export async function GET(req: NextRequest) {
  try {
    const payload = await getPayload({ config: configPromise })
    const { user } = await payload.auth({ headers: req.headers })

    if (!user) {
      return NextResponse.json(
        { success: false, error: 'Authentication required' },
        { status: 401 },
      )
    }

    const { searchParams } = req.nextUrl
    const subject = searchParams.get('subject') || searchParams.get('where[subject][equals]')
    const examIdRaw = searchParams.get('examId') || searchParams.get('where[exam][equals]')
    const missionIdRaw = searchParams.get('missionId') || searchParams.get('where[mission][equals]')
    const projectIdRaw = searchParams.get('projectId') || searchParams.get('where[project][equals]')
    const sort = searchParams.get('sort') || '-examDate'
    const limit = Math.min(Math.max(Number(searchParams.get('limit')) || 100, 1), 500)
    const page = Math.max(Number(searchParams.get('page')) || 1, 1)
    const depthParam = searchParams.get('depth')
    const depth = depthParam !== null ? Math.min(Math.max(Number(depthParam) || 0, 0), 2) : 1

    const clauses: Where[] = []
    if (subject) {
      clauses.push({ subject: { equals: subject } })
    }
    const examId = parseOptionalInt(examIdRaw)
    if (examId !== undefined) {
      clauses.push({ exam: { equals: examId } })
    }
    const missionId = parseOptionalInt(missionIdRaw)
    if (missionId !== undefined) {
      clauses.push({ mission: { equals: missionId } })
    }
    const projectId = parseOptionalInt(projectIdRaw)
    if (projectId !== undefined) {
      clauses.push({ project: { equals: projectId } })
    }

    const where: Where | undefined =
      clauses.length === 1 ? clauses[0] : clauses.length > 1 ? { and: clauses } : undefined

    const res = await payload.find({
      collection: 'test-scores',
      where,
      sort,
      limit,
      page,
      depth,
      pagination: Boolean(searchParams.get('page')),
      overrideAccess: false,
      user,
    })

    const scores = res.docs || []
    const avgScore =
      scores.length > 0
        ? Math.round(
            (scores.reduce(
              (sum, s) =>
                sum +
                (s.percentage ??
                  (s.totalScore > 0 ? (s.scoreObtained / s.totalScore) * 100 : 0)),
              0,
            ) /
              scores.length) *
              100,
          ) / 100
        : 0

    const withPercentile = scores.filter((s) => s.percentile != null)
    const avgPercentile =
      withPercentile.length > 0
        ? Math.round(
            (withPercentile.reduce((sum, s) => sum + Number(s.percentile ?? 0), 0) /
              withPercentile.length) *
              100,
          ) / 100
        : null

    return NextResponse.json({
      success: true,
      docs: scores,
      totalDocs: res.totalDocs ?? scores.length,
      analytics: {
        totalTests: scores.length,
        averagePercentage: avgScore,
        averagePercentile: avgPercentile,
        latest: scores[0] || null,
      },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to fetch test scores'
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const payload = await getPayload({ config: configPromise })
    const { user } = await payload.auth({ headers: req.headers })

    if (!user) {
      return NextResponse.json(
        { success: false, error: 'Authentication required' },
        { status: 401 },
      )
    }

    const body = (await req.json()) as Record<string, unknown>

    const title = String(body.title || body.examName || '').trim()
    const scoreObtained = parseOptionalNum(body.scoreObtained ?? body.score)
    const totalScore = parseOptionalNum(body.totalScore ?? body.fullMarks ?? 100)
    const totalDuration = parseOptionalNum(body.totalDuration)
    const rank = parseOptionalInt(body.rank)
    const totalQuestions = parseOptionalInt(body.totalQuestions)
    const attemptedQuestions = parseOptionalInt(body.attemptedQuestions)
    const wrongQuestions = parseOptionalInt(body.wrongQuestions)
    const accuracyRate = parseOptionalNum(body.accuracyRate)
    const percentile = parseOptionalNum(body.percentile)
    const examId = extractRelationId(body.exam)
    const missionId = extractRelationId(body.mission)
    const projectId = extractRelationId(body.project)

    const categoriesRaw = Array.isArray(body.categories) ? body.categories : []
    const categories = categoriesRaw
      .map(extractRelationId)
      .filter((id): id is number => id !== undefined)

    if (!title || scoreObtained === undefined || totalScore === undefined || totalScore <= 0) {
      return NextResponse.json(
        {
          success: false,
          error: 'title (or examName), scoreObtained, and fullMarks (> 0) are required',
        },
        { status: 400 },
      )
    }

    if (
      totalQuestions !== undefined &&
      attemptedQuestions !== undefined &&
      attemptedQuestions > totalQuestions
    ) {
      return NextResponse.json(
        {
          success: false,
          error: 'Attempted questions cannot exceed total questions.',
        },
        { status: 400 },
      )
    }

    if (
      attemptedQuestions !== undefined &&
      wrongQuestions !== undefined &&
      wrongQuestions > attemptedQuestions
    ) {
      return NextResponse.json(
        {
          success: false,
          error: 'Wrong questions cannot exceed attempted questions.',
        },
        { status: 400 },
      )
    }

    if (percentile !== undefined && (percentile < 0 || percentile > 100)) {
      return NextResponse.json(
        { success: false, error: 'Percentile must be between 0 and 100.' },
        { status: 400 },
      )
    }

    if (accuracyRate !== undefined && (accuracyRate < 0 || accuracyRate > 100)) {
      return NextResponse.json(
        { success: false, error: 'Accuracy rate must be between 0 and 100.' },
        { status: 400 },
      )
    }

    let resolvedExamTitle = typeof body.examName === 'string' ? body.examName.trim() : ''
    if (examId !== undefined && !resolvedExamTitle) {
      try {
        const examDoc = await payload.findByID({
          collection: 'exams',
          id: examId,
          depth: 0,
          overrideAccess: false,
          user,
        })
        if (examDoc?.title) resolvedExamTitle = examDoc.title
      } catch {
        // Ignore if exam lookup fails; Payload FK validation will check existence
      }
    }

    const rawSlug =
      typeof body.slug === 'string' && body.slug.trim()
        ? toSlug(body.slug)
        : `${toSlug(title)}-${Date.now().toString(36).slice(-4)}`

    const examTypeAllowed = ['quiz', 'test', 'midterm', 'final', 'mock', 'practice'] as const
    const examType =
      typeof body.examType === 'string' &&
      (examTypeAllowed as readonly string[]).includes(body.examType)
        ? (body.examType as (typeof examTypeAllowed)[number])
        : 'test'

    const subject =
      typeof body.subject === 'string' && body.subject.trim()
        ? body.subject.trim()
        : resolvedExamTitle || title

    const doc = await payload.create({
      collection: 'test-scores',
      depth: 1,
      overrideAccess: false,
      user,
      data: {
        title,
        slug: rawSlug,
        examName: resolvedExamTitle || title,
        subject,
        scoreObtained,
        totalScore,
        examDate:
          typeof body.examDate === 'string' && body.examDate
            ? body.examDate
            : new Date().toISOString(),
        examType,
        notes: typeof body.notes === 'string' ? body.notes : '',
        ...(totalDuration !== undefined ? { totalDuration } : {}),
        ...(rank !== undefined ? { rank } : {}),
        ...(totalQuestions !== undefined ? { totalQuestions } : {}),
        ...(attemptedQuestions !== undefined ? { attemptedQuestions } : {}),
        ...(wrongQuestions !== undefined ? { wrongQuestions } : {}),
        ...(accuracyRate !== undefined ? { accuracyRate } : {}),
        ...(percentile !== undefined ? { percentile } : {}),
        ...(examId !== undefined ? { exam: examId } : {}),
        ...(missionId !== undefined ? { mission: missionId } : {}),
        ...(projectId !== undefined ? { project: projectId } : {}),
        ...(categories.length > 0 ? { categories } : {}),
      },
    })

    // Compute updated percentile / score trend for this exam (or subject)
    const trendWhere: Where =
      examId !== undefined ? { exam: { equals: examId } } : { subject: { equals: subject } }

    const relatedScores = await payload.find({
      collection: 'test-scores',
      where: trendWhere,
      sort: 'examDate',
      limit: 30,
      pagination: false,
      overrideAccess: false,
      user,
    })

    const allDocs = relatedScores.docs || []
    const trend = allDocs.map((s) => ({
      id: s.id,
      title: s.title,
      percentile:
        s.percentile ??
        s.percentage ??
        (s.totalScore > 0 ? Math.round((s.scoreObtained / s.totalScore) * 10000) / 100 : 0),
      percentage:
        s.percentage ??
        (s.totalScore > 0 ? Math.round((s.scoreObtained / s.totalScore) * 10000) / 100 : 0),
      examDate: s.examDate,
    }))

    const avgPercentile =
      trend.length > 0
        ? Math.round(
            (trend.reduce((acc, t) => acc + t.percentile, 0) / trend.length) * 100,
          ) / 100
        : 0

    return NextResponse.json(
      {
        success: true,
        doc,
        analytics: {
          examId: examId ?? null,
          subject,
          trend,
          averageScore: avgPercentile,
          latestScore: trend[trend.length - 1]?.percentile ?? 0,
        },
      },
      { status: 201 },
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to record test score'
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}
