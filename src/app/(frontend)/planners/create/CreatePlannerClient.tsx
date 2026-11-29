'use client'

import React, { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { CreatePlannerForm, type PlannerFormData } from '@/components/Planner/CreatePlannerForm'
import { PlannerCanvas, type PlannerSavePayload } from '@/components/Planner/PlannerCanvas'

interface Props {
  missions: Array<{ id: number; title: string; slug?: string | null }>
  projects: Array<{ id: number; title: string; slug?: string | null }>
  preSelectedMissionId?: number
  preSelectedProjectId?: number
  isGoogleConnected: boolean
  hasCalendarScope: boolean
}

export const CreatePlannerClient: React.FC<Props> = ({
  missions,
  projects,
  preSelectedMissionId,
  preSelectedProjectId,
  isGoogleConnected,
  hasCalendarScope,
}) => {
  const router = useRouter()
  const [formData, setFormData] = useState<PlannerFormData | null>(null)
  const [hasEnteredCanvas, setHasEnteredCanvas] = useState(false)
  const [showMetadataModal, setShowMetadataModal] = useState(true)

  const handleFormContinue = (data: PlannerFormData) => {
    setFormData(data)
    setHasEnteredCanvas(true)
    setShowMetadataModal(false)
  }

  const handleSave = useCallback(
    async (canvasData: PlannerSavePayload, status: 'draft' | 'published') => {
      if (!formData) return

      const body = {
        title: formData.title,
        description: formData.description || undefined,
        mission: formData.missionId || undefined,
        project: formData.projectId || undefined,
        category: formData.category.length > 0 ? formData.category : undefined,
        tags: formData.tags.length > 0 ? formData.tags : undefined,
        color: formData.color || '#00f0ff',
        status,
        planTypes: canvasData.planTypes.length > 0 ? canvasData.planTypes : undefined,
        richContent: canvasData.richContent,
        canvasData: {
          nodes: canvasData.nodes,
          edges: canvasData.edges,
          viewport: canvasData.viewport,
        },
      }

      const res = await fetch('/api/planners', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body),
      })

      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        const detailedMsg = err?.errors?.[0]?.message || err?.message
        throw new Error(detailedMsg || 'Failed to create planner')
      }

      const created = await res.json()
      const slug = created?.doc?.slug || created?.doc?.id
      router.push(`/planners/${slug}/edit`)
      router.refresh()
    },
    [formData, router],
  )

  if (!hasEnteredCanvas || !formData) {
    return (
      <div className="hud-bg min-h-screen">
        <CreatePlannerForm
          isOpen={true}
          mode="create"
          onClose={() => router.back()}
          onContinue={handleFormContinue}
          preSelectedMissionId={preSelectedMissionId}
          preSelectedProjectId={preSelectedProjectId}
          missions={missions}
          projects={projects}
          isGoogleConnected={isGoogleConnected}
          hasCalendarScope={hasCalendarScope}
          redirectPath="/planners/create"
        />
      </div>
    )
  }

  return (
    <>
      <PlannerCanvas
        mode="create"
        metadata={{
          ...formData,
          isGoogleConnected,
          hasCalendarScope,
        }}
        onOpenEditModal={() => setShowMetadataModal(true)}
        onDraft={(data) => handleSave(data, 'draft')}
        onPublish={(data) => handleSave(data, 'published')}
        onSave={(data) => handleSave(data, 'draft')}
      />

      <CreatePlannerForm
        isOpen={showMetadataModal}
        mode="edit"
        initialData={formData}
        onClose={() => setShowMetadataModal(false)}
        onContinue={handleFormContinue}
        preSelectedMissionId={preSelectedMissionId}
        preSelectedProjectId={preSelectedProjectId}
        missions={missions}
        projects={projects}
        isGoogleConnected={isGoogleConnected}
        hasCalendarScope={hasCalendarScope}
        redirectPath="/planners/create"
      />
    </>
  )
}
