import type { CollectionConfig } from 'payload'
import { slugField } from 'payload'

import { authenticated } from '../access/authenticated'
import { ownOnly } from '../access/ownOnly'
import { setOwner } from '../hooks/setOwner'

const toSlugFallback = (raw: string): string =>
  raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `test-${Date.now()}`

const roundTo = (val: number, decimals = 2): number => {
  const factor = Math.pow(10, decimals)
  return Math.round(val * factor) / factor
}

/**
 * TestScores collection — relational exam performance tracking.
 *
 * FK relationships:
 *   test_scores.exam_id     -> exams.id      (primary grouping FK for AnalyticsChart percentile graphs)
 *   test_scores.mission_id  -> missions.id   (optional study mission FK)
 *   test_scores.project_id  -> projects.id   (optional parent project FK)
 *   test_scores_rels        -> categories.id (multi-select category checkboxes)
 *   test_scores.owner_id    -> users.id      (owner isolation FK)
 */
export const TestScores: CollectionConfig = {
  slug: 'test-scores',
  access: {
    create: authenticated,
    read: ownOnly,
    update: ownOnly,
    delete: ownOnly,
  },
  admin: {
    useAsTitle: 'title',
    defaultColumns: [
      'title',
      'exam',
      'scoreObtained',
      'totalScore',
      'percentile',
      'accuracyRate',
      'rank',
      'examDate',
    ],
    group: 'Tracking',
    description: 'Record detailed test results, question telemetry, ranks, and decimal percentiles for performance graphs.',
  },
  hooks: {
    beforeValidate: [
      ({ data, operation }) => {
        if (!data) return data

        // Harmonize Title <-> legacy examName
        if (!data.title && data.examName) {
          data.title = data.examName
        }
        if (!data.examName && data.title) {
          data.examName = data.title
        }

        // Normalize legacy fullMarks alias -> totalScore
        if (data.totalScore == null && data.fullMarks != null) {
          data.totalScore = data.fullMarks
        }

        // Ensure subject & examDate defaults for backward compatibility
        if (!data.subject || String(data.subject).trim() === '') {
          data.subject = data.examName || data.title || 'General'
        }
        if (!data.examDate) {
          data.examDate = new Date().toISOString()
        }

        // Fallback slug generation when creating programmatically
        if (operation === 'create' && !data.slug && data.title) {
          data.slug = `${toSlugFallback(String(data.title))}-${Date.now().toString(36).slice(-4)}`
        } else if (typeof data.slug === 'string' && data.slug.trim()) {
          data.slug = toSlugFallback(data.slug)
        }

        return data
      },
    ],
    beforeChange: [
      setOwner,
      ({ data }) => {
        if (!data) return data

        const score = data.scoreObtained != null ? Number(data.scoreObtained) : null
        const fullMarks = data.totalScore != null ? Number(data.totalScore) : null

        // Auto-calculate percentage cleanly (2 decimals)
        if (score != null && !Number.isNaN(score) && fullMarks != null && fullMarks > 0) {
          data.percentage = roundTo((score / fullMarks) * 100, 2)
        }

        // Auto-calculate accuracyRate when attempted & wrong counts are given and accuracy wasn't explicitly set
        const attempted = data.attemptedQuestions != null ? Number(data.attemptedQuestions) : null
        const wrong = data.wrongQuestions != null ? Number(data.wrongQuestions) : null
        if (
          (data.accuracyRate == null || data.accuracyRate === '') &&
          attempted != null &&
          attempted > 0 &&
          wrong != null &&
          wrong >= 0
        ) {
          const correct = Math.max(0, attempted - wrong)
          data.accuracyRate = roundTo((correct / attempted) * 100, 2)
        } else if (data.accuracyRate != null && data.accuracyRate !== '') {
          data.accuracyRate = Math.min(100, Math.max(0, roundTo(Number(data.accuracyRate), 2)))
        }

        // Preserve decimal percentile (e.g., 98.45 or 99.125)
        if (data.percentile != null && data.percentile !== '') {
          data.percentile = Math.min(100, Math.max(0, Number(data.percentile)))
        }

        return data
      },
    ],
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
      admin: {
        description: 'Test title (e.g. JEE Main Full Mock #4).',
      },
    },
    {
      name: 'exam',
      label: 'Exam',
      type: 'relationship',
      relationTo: 'exams',
      index: true,
      admin: {
        description: 'Foreign Key to the Exam series used for grouping performance graphs.',
      },
    },
    {
      name: 'categories',
      type: 'relationship',
      relationTo: 'categories',
      hasMany: true,
      filterOptions: {
        type: { in: ['exam', 'general'] },
      },
      admin: {
        description: 'Exam categories / tags for filtering and analysis.',
      },
    },
    {
      name: 'totalDuration',
      label: 'Total Test Duration (mins)',
      type: 'number',
      min: 1,
      admin: {
        description: 'Total allotted duration of the test in minutes.',
      },
    },
    {
      name: 'rank',
      type: 'number',
      min: 1,
      admin: {
        description: 'Rank achieved in this test.',
      },
    },
    {
      name: 'totalScore',
      label: 'Full Marks',
      type: 'number',
      required: true,
      min: 1,
      admin: {
        description: 'Full / maximum possible marks for the test.',
      },
    },
    {
      name: 'scoreObtained',
      label: 'Score',
      type: 'number',
      required: true,
      admin: {
        description: 'Score / marks obtained (supports decimals & negative marking).',
      },
    },
    {
      name: 'totalQuestions',
      label: 'Total Questions',
      type: 'number',
      min: 1,
      admin: {
        description: 'Total number of questions in the test.',
      },
    },
    {
      name: 'attemptedQuestions',
      label: 'Attempted Questions',
      type: 'number',
      min: 0,
      admin: {
        description: 'Total questions attempted.',
      },
    },
    {
      name: 'wrongQuestions',
      label: 'Number of Wrong Questions',
      type: 'number',
      min: 0,
      admin: {
        description: 'Total wrong answers.',
      },
    },
    {
      name: 'accuracyRate',
      label: 'Accuracy Rate (%)',
      type: 'number',
      min: 0,
      max: 100,
      admin: {
        description: 'Percentage of attempted questions answered correctly (supports decimals).',
      },
    },
    {
      name: 'percentile',
      label: 'Percentile',
      type: 'number',
      min: 0,
      max: 100,
      admin: {
        description: 'Test percentile (supports decimals such as 98.45) plotted on AnalyticsChart Y-axis.',
      },
    },
    {
      name: 'percentage',
      type: 'number',
      admin: {
        readOnly: true,
        description: 'Auto-calculated score percentage.',
        position: 'sidebar',
      },
    },
    {
      name: 'examName',
      label: 'Exam Label (Legacy)',
      type: 'text',
      admin: {
        description: 'Synced exam display name for legacy compatibility.',
        position: 'sidebar',
      },
    },
    {
      name: 'subject',
      type: 'text',
      admin: {
        description: 'Subject area tested.',
        position: 'sidebar',
      },
    },
    {
      name: 'examDate',
      type: 'date',
      required: true,
      admin: {
        date: {
          pickerAppearance: 'dayOnly',
        },
        position: 'sidebar',
      },
    },
    {
      name: 'examType',
      type: 'select',
      defaultValue: 'test',
      options: [
        { label: 'Quiz', value: 'quiz' },
        { label: 'Test', value: 'test' },
        { label: 'Mid-Term', value: 'midterm' },
        { label: 'Final', value: 'final' },
        { label: 'Mock', value: 'mock' },
        { label: 'Practice', value: 'practice' },
      ],
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'notes',
      type: 'textarea',
      admin: {
        description: 'Reflections, mistakes to review, weak areas.',
      },
    },
    // Foreign Keys to Missions & Projects for relational performance mapping
    {
      name: 'project',
      type: 'relationship',
      relationTo: 'projects',
      index: true,
      admin: {
        description: 'Foreign Key to the parent study project for relational tracking.',
        position: 'sidebar',
      },
    },
    {
      name: 'mission',
      type: 'relationship',
      relationTo: 'missions',
      index: true,
      admin: {
        description: 'Foreign Key to the study mission this test belongs to.',
        position: 'sidebar',
      },
    },
    // Owner — auto-set FK
    {
      name: 'owner',
      type: 'relationship',
      relationTo: 'users',
      required: true,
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
