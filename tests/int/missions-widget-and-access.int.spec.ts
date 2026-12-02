import { getPayload, type Payload, type PayloadRequest } from 'payload'
import config from '@/payload.config'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { classifyMissionBucket } from '@/components/Dashboard/MissionsWidget'

let payload: Payload
let demoUser: PayloadRequest['user'] = null
let adminUser: PayloadRequest['user'] = null
let createdProjectId: number | null = null
let createdMissionId: number | null = null

describe('Missions Dashboard Widget & Admin-Only Deletion Access', () => {
  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })

    const [demoRes, adminRes] = await Promise.all([
      payload.find({
        collection: 'users',
        where: { email: { equals: 'demo-author@example.com' } },
        limit: 1,
      }),
      payload.find({
        collection: 'users',
        where: { email: { equals: 'admin@toggledawn.com' } },
        limit: 1,
      }),
    ])

    demoUser = demoRes.docs?.[0] || null
    adminUser = adminRes.docs?.[0] || null
  })

  afterAll(async () => {
    if (createdMissionId !== null) {
      await payload
        .delete({
          collection: 'missions',
          id: createdMissionId,
          overrideAccess: true,
        })
        .catch(() => {})
      createdMissionId = null
    }
    if (createdProjectId !== null) {
      await payload
        .delete({
          collection: 'projects',
          id: createdProjectId,
          overrideAccess: true,
        })
        .catch(() => {})
      createdProjectId = null
    }
  })

  it('classifies mission statuses into active, inactive, and completed buckets', () => {
    expect(classifyMissionBucket('active', 'none')).toBe('active')
    expect(classifyMissionBucket('paused', 'none')).toBe('inactive')
    expect(classifyMissionBucket('planning', 'none')).toBe('inactive')
    expect(classifyMissionBucket('archived', 'none')).toBe('inactive')
    expect(classifyMissionBucket('active', 'terminated')).toBe('inactive')
    expect(classifyMissionBucket('completed', 'none')).toBe('completed')
    expect(classifyMissionBucket('active', 'admin-completed')).toBe('completed')
  })

  it('allows normal user to update mission status/data, forbids user delete, and allows admin delete', async () => {
    expect(demoUser).toBeTruthy()
    expect(adminUser).toBeTruthy()

    const suffix = Date.now()
    const project = await payload.create({
      collection: 'projects',
      overrideAccess: false,
      user: demoUser,
      data: {
        title: `Test Access Project ${suffix}`,
        slug: `test-access-project-${suffix}`,
        status: 'active',
        priority: 'medium',
      },
    })
    createdProjectId = project.id

    const mission = await payload.create({
      collection: 'missions',
      overrideAccess: false,
      user: demoUser,
      data: {
        title: `Test Access Mission ${suffix}`,
        slug: `test-access-mission-${suffix}`,
        status: 'active',
        priority: 'high',
        project: project.id,
        targetConfig: {
          mode: 'total',
          totalTargetHours: 12,
        },
        description: 'Initial mission description',
      },
    })
    createdMissionId = mission.id
    expect(mission.slug).toBeTruthy()

    // Normal owner can edit mission details and status
    const updatedMission = await payload.update({
      collection: 'missions',
      id: mission.id,
      overrideAccess: false,
      user: demoUser,
      data: {
        status: 'paused',
        description: 'Updated mission description via user',
      },
    })
    expect(updatedMission.status).toBe('paused')
    expect(updatedMission.description).toBe('Updated mission description via user')

    // Normal owner CANNOT delete their own mission or project
    await expect(
      payload.delete({
        collection: 'missions',
        id: mission.id,
        overrideAccess: false,
        user: demoUser,
      }),
    ).rejects.toThrow()

    await expect(
      payload.delete({
        collection: 'projects',
        id: project.id,
        overrideAccess: false,
        user: demoUser,
      }),
    ).rejects.toThrow()

    // Admin user CAN delete missions and projects (for /super-master)
    await payload.delete({
      collection: 'missions',
      id: mission.id,
      overrideAccess: false,
      user: adminUser,
    })
    createdMissionId = null

    await payload.delete({
      collection: 'projects',
      id: project.id,
      overrideAccess: false,
      user: adminUser,
    })
    createdProjectId = null
  })
})
