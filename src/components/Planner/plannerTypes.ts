import type { Node, Edge } from '@xyflow/react'

export type PlannerNodeKind =
  | 'flowNode'
  | 'subFlowNode'
  | 'textNode'
  | 'taskNode'
  | 'calendarNode'
  | 'clockNode'
  | 'mediaNode'
  | 'emojiNode'
  | 'mapNode'
  | 'stickyNode'

export type FlowVariant = 'start' | 'process' | 'decision' | 'milestone' | 'outline'

export type PlanTypeValue =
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

export interface PlannerTaskItem {
  id: string
  text: string
  done: boolean
  due?: string
  googleTaskId?: string
  googleListId?: string
}

export interface ClockSlotItem {
  id: string
  time: string
  endTime?: string
  label: string
  category?: 'focus' | 'meeting' | 'habit' | 'break'
}

export interface PlannerMetadataState {
  title: string
  description: string
  missionId?: number
  projectId?: number
  category: string[]
  tags: string[]
  color: string
  isGoogleConnected: boolean
  hasCalendarScope?: boolean
}

export type CanvasBackgroundStyle = 'dots' | 'lines' | 'cross' | 'none'
export type EdgeCurveStyle = 'smoothstep' | 'bezier' | 'step' | 'straight'

export interface PlannerCanvasCallbacks {
  isEditing: boolean
  isGoogleConnected: boolean
  hasCalendarScope: boolean
  onUpdateNodeData: (nodeId: string, patch: Record<string, any>) => void
  onDeleteNode: (nodeId: string) => void
  onDuplicateNode: (nodeId: string) => void
  onFocusInspector: (nodeId: string) => void
  onAppendConnectedNode: (sourceNodeId: string, kind: PlannerNodeKind, extraData?: Record<string, any>) => void
  onSpawnMindmapBranch: (sourceNodeId: string) => void
  onDetachFromParent: (nodeId: string) => void
}

export interface ToolPaletteItem {
  kind: PlannerNodeKind
  label: string
  shortLabel: string
  group: 'flowchart' | 'modules' | 'spatial'
  description: string
  accent: string
  defaultSize: { width: number; height: number }
  defaultData: Record<string, any>
}

