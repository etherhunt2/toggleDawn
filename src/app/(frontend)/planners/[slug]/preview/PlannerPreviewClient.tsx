'use client'

import React from 'react'
import { PlannerCanvas } from '@/components/Planner/PlannerCanvas'

interface Props {
  planner: {
    id: number
    title: string
    slug?: string | null
    description?: string | null
    status: string
    color?: string
    category?: string[]
    tags?: string[]
    canvasData: any
    richContent?: any
    missionId?: number
    projectId?: number
  }
  isGoogleConnected?: boolean
  hasCalendarScope?: boolean
}

export const PlannerPreviewClient: React.FC<Props> = ({
  planner,
  isGoogleConnected = false,
  hasCalendarScope = false,
}) => {
  return (
    <PlannerCanvas
      mode="preview"
      plannerId={planner.id}
      plannerSlug={planner.slug || undefined}
      metadata={{
        title: planner.title,
        description: planner.description || '',
        color: planner.color || '#00f0ff',
        category: planner.category || [],
        tags: planner.tags || [],
        missionId: planner.missionId,
        projectId: planner.projectId,
        isGoogleConnected,
        hasCalendarScope,
      }}
      initialNodes={planner.canvasData?.nodes || []}
      initialEdges={planner.canvasData?.edges || []}
      initialViewport={planner.canvasData?.viewport || { x: 0, y: 0, zoom: 0.85 }}
      initialRichContent={planner.richContent}
    />
  )
}
