import type { CollectionBeforeChangeHook, CollectionBeforeValidateHook, CollectionConfig } from 'payload'
import { slugField } from 'payload'

import { authenticated } from '../access/authenticated'
import { ownOnly } from '../access/ownOnly'
import { setOwner } from '../hooks/setOwner'
import { defaultLexical } from '@/fields/defaultLexical'

type PlannerTypeValue =
  | 'flowchart'
  | 'checklist'
  | 'outline'
  | 'mindmap'
  | 'richtext'
  | 'calendar'
  | 'google-tasks'
  | 'media'
  | 'emoji'
  | 'map'
  | 'clock'

function toUrlSlug(input: string): string {
  return (
    input
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'planner'
  )
}

/**
 * Ensures `slug` is populated before Payload field validation runs
 * (Payload's built-in `slugField()` only auto-generates in `beforeChange`, after `required: true` checks).
 */
const ensurePlannerSlug: CollectionBeforeValidateHook = async ({ data, operation, req, originalDoc }) => {
  if (!data) return data
  if (typeof data.slug === 'string' && data.slug.trim()) {
    data.slug = toUrlSlug(data.slug)
    return data
  }
  if (operation === 'create' || !originalDoc?.slug) {
    const sourceTitle = typeof data.title === 'string' && data.title.trim() ? data.title : `planner-${Date.now()}`
    const base = toUrlSlug(sourceTitle)
    let candidate = base
    try {
      const existing = await req.payload.find({
        collection: 'planners',
        where: { slug: { equals: candidate } },
        limit: 1,
        depth: 0,
        overrideAccess: true,
      })
      if (existing.docs && existing.docs.length > 0) {
        candidate = `${base}-${Date.now().toString(36).slice(-4)}`
      }
    } catch {
      candidate = `${base}-${Date.now().toString(36).slice(-4)}`
    }
    data.slug = candidate
  }
  return data
}

const analyzePlannerPlanTypes: CollectionBeforeChangeHook = ({ data, originalDoc }) => {
  const canvasData = (data?.canvasData ?? originalDoc?.canvasData) as
    | { nodes?: any[]; edges?: any[] }
    | undefined
  const richContent = data?.richContent ?? originalDoc?.richContent
  const detected = new Set<PlannerTypeValue>()

  const nodes = Array.isArray(canvasData?.nodes) ? canvasData.nodes : []
  const edges = Array.isArray(canvasData?.edges) ? canvasData.edges : []

  for (const node of nodes) {
    if (!node || typeof node !== 'object') continue
    switch (node.type) {
      case 'flowNode':
      case 'subFlowNode':
        detected.add('flowchart')
        if (node.data?.variant === 'outline') detected.add('outline')
        break
      case 'textNode':
      case 'stickyNode':
        detected.add('richtext')
        break
      case 'taskNode':
        if (node.data?.googleListId || node.data?.mode === 'google') {
          detected.add('google-tasks')
        }
        if ((Array.isArray(node.data?.tasks) && node.data.tasks.length > 0) || node.data?.mode !== 'google') {
          detected.add('checklist')
        }
        break
      case 'calendarNode':
        detected.add('calendar')
        break
      case 'clockNode':
        detected.add('clock')
        break
      case 'mediaNode':
        detected.add('media')
        break
      case 'emojiNode':
        detected.add('emoji')
        break
      case 'mapNode':
        if (node.data?.mapMode === 'mindmap') {
          detected.add('mindmap')
        } else {
          detected.add('map')
        }
        break
    }
  }

  if (edges.length > 0) {
    detected.add('flowchart')
  }

  const richChildren = richContent?.root?.children
  if (Array.isArray(richChildren) && richChildren.some((c: any) => JSON.stringify(c).length > 35)) {
    detected.add('richtext')
  }

  if (detected.size > 0 || (Array.isArray(data?.planTypes) && data.planTypes.length > 0)) {
    data.planTypes = Array.from(detected)
  }

  return data
}

/**
 * Planners collection — flexible planning boards for missions AND projects.
 *
 * Users can create MULTIPLE planners per mission/project.
 * Each planner holds structured plan data: flow charts (xyflow), checklists,
 * mind-maps, outlines, free-form notes, or any combination.
 *
 * FK relationships:
 *   planners.mission → missions.id    (optional)
 *   planners.project → projects.id    (optional)
 *   planners.owner   → users.id
 *
 * Key features:
 *   - Multi-type: planType is auto-computed hasMany based on canvas content
 *   - canvasData: JSON field storing xyflow nodes, edges, viewport
 *   - richContent: Lexical editor for standalone rich text in planner
 *   - Preview support for both admin and frontend users
 *   - Slug-based navigation
 */