export const PLANNER_TOOL_PALETTE: ToolPaletteItem[] = [
  {
    kind: 'flowNode',
    label: 'Start / Trigger',
    shortLabel: 'Start',
    group: 'flowchart',
    description: 'Entry terminator node for a mission or workflow',
    accent: '#00ff9d',
    defaultSize: { width: 190, height: 82 },
    defaultData: { variant: 'start', label: 'Start Objective', subtitle: 'Trigger condition', status: 'active', accent: '#00ff9d' },
  },
  {
    kind: 'flowNode',
    label: 'Process / Step',
    shortLabel: 'Step',
    group: 'flowchart',
    description: 'Actionable phase or step in a flowchart',
    accent: '#00f0ff',
    defaultSize: { width: 210, height: 96 },
    defaultData: { variant: 'process', label: 'Action Phase', subtitle: 'Describe step...', status: 'todo', accent: '#00f0ff' },
  },
  {
    kind: 'flowNode',
    label: 'Decision Branch',
    shortLabel: 'Decision',
    group: 'flowchart',
    description: 'Conditional diamond split (Yes / No paths)',
    accent: '#f59e0b',
    defaultSize: { width: 210, height: 112 },
    defaultData: { variant: 'decision', label: 'Criteria Met?', subtitle: 'Branch condition', status: 'todo', accent: '#f59e0b' },
  },
  {
    kind: 'flowNode',
    label: 'Milestone / End',
    shortLabel: 'Milestone',
    group: 'flowchart',
    description: 'Target checkpoint or completion gate',
    accent: '#a855f7',
    defaultSize: { width: 205, height: 96 },
    defaultData: { variant: 'milestone', label: 'Target Milestone', subtitle: 'Deliverable goal', status: 'todo', accent: '#a855f7' },
  },
  {
    kind: 'subFlowNode',
    label: 'Sub-Flow Group',
    shortLabel: 'Sub-Flow',
    group: 'flowchart',
    description: 'Resizable container that groups child nodes inside it',
    accent: '#a855f7',
    defaultSize: { width: 380, height: 260 },
    defaultData: { label: 'Sub-Flow Phase', subtitle: 'Drag nodes inside to group them', accent: '#a855f7' },
  },
  {
    kind: 'stickyNode',
    label: 'Sticky Note',
    shortLabel: 'Note',
    group: 'flowchart',
    description: 'Quick free-form canvas callout or brainstorm note',
    accent: '#eab308',
    defaultSize: { width: 200, height: 140 },
    defaultData: { label: 'Quick Idea', content: 'Capture thought...', accent: '#eab308' },
  },
  {
    kind: 'textNode',
    label: 'Rich Text Editor',
    shortLabel: 'Text',
    group: 'modules',
    description: 'Formatted text block (headings, bold, lists, quotes, code)',
    accent: '#00f0ff',
    defaultSize: { width: 260, height: 170 },
    defaultData: {
      title: 'Tactical Brief',
      content: '**Objective**\n- Key point 1\n- Key point 2',
      accent: '#00f0ff',
    },
  },
  {
    kind: 'taskNode',
    label: 'Google Tasks / List',
    shortLabel: 'Tasks',
    group: 'modules',
    description: 'Single Google Task, Google Task List, or local checklist',
    accent: '#10b981',
    defaultSize: { width: 250, height: 195 },
    defaultData: {
      title: 'Execution Checklist',
      mode: 'local', // 'local' | 'google' | 'single-google'
      googleListId: '',
      googleListTitle: '',
      tasks: [
        { id: 't-1', text: 'Define core deliverables', done: false },
        { id: 't-2', text: 'Review blockers', done: false },
      ],
      accent: '#10b981',
    },
  },
  {
    kind: 'calendarNode',
    label: 'Google Calendar',
    shortLabel: 'Calendar',
    group: 'modules',
    description: 'Pick dates & view Google Calendar / ToggleDawn events',
    accent: '#f43f5e',
    defaultSize: { width: 245, height: 190 },
    defaultData: {
      title: 'Target Schedule',
      date: new Date().toISOString().slice(0, 10),
      eventSummary: '',
      accent: '#f43f5e',
    },
  },
  {
    kind: 'clockNode',
    label: 'Day Clock',
    shortLabel: 'Clock',
    group: 'modules',
    description: 'Analog/digital clock & daily time-block schedule',
    accent: '#f97316',
    defaultSize: { width: 240, height: 210 },
    defaultData: {
      title: 'Day Timeblock',
      time: '09:00',
      endTime: '11:00',
      slots: [
        { id: 's-1', time: '09:00', endTime: '11:00', label: 'Deep Work Block', category: 'focus' },
        { id: 's-2', time: '14:00', endTime: '15:00', label: 'Review & Sync', category: 'meeting' },
      ],
      accent: '#f97316',
    },
  },
  {
    kind: 'mediaNode',
    label: 'Media & Upload',
    shortLabel: 'Media',
    group: 'spatial',
    description: 'Upload via Payload Media or embed Image / Video / Audio URL',
    accent: '#ec4899',
    defaultSize: { width: 250, height: 200 },
    defaultData: {
      title: 'Reference Media',
      mediaType: 'image',
      url: '',
      caption: '',
      accent: '#ec4899',
    },
  },
  {
    kind: 'emojiNode',
    label: 'Icon / Emoji',
    shortLabel: 'Badge',
    group: 'spatial',
    description: 'Scalable Emoji or tactical Lucide icon marker',
    accent: '#eab308',
    defaultSize: { width: 130, height: 115 },
    defaultData: {
      mode: 'emoji', // 'emoji' | 'icon'
      emoji: '🎯',
      iconName: 'Target',
      label: 'Focus Target',
      accent: '#eab308',
    },
  },
  {
    kind: 'mapNode',
    label: 'Map / Mind-Map',
    shortLabel: 'Map',
    group: 'spatial',
    description: 'OpenStreetMap location pin OR branching Mind-Map hub',
    accent: '#6366f1',
    defaultSize: { width: 270, height: 225 },
    defaultData: {
      mapMode: 'location', // 'location' | 'mindmap'
      location: 'Command HQ',
      lat: 28.6139,
      lng: 77.209,
      zoom: 12,
      centralTopic: 'Core Strategy',
      branches: ['Research', 'Execution', 'Launch'],
      accent: '#6366f1',
    },
  },
]

/**
 * Computes auto-detected plan types from current xyflow nodes, edges, and Lexical richContent.
 */
