'use client'

import React, { useState } from 'react'
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  BackgroundVariant,
  ConnectionMode,
  Controls,
  type Node,
  type Edge,
} from '@xyflow/react'
import {
  X,
  Monitor,
  Tablet,
  Smartphone,
  ExternalLink,
  Layers,
  FileText,
} from 'lucide-react'
import { PLANNER_NODE_TYPES, PlannerNodeContext } from './PlannerNodeComponents'
import { PlannerEdgeComponent } from './PlannerEdgeComponent'
import { useTheme } from '@/providers/Theme'
import type { PlannerMetadataState, PlanTypeValue } from './plannerTypes'

interface PlannerPreviewModalProps {
  isOpen: boolean
  onClose: () => void
  plannerId?: number
  plannerSlug?: string | null
  metadata: PlannerMetadataState
  nodes: Node[]
  edges: Edge[]
  planTypes: PlanTypeValue[]
  richTextMarkdown: string
}

const edgeTypes = {
  plannerEdge: PlannerEdgeComponent,
}

export const PlannerPreviewModal: React.FC<PlannerPreviewModalProps> = ({
  isOpen,
  onClose,
  plannerId,
  plannerSlug,
  metadata,
  nodes,
  edges,
  planTypes,
  richTextMarkdown,
}) => {
  const { theme } = useTheme()
  const isLight = theme === 'light'
  const [viewportPreset, setViewportPreset] = useState<'desktop' | 'tablet' | 'mobile'>('desktop')
  const [openingRoute, setOpeningRoute] = useState(false)

  if (!isOpen) return null

  const frameWidth =
    viewportPreset === 'mobile' ? 'max-w-[375px]' : viewportPreset === 'tablet' ? 'max-w-[768px]' : 'max-w-full'

  const handleOpenPayloadPreviewRoute = async () => {
    if (!plannerSlug && !plannerId) return
    setOpeningRoute(true)
    try {
      const res = await fetch('/api/planners/preview-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          id: plannerId,
          slug: plannerSlug || String(plannerId),
        }),
      })
      const json = await res.json().catch(() => ({}))
      const targetUrl =
        json?.previewUrl || `/planners/${encodeURIComponent(plannerSlug || String(plannerId))}/preview`
      window.open(targetUrl, '_blank')
    } finally {
      setOpeningRoute(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[70] bg-slate-900/45 dark:bg-black/85 backdrop-blur-md flex flex-col">
      {/* Preview Top Bar */}
      <div className="flex items-center justify-between px-3 py-2 bg-white dark:bg-[#060e1a] border-b border-slate-200 dark:border-[#00f0ff]/20 shrink-0 shadow-sm dark:shadow-none">
        <div className="flex items-center gap-2 min-w-0">
          <span className="px-2 py-0.5 rounded bg-sky-100 dark:bg-[#00f0ff]/15 border border-sky-300 dark:border-[#00f0ff]/35 font-hud text-[9px] uppercase text-sky-700 dark:text-[#00f0ff]">
            Live Preview
          </span>
          <span className="font-hud text-xs text-slate-900 dark:text-slate-100 font-bold truncate">
            {metadata.title || 'Untitled Planner'}
          </span>
          <div className="hidden md:flex items-center gap-1 ml-2">
            {planTypes.map((pt) => (
              <span
                key={pt}
                className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-data text-[8px] uppercase text-slate-600 dark:text-slate-400"
              >
                {pt}
              </span>
            ))}
          </div>
        </div>

        {/* Breakpoints matching payload.config.ts livePreview */}
        <div className="flex items-center gap-1.5">
          <div className="hidden sm:flex items-center bg-slate-100 dark:bg-black/40 border border-slate-200 dark:border-white/10 rounded-lg p-0.5">
            {(
              [
                { id: 'desktop', icon: Monitor, label: 'Desktop' },
                { id: 'tablet', icon: Tablet, label: 'Tablet (768px)' },
                { id: 'mobile', icon: Smartphone, label: 'Mobile (375px)' },
              ] as const
            ).map((bp) => {
              const Icon = bp.icon
              return (
                <button
                  key={bp.id}
                  type="button"
                  onClick={() => setViewportPreset(bp.id)}
                  title={bp.label}
                  className={`p-1 rounded transition-colors ${
                    viewportPreset === bp.id
                      ? 'bg-sky-600/15 dark:bg-[#00f0ff]/20 text-sky-700 dark:text-[#00f0ff]'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </button>
              )
            })}
          </div>

          {(plannerSlug || plannerId) && (
            <button
              type="button"
              onClick={handleOpenPayloadPreviewRoute}
              disabled={openingRoute}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-100 dark:bg-[#00f0ff]/15 hover:bg-sky-200 dark:hover:bg-[#00f0ff]/25 border border-sky-300 dark:border-[#00f0ff]/40 font-hud text-[9px] uppercase text-sky-700 dark:text-[#00f0ff] transition-all"
            >
              <ExternalLink className="w-3 h-3" />
              <span className="hidden sm:inline">Payload Preview Tab</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-rose-100 dark:hover:bg-rose-500/20 text-slate-600 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-300 border border-slate-200 dark:border-white/10 transition-colors"
            title="Exit Preview"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Preview Frame */}
      <div className="flex-1 overflow-auto p-2 sm:p-4 flex justify-center bg-slate-200/90 dark:bg-[#030710]">
        <div
          className={`w-full ${frameWidth} h-full rounded-xl border border-slate-300 dark:border-[#00f0ff]/20 bg-white dark:bg-[#060e1a] flex flex-col overflow-hidden transition-all duration-200 shadow-lg dark:shadow-none`}
        >
          {/* Metadata Banner */}
          {(metadata.description || metadata.tags.length > 0 || metadata.category.length > 0) && (
            <div className="px-4 py-2.5 border-b border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-black/30 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                {metadata.description && (
                  <p className="font-body text-xs text-slate-700 dark:text-slate-300 truncate">{metadata.description}</p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {metadata.category.map((cat) => (
                  <span
                    key={cat}
                    className="px-1.5 py-0.5 rounded bg-purple-100 dark:bg-purple-500/15 border border-purple-300 dark:border-purple-500/30 font-data text-[8px] uppercase text-purple-800 dark:text-purple-300"
                  >
                    {cat}
                  </span>
                ))}
                {metadata.tags.map((tag) => (
                  <span
                    key={tag}
                    className="px-1.5 py-0.5 rounded bg-sky-100 dark:bg-[#00f0ff]/10 border border-sky-300 dark:border-[#00f0ff]/25 font-data text-[8px] text-sky-700 dark:text-[#00f0ff]"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Read-only Flow Canvas */}
          <div className="flex-1 relative min-h-[280px]">
            <PlannerNodeContext.Provider
              value={{
                isEditing: false,
                isGoogleConnected: metadata.isGoogleConnected,
                hasCalendarScope: Boolean(metadata.hasCalendarScope),
                onUpdateNodeData: () => {},
                onDeleteNode: () => {},
                onDuplicateNode: () => {},
                onFocusInspector: () => {},
                onAppendConnectedNode: () => {},
                onSpawnMindmapBranch: () => {},
                onDetachFromParent: () => {},
              }}
            >
              <ReactFlowProvider>
                <ReactFlow
                  nodes={nodes}
                  edges={edges}
                  nodeTypes={PLANNER_NODE_TYPES}
                  edgeTypes={edgeTypes}
                  connectionMode={ConnectionMode.Loose}
                  fitView
                  nodesDraggable={false}
                  nodesConnectable={false}
                  elementsSelectable={false}
                  style={{ background: isLight ? '#f8fafc' : '#060e1a' }}
                >
                  <Background
                    variant={BackgroundVariant.Dots}
                    gap={20}
                    size={1}
                    color={isLight ? '#cbd5e1' : '#ffffff12'}
                  />
                  <Controls showInteractive={false} />
                </ReactFlow>
              </ReactFlowProvider>
            </PlannerNodeContext.Provider>

            {nodes.length === 0 && !richTextMarkdown.trim() && (
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <Layers className="w-8 h-8 text-slate-400 dark:text-slate-600 mb-2" />
                <p className="font-data text-xs text-slate-500">Canvas has no nodes yet</p>
              </div>
            )}
          </div>

          {/* Standalone Rich Content Preview if present */}
          {richTextMarkdown.trim() && (
            <div className="max-h-44 overflow-y-auto border-t border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#081222] px-4 py-3 shrink-0">
              <div className="flex items-center gap-1.5 mb-1.5">
                <FileText className="w-3.5 h-3.5 text-sky-600 dark:text-[#00f0ff]" />
                <span className="font-hud text-[9px] uppercase tracking-wider text-sky-700 dark:text-[#00f0ff]">
                  Rich Document Notes
                </span>
              </div>
              <div className="font-body text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                {richTextMarkdown}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
