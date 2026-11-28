import { getPayload, type Payload } from 'payload'
import config from '@/payload.config'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

let payload: Payload
let createdScoreId: number | null = null

describe('Exams & TestScores Relational Integration', () => {
  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })
  })

  afterAll(async () => {
    if (createdScoreId !== null) {
      await payload.delete({
        collection: 'test-scores',
        id: createdScoreId,
        overrideAccess: true,
      })
      createdScoreId = null
    }
  })

  it('loads system Exam options and exam Categories from PostgreSQL', async () => {
    const examsRes = await payload.find({
      collection: 'exams',
      limit: 20,
      sort: 'title',
    })
    expect(examsRes.docs.length).toBeGreaterThanOrEqual(1)

    const catsRes = await payload.find({
      collection: 'categories',
      limit: 50,
    })
    const examCats = catsRes.docs.filter((c) => c.type === 'exam' || c.type === 'general')
    expect(examCats.length).toBeGreaterThanOrEqual(1)
  })

  it('persists all TestScore fields, FK links, auto accuracyRate, and decimal percentile cleanly', async () => {
    const usersRes = await payload.find({
      collection: 'users',
      limit: 1,
      where: {
        email: { equals: 'demo-author@example.com' },
      },
    })
    const operator = usersRes.docs[0]
    expect(operator).toBeDefined()

    const examsRes = await payload.find({
      collection: 'exams',
      limit: 1,
      where: { isSystem: { equals: true } },
    })
    const exam = examsRes.docs[0]
    expect(exam).toBeDefined()

    const catsRes = await payload.find({
      collection: 'categories',
      limit: 5,
      where: { type: { equals: 'exam' } },
    })
    const categoryIds = catsRes.docs.slice(0, 2).map((c) => c.id)

    const created = await payload.create({
      collection: 'test-scores',
      overrideAccess: false,
      user: operator,
      depth: 1,
      data: {
        title: 'Vitest Integration JEE Mock',
        slug: `vitest-jee-mock-${Date.now()}`,
        totalDuration: 180,
        exam: exam.id,
        categories: categoryIds,
        rank: 412,
        totalScore: 300,
        scoreObtained: 214.5,
        totalQuestions: 90,
        attemptedQuestions: 76,
        wrongQuestions: 11,
        percentile: 98.475,
        examDate: '2026-11-28',
        examType: 'mock',
      },
    })

    createdScoreId = created.id

    expect(created.title).toBe('Vitest Integration JEE Mock')
    expect(created.totalDuration).toBe(180)
    expect(created.rank).toBe(412)
    expect(created.totalScore).toBe(300)
    expect(created.scoreObtained).toBe(214.5)
    expect(created.percentage).toBe(71.5)
    expect(created.totalQuestions).toBe(90)
    expect(created.attemptedQuestions).toBe(76)
    expect(created.wrongQuestions).toBe(11)
    expect(created.accuracyRate).toBe(85.53)
    expect(created.percentile).toBe(98.475)

    const examRefId = typeof created.exam === 'object' && created.exam ? created.exam.id : created.exam
    expect(examRefId).toBe(exam.id)

    // Query back filtering by Exam Foreign Key (as AnalyticsChart / API does)
    const queried = await payload.find({
      collection: 'test-scores',
      where: { exam: { equals: exam.id } },
      depth: 1,
      overrideAccess: false,
      user: operator,
    })
    expect(queried.docs.some((d) => d.id === created.id)).toBe(true)
  })
})
