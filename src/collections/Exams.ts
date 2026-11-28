import type { Access, CollectionConfig, Where } from 'payload'
import { slugField } from 'payload'

import { authenticated } from '../access/authenticated'
import { checkRole } from '../access/checkRole'
import { setOwner } from '../hooks/setOwner'
import { withCacheHooks, CacheTTL } from '../lib/payloadCacheHooks'

/**
 * Users can read their own custom exams AND system/default exam series.
 * Admins have global access.
 */
const readOwnOrSystemExam: Access = ({ req: { user } }) => {
  if (!user) return false
  if (checkRole('admin', user)) return true

  const where: Where = {
    or: [
      { owner: { equals: user.id } },
      { isSystem: { equals: true } },
    ],
  }
  return where
}

const ownOrAdmin: Access = ({ req: { user } }) => {
  if (!user) return false
  if (checkRole('admin', user)) return true
  return { owner: { equals: user.id } }
}

/**
 * Exams collection — parent exam series (e.g., JEE Main, GATE, NEET UG).
 * Referenced by TestScores (`test_scores.exam_id -> exams.id`) to group tests
 * cleanly in performance analytics and percentile trend charts.
 */
export const Exams: CollectionConfig = {
  slug: 'exams',
  access: {
    create: authenticated,
    read: readOwnOrSystemExam,
    update: ownOrAdmin,
    delete: ownOrAdmin,
  },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'shortCode', 'defaultDuration', 'defaultFullMarks', 'isSystem', 'updatedAt'],
    group: 'Tracking',
    description: 'Exam series referenced by TestScores for relational grouping and percentile performance graphs.',
  },
  hooks: withCacheHooks(
    'exams',
    {
      beforeChange: [setOwner],
    },
    CacheTTL.REFERENCE,
  ),
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
      admin: {
        description: 'Exam series name (e.g., JEE Main, GATE CS, NEET UG).',
      },
    },
    {
      name: 'shortCode',
      type: 'text',
      admin: {
        description: 'Short badge code shown in charts (e.g., JEEM, GATE).',
      },
    },
    {
      name: 'defaultDuration',
      label: 'Default Duration (mins)',
      type: 'number',
      min: 1,
      admin: {
        description: 'Typical duration in minutes used to prefill new test entries.',
      },
    },
    {
      name: 'defaultFullMarks',
      label: 'Default Full Marks',
      type: 'number',
      min: 1,
      admin: {
        description: 'Typical maximum marks used to prefill new test entries.',
      },
    },
    {
      name: 'description',
      type: 'textarea',
      admin: {
        description: 'Syllabus scope or pattern details for this exam.',
      },
    },
    {
      name: 'isSystem',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        position: 'sidebar',
        description: 'System exams are selectable by all operators.',
      },
    },
    {
      name: 'testScores',
      type: 'join',
      collection: 'test-scores',
      on: 'exam',
      admin: {
        description: 'All test scores linked to this exam (computed join — read only).',
      },
    },
    {
      name: 'owner',
      type: 'relationship',
      relationTo: 'users',
      admin: {
        position: 'sidebar',
        readOnly: true,
        condition: (data) => Boolean(data?.owner),
      },
    },
    slugField(),
  ],
  timestamps: true,
}
