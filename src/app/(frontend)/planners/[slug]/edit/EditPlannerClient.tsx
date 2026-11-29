'use client'

import React, { useCallback, useState } from 'react'
import { useRouter } from 'next/navigation'
import { PlannerCanvas, type PlannerSavePayload } from '@/components/Planner/PlannerCanvas'
import { CreatePlannerForm, type PlannerFormData } from '@/components/Planner/CreatePlannerForm'

interface Props {
  planner: {
    id: number
    title: string
    slug?: string | null
    description?: string | null
    status: string
    planTypes: string[]
    category: string[]
    tags: string[]
    color: string
    canvasData: any
    richContent?: any
    missionId?: number
    projectId?: number
  }
  missions: Array<{ id: number; title: string; slug?: string | null }>
  projects: Array<{ id: number; title: string; slug?: string | null }>
  isGoogleConnected: boolean
  hasCalendarScope: boolean
}

export const EditPlannerClient: React.FC<Props> = ({
  planner,
  missions,
  projects,
  isGoogleConnected,
  hasCalendarScope,
}) => {
  const router = useRouter()
  const [showMetadataModal, setShowMetadataModal] = useState(false)
  const [metadata, setMetadata] = useState<PlannerFormData>({
    title: planner.title,
    description: planner.description || '',
    missionId: planner.missionId || undefined,
    projectId: planner.projectId || undefined,
    category: planner.category || [],
    tags: planner.tags || [],
    color: planner.color || '#00f0ff',
    isGoogleConnected,
    hasCalendarScope,
  })

  const handleSave = useCallback(
    async (canvasData: PlannerSavePayload, status: 'draft' | 'published') => {
      const body = {
        title: metadata.title,
        description: metadata.description || null,
        mission: metadata.missionId || null,
        project: metadata.projectId || null,
        category: metadata.category,
        tags: metadata.tags,
        color: metadata.color || '#00f0ff',
        status,
        planTypes: canvasData.planTypes,
        richContent: canvasData.richContent,
        canvasData: {
          nodes: canvasData.nodes,
          edges: canvasData.edges,
          viewport: canvasData.viewport,
        },
      }

      const res = await fetch(`/api/planners/${planner.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body),
      })

      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        const detailedMsg = err?.errors?.[0]?.message || err?.message
        throw new Error(detailedMsg || 'Failed to save planner')
      }

      router.refresh()
    },
    [planner.id, metadata, router],
  )

  const handleMetadataContinue = async (updated: PlannerFormData) => {
    setMetadata(updated)
    setShowMetadataModal(false)
  }

  const initialNodes = planner.canvasData?.nodes || []
  const initialEdges = planner.canvasData?.edges || []
  const initialViewport = planner.canvasData?.viewport || { x: 0, y: 0, zoom: 0.85 }

  return (
    <>
      <PlannerCanvas
        mode="edit"
        plannerId={planner.id}
        plannerSlug={planner.slug || undefined}
        metadata={{
          ...metadata,
          isGoogleConnected,
          hasCalendarScope,
        }}
        initialNodes={initialNodes}
        initialEdges={initialEdges}
        initialViewport={initialViewport}
        initialRichContent={planner.richContent}
        onOpenEditModal={() => setShowMetadataModal(true)}
        onDraft={(data) => handleSave(data, 'draft')}
        onPublish={(data) => handleSave(data, 'published')}
        onSave={(data) => handleSave(data, (planner.status as 'draft' | 'published') || 'draft')}
      />

      <CreatePlannerForm
        isOpen={showMetadataModal}
        mode="edit"
        initialData={metadata}
        onClose={() => setShowMetadataModal(false)}
        onContinue={handleMetadataContinue}
        missions={missions}
        projects={projects}
        isGoogleConnected={isGoogleConnected}
        hasCalendarScope={hasCalendarScope}
        redirectPath={`/planners/${planner.slug || planner.id}/edit`}
      />
    </>
  )
}