export function detectPlanTypesFromCanvas(
  nodes: Node[],
  edges: Edge[],
  richContent?: any,
): PlanTypeValue[] {
  const types = new Set<PlanTypeValue>()

  for (const node of nodes) {
    switch (node.type) {
      case 'flowNode':
      case 'subFlowNode':
        types.add('flowchart')
        if (node.data?.variant === 'outline') types.add('outline')
        break
      case 'textNode':
      case 'stickyNode':
        types.add('richtext')
        break
      case 'taskNode':
        if (node.data?.googleListId || node.data?.mode === 'google' || node.data?.mode === 'single-google') {
          types.add('google-tasks')
        }
        if (node.data?.mode !== 'google' || (Array.isArray(node.data?.tasks) && node.data.tasks.length > 0)) {
          types.add('checklist')
        }
        break
      case 'calendarNode':
        types.add('calendar')
        break
      case 'clockNode':
        types.add('clock')
        break
      case 'mediaNode':
        types.add('media')
        break
      case 'emojiNode':
        types.add('emoji')
        break
      case 'mapNode':
        if (node.data?.mapMode === 'mindmap') {
          types.add('mindmap')
        } else {
          types.add('map')
        }
        break
    }
  }

  if (edges.length > 0) {
    types.add('flowchart')
  }

  const richChildren = richContent?.root?.children
  if (Array.isArray(richChildren) && richChildren.some((c: any) => JSON.stringify(c).length > 35)) {
    types.add('richtext')
  }

  return Array.from(types)
}

/**
 * Converts plain/markdown lines into Payload Lexical JSON state matching defaultLexical features.
 */
export function textToLexicalJson(text: string): any {
  const lines = text.split('\n')
  const children = (lines.length > 0 ? lines : ['']).map((line) => ({
    type: 'paragraph',
    children: line
      ? [
          {
            type: 'text',
            text: line,
            version: 1,
            detail: 0,
            format: line.startsWith('**') && line.endsWith('**') ? 1 : 0,
            mode: 'normal',
            style: '',
          },
        ]
      : [],
    direction: 'ltr',
    format: '',
    indent: 0,
    version: 1,
  }))

  return {
    root: {
      type: 'root',
      children,
      direction: 'ltr',
      format: '',
      indent: 0,
      version: 1,
    },
  }
}

export function lexicalJsonToText(lexicalData: any): string {
  const children = lexicalData?.root?.children
  if (!Array.isArray(children)) return ''
  return children
    .map((node: any) => {
      if (!Array.isArray(node?.children)) return ''
      return node.children.map((child: any) => child?.text || '').join('')
    })
    .join('\n')
}

export type StarterTemplateId = 'sprint-flow' | 'daily-clock' | 'mindmap'