export const Planners: CollectionConfig = {
  slug: 'planners',
  access: {
    create: authenticated,
    read: ownOnly,
    update: ownOnly,
    delete: ownOnly,
  },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'mission', 'project', 'planTypes', 'status', 'updatedAt'],
    group: 'Core',
    description:
      'Flexible planning boards for missions and projects. Create flow charts, checklists, mind-maps, and more.',
    livePreview: {
      url: ({ data }) => {
        const slug = data?.slug
        if (slug) return `/planners/${slug}/preview`
        return `/planners/preview`
      },
    },
    preview: (doc) => {
      if (doc?.slug) {
        return `/planners/${doc.slug}/preview`
      }
      return null
    },
  },
  hooks: {
    beforeValidate: [ensurePlannerSlug],
    beforeChange: [setOwner, analyzePlannerPlanTypes],
  },
  fields: [
    // ─────────────────────────────────────────────────────────────
    // 1. IDENTITY
    // ─────────────────────────────────────────────────────────────
    {
      name: 'title',
      type: 'text',
      required: true,
      admin: {
        description: 'Name of this planner (e.g. "Sprint Plan Week 1", "Project Roadmap").',
      },
    },
    {
      name: 'description',
      type: 'textarea',
      admin: {
        description: 'Brief summary of what this planner covers.',
      },
    },

    // ─────────────────────────────────────────────────────────────
    // 2. RELATIONSHIPS — Optional links to mission and/or project
    //    A planner can belong to: mission only, project only, both, or standalone.
    // ─────────────────────────────────────────────────────────────
    {
      name: 'mission',
      type: 'relationship',
      relationTo: 'missions',
      admin: {
        position: 'sidebar',
        description: 'Link this planner to a specific mission (optional).',
      },
    },
    {
      name: 'project',
      type: 'relationship',
      relationTo: 'projects',
      admin: {
        position: 'sidebar',
        description: 'Link this planner to a specific project (optional).',
      },
    },

    // ─────────────────────────────────────────────────────────────
    // 3. STATUS & PUBLISHING
    // ─────────────────────────────────────────────────────────────
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'draft',
      options: [
        { label: '📝 Draft', value: 'draft' },
        { label: '🚀 Published', value: 'published' },
        { label: '🗄 Archived', value: 'archived' },
      ],
      admin: {
        position: 'sidebar',
      },
    },

    // ─────────────────────────────────────────────────────────────
    // 4. PLAN TYPES — auto-computed hasMany based on canvas content
    //    A single planner can contain multiple types simultaneously.
    //    Auto-populated on save based on content analysis.
    // ─────────────────────────────────────────────────────────────
    {
      name: 'planTypes',
      label: 'Plan Types (auto-detected)',
      type: 'select',
      hasMany: true,
      options: [
        { label: '🔀 Flowchart', value: 'flowchart' },
        { label: '☑️ Checklist', value: 'checklist' },
        { label: '📋 Outline / Steps', value: 'outline' },
        { label: '🧠 Mind-Map', value: 'mindmap' },
        { label: '📝 Rich Text', value: 'richtext' },
        { label: '📅 Calendar', value: 'calendar' },
        { label: '✅ Google Tasks', value: 'google-tasks' },
        { label: '🖼 Media', value: 'media' },
        { label: '😀 Emoji / Icons', value: 'emoji' },
        { label: '🗺 Map', value: 'map' },
        { label: '🕐 Clock / Timer', value: 'clock' },
      ],
      admin: {
        position: 'sidebar',
        description:
          'Auto-detected from canvas content. Shows what types of planning elements are used in this planner.',
        readOnly: true,
      },
    },

    // ─────────────────────────────────────────────────────────────
    // 5. CANVAS DATA — xyflow nodes, edges, viewport
    //    Stores the complete xyflow canvas state as JSON.
    //    Each node has a type, position, data (content), etc.
    // ─────────────────────────────────────────────────────────────
    {
      name: 'canvasData',
      label: 'Canvas Data',
      type: 'json',
      admin: {
        description:
          'Stores the xyflow canvas state: nodes, edges, viewport. Managed by the frontend canvas editor.',
      },
    },

    // ─────────────────────────────────────────────────────────────
    // 6. RICH TEXT CONTENT — Payload Lexical editor for standalone content
    // ─────────────────────────────────────────────────────────────
    {
      name: 'richContent',
      label: 'Rich Text Content',
      type: 'richText',
      editor: defaultLexical,
      admin: {
        description:
          'Optional standalone rich text content (can also be embedded in flow nodes).',
      },
    },

    // ─────────────────────────────────────────────────────────────
    // 7. CATEGORIES & TAGS — for filtering and organization
    // ─────────────────────────────────────────────────────────────
    {
      name: 'category',
      type: 'select',
      hasMany: true,
      options: [
        { label: '📊 Strategy', value: 'strategy' },
        { label: '📋 Sprint Plan', value: 'sprint' },
        { label: '🗺 Roadmap', value: 'roadmap' },
        { label: '🧠 Brainstorm', value: 'brainstorm' },
        { label: '📚 Study Plan', value: 'study' },
        { label: '💪 Workout / Habit', value: 'habit' },
        { label: '💼 Business', value: 'business' },
        { label: '🎯 Goals', value: 'goals' },
        { label: '📝 General', value: 'general' },
      ],
      admin: {
        position: 'sidebar',
        description: 'Categorize this planner for filtering.',
      },
    },
    {
      name: 'tags',
      type: 'text',
      hasMany: true,
      admin: {
        position: 'sidebar',
        description: 'Add tags for search and filtering (e.g. "week-1", "frontend", "urgent").',
      },
    },

    // ─────────────────────────────────────────────────────────────
    // 8. VISUAL METADATA
    // ─────────────────────────────────────────────────────────────
    {
      name: 'color',
      type: 'text',
      defaultValue: '#00f0ff',
      admin: {
        position: 'sidebar',
        description: 'Visual color for HUD display.',
      },
    },
    {
      name: 'sortOrder',
      type: 'number',
      defaultValue: 0,
      admin: {
        position: 'sidebar',
        description: 'Display order among planners.',
      },
    },

    // ─────────────────────────────────────────────────────────────
    // 9. OWNER — auto-set
    //    FK: planners.owner → users.id
    // ─────────────────────────────────────────────────────────────
    {
      name: 'owner',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      admin: {
        position: 'sidebar',
        readOnly: true,
        condition: (data) => Boolean(data?.owner),
        description: 'Owner is set automatically on creation.',
      },
    },
    slugField(),
  ],
  timestamps: true,
}