export function buildStarterTemplate(templateId: StarterTemplateId): {
  nodes: Node[]
  edges: Edge[]
} {
  const today = new Date().toISOString().slice(0, 10)

  if (templateId === 'sprint-flow') {
    const nodes: Node[] = [
      {
        id: 'tpl-start',
        type: 'flowNode',
        position: { x: 260, y: 40 },
        style: { width: 190, height: 82 },
        data: { variant: 'start', label: 'Mission Kickoff', subtitle: 'Define sprint objective', status: 'done', accent: '#00ff9d' },
      },
      {
        id: 'tpl-decision',
        type: 'flowNode',
        position: { x: 250, y: 170 },
        style: { width: 210, height: 108 },
        data: { variant: 'decision', label: 'Scope Locked?', subtitle: 'All specs finalized?', status: 'active', accent: '#f59e0b' },
      },
      {
        id: 'tpl-group',
        type: 'subFlowNode',
        position: { x: 60, y: 330 },
        style: { width: 590, height: 270 },
        data: { label: 'Execution Sub-Flow', subtitle: 'Parallel workstreams inside group', accent: '#a855f7' },
      },
      {
        id: 'tpl-tasks',
        type: 'taskNode',
        parentId: 'tpl-group',
        extent: 'parent',
        position: { x: 24, y: 52 },
        style: { width: 250, height: 190 },
        data: {
          title: 'Sprint Deliverables',
          mode: 'local',
          tasks: [
            { id: 't1', text: 'Architecture diagram', done: true },
            { id: 't2', text: 'Core implementation', done: false },
            { id: 't3', text: 'Verification tests', done: false },
          ],
          accent: '#10b981',
        },
      },
      {
        id: 'tpl-notes',
        type: 'textNode',
        parentId: 'tpl-group',
        extent: 'parent',
        position: { x: 305, y: 52 },
        style: { width: 260, height: 190 },
        data: {
          title: 'Sprint Brief',
          content: '**Success Criteria**\n- Zero blocking bugs\n- Deployed to staging\n- Checklist signed off',
          accent: '#00f0ff',
        },
      },
    ]
    const edges: Edge[] = [
      {
        id: 'e-start-dec',
        source: 'tpl-start',
        target: 'tpl-decision',
        sourceHandle: 'bottom',
        targetHandle: 'top',
        type: 'plannerEdge',
        animated: true,
        data: { label: 'Next', pathType: 'smoothstep', color: '#00f0ff' },
      },
      {
        id: 'e-dec-tasks',
        source: 'tpl-decision',
        target: 'tpl-tasks',
        sourceHandle: 'bottom',
        targetHandle: 'top',
        type: 'plannerEdge',
        animated: true,
        data: { label: 'Yes — Execute', pathType: 'smoothstep', color: '#10b981' },
      },
    ]
    return { nodes, edges }
  }

  if (templateId === 'daily-clock') {
    const nodes: Node[] = [
      {
        id: 'tpl-cal',
        type: 'calendarNode',
        position: { x: 80, y: 80 },
        style: { width: 245, height: 190 },
        data: { title: 'Target Date', date: today, eventSummary: 'Focused Tactical Day', accent: '#f43f5e' },
      },
      {
        id: 'tpl-clock',
        type: 'clockNode',
        position: { x: 380, y: 70 },
        style: { width: 250, height: 220 },
        data: {
          title: 'Daily Time Blocks',
          time: '09:00',
          endTime: '11:30',
          slots: [
            { id: 'c1', time: '09:00', endTime: '11:30', label: 'Deep Work Sprint', category: 'focus' },
            { id: 'c2', time: '14:00', endTime: '15:30', label: 'Problem Practice', category: 'habit' },
            { id: 'c3', time: '17:00', endTime: '18:00', label: 'Evening Review', category: 'break' },
          ],
          accent: '#f97316',
        },
      },
      {
        id: 'tpl-checklist',
        type: 'taskNode',
        position: { x: 220, y: 340 },
        style: { width: 260, height: 185 },
        data: {
          title: 'Daily Must-Win Tasks',
          mode: 'local',
          tasks: [
            { id: 'd1', text: 'Complete morning 90m block', done: false },
            { id: 'd2', text: 'Log study metrics', done: false },
          ],
          accent: '#10b981',
        },
      },
    ]
    const edges: Edge[] = [
      {
        id: 'e-cal-clock',
        source: 'tpl-cal',
        target: 'tpl-clock',
        sourceHandle: 'right',
        targetHandle: 'left',
        type: 'plannerEdge',
        animated: true,
        data: { label: 'Timebox', pathType: 'smoothstep', color: '#f97316' },
      },
      {
        id: 'e-clock-tasks',
        source: 'tpl-clock',
        target: 'tpl-checklist',
        sourceHandle: 'bottom',
        targetHandle: 'top',
        type: 'plannerEdge',
        animated: true,
        data: { label: 'Action Items', pathType: 'smoothstep', color: '#10b981' },
      },
    ]
    return { nodes, edges }
  }

  // mindmap
  const nodes: Node[] = [
    {
      id: 'tpl-hub',
      type: 'mapNode',
      position: { x: 250, y: 150 },
      style: { width: 260, height: 190 },
      data: {
        mapMode: 'mindmap',
        centralTopic: 'Main Strategy Hub',
        branches: ['Research', 'Architecture', 'Launch'],
        accent: '#6366f1',
      },
    },
    {
      id: 'tpl-b1',
      type: 'emojiNode',
      position: { x: 40, y: 70 },
      style: { width: 130, height: 110 },
      data: { mode: 'emoji', emoji: '🧠', label: 'Research', accent: '#eab308' },
    },
    {
      id: 'tpl-b2',
      type: 'textNode',
      position: { x: 560, y: 80 },
      style: { width: 240, height: 160 },
      data: { title: 'Execution Notes', content: '**Milestone 1**\nMap dependencies & timelines.', accent: '#00f0ff' },
    },
  ]
  const edges: Edge[] = [
    {
      id: 'e-hub-b1',
      source: 'tpl-hub',
      target: 'tpl-b1',
      sourceHandle: 'left',
      targetHandle: 'right',
      type: 'plannerEdge',
      animated: true,
      data: { label: 'Explore', pathType: 'bezier', color: '#6366f1' },
    },
    {
      id: 'e-hub-b2',
      source: 'tpl-hub',
      target: 'tpl-b2',
      sourceHandle: 'right',
      targetHandle: 'left',
      type: 'plannerEdge',
      animated: true,
      data: { label: 'Document', pathType: 'bezier', color: '#00f0ff' },
    },
  ]
  return { nodes, edges }
}
