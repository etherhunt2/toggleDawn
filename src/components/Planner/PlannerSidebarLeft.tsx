'use client'

import React, { useState } from 'react'
import {
  ChevronRight,
  ChevronLeft,
  Play,
  Box,
  Diamond,
  Flag,
  GitBranch,
  StickyNote,
  Type,
  CheckSquare,
  Calendar,
  Clock,
  Image as ImageIcon,
  Star,
  MapPin,
  Hand,
  MousePointer,
  Workflow,
  Sparkles,
  Search,
} from 'lucide-react'
import {
  PLANNER_TOOL_PALETTE,
  type StarterTemplateId,
  type ToolPaletteItem,
} from './plannerTypes'

interface PlannerSidebarLeftProps {
  isEditing: boolean
  interactionMode: 'pan' | 'select'
  onToggleInteractionMode: (mode: 'pan' | 'select') => void
  onAddToolNode: (item: ToolPaletteItem) => void
  onAutoLayout: () => void
  onApplyTemplate: (templateId: StarterTemplateId) => void
}

function getToolIcon(item: ToolPaletteItem) {
  switch (item.kind) {
    case 'flowNode':
      if (item.defaultData.variant === 'start') return Play
      if (item.defaultData.variant === 'decision') return Diamond
      if (item.defaultData.variant === 'milestone') return Flag
      return Box
    case 'subFlowNode':
      return GitBranch
    case 'stickyNode':
      return StickyNote
    case 'textNode':
      return Type
    case 'taskNode':
      return CheckSquare
    case 'calendarNode':
      return Calendar
    case 'clockNode':
      return Clock
    case 'mediaNode':
      return ImageIcon
    case 'emojiNode':
      return Star
    case 'mapNode':
      return MapPin
    default:
      return Box
  }
}

export const PlannerSidebarLeft: React.FC<PlannerSidebarLeftProps> = ({
  isEditing,
  interactionMode,
  onToggleInteractionMode,
  onAddToolNode,
  onAutoLayout,
  onApplyTemplate,
}) => {
  const [expanded, setExpanded] = useState(false)
  const [search, setSearch] = useState('')
  const [showTemplates, setShowTemplates] = useState(false)

  if (!isEditing) return null

  const filteredTools = search.trim()
    ? PLANNER_TOOL_PALETTE.filter(
        (t) =>
          t.label.toLowerCase().includes(search.toLowerCase()) ||
          t.description.toLowerCase().includes(search.toLowerCase()),
      )
    : PLANNER_TOOL_PALETTE

  const handleDragStart = (e: React.DragEvent, item: ToolPaletteItem) => {
    e.dataTransfer.setData('application/toggledawn-planner-tool', JSON.stringify(item))
    e.dataTransfer.effectAllowed = 'move'
  }

  const groups: Array<{ id: ToolPaletteItem['group']; label: string }> = [
    { id: 'flowchart', label: 'Flowchart' },
    { id: 'modules', label: 'Planners' },
    { id: 'spatial', label: 'Media & Map' },
  ]

  return (
    <aside
      className={`h-full bg-white/95 dark:bg-[#060e1a]/95 border-r border-slate-200 dark:border-white/10 flex flex-col shrink-0 transition-all duration-200 z-20 ${
        expanded ? 'w-52 sm:w-60' : 'w-10'
      }`}
    >
      {/* Top Expand Toggle + Interaction Mode */}
      <div className="flex flex-col gap-1 p-1.5 border-b border-slate-200 dark:border-white/10">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          title={expanded ? 'Collapse Tool Drawer' : 'Expand All Tools'}
          className="w-full h-7 rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-sky-100 dark:hover:bg-[#00f0ff]/15 border border-slate-200 dark:border-white/10 hover:border-sky-400 dark:hover:border-[#00f0ff]/40 flex items-center justify-center gap-1.5 text-slate-700 dark:text-slate-300 hover:text-sky-700 dark:hover:text-[#00f0ff] transition-all"
        >
          {expanded ? (
            <>
              <ChevronLeft className="w-3.5 h-3.5" />
              <span className="font-hud text-[9px] uppercase tracking-wider">Tools</span>
            </>
          ) : (
            <ChevronRight className="w-3.5 h-3.5" />
          )}
        </button>

        <div className={`flex ${expanded ? 'flex-row gap-1' : 'flex-col gap-1'}`}>
          <button
            type="button"
            onClick={() => onToggleInteractionMode('pan')}
            title="Hand / Pan Mode"
            className={`flex-1 h-7 rounded-lg flex items-center justify-center gap-1 border text-[9px] font-hud uppercase transition-all ${
              interactionMode === 'pan'
                ? 'bg-sky-100 dark:bg-[#00f0ff]/20 border-sky-400 dark:border-[#00f0ff]/50 text-sky-700 dark:text-[#00f0ff]'
                : 'bg-slate-100 dark:bg-black/40 border-slate-200 dark:border-white/5 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Hand className="w-3.5 h-3.5" />
            {expanded && <span>Pan</span>}
          </button>
          <button
            type="button"
            onClick={() => onToggleInteractionMode('select')}
            title="Box Select Mode"
            className={`flex-1 h-7 rounded-lg flex items-center justify-center gap-1 border text-[9px] font-hud uppercase transition-all ${
              interactionMode === 'select'
                ? 'bg-sky-100 dark:bg-[#00f0ff]/20 border-sky-400 dark:border-[#00f0ff]/50 text-sky-700 dark:text-[#00f0ff]'
                : 'bg-slate-100 dark:bg-black/40 border-slate-200 dark:border-white/5 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <MousePointer className="w-3.5 h-3.5" />
            {expanded && <span>Select</span>}
          </button>
        </div>
      </div>

      {/* Search when expanded */}
      {expanded && (
        <div className="p-1.5 border-b border-slate-200 dark:border-white/5">
          <div className="relative">
            <Search className="w-3 h-3 text-slate-400 dark:text-slate-500 absolute left-2 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter tools..."
              className="w-full pl-6 pr-2 py-1 rounded-lg bg-slate-50 dark:bg-black/40 border border-slate-300 dark:border-white/10 text-[10px] font-body text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-600 outline-none focus:border-sky-500 dark:focus:border-[#00f0ff]/40"
            />
          </div>
          <p className="font-data text-[8px] text-slate-500 mt-1 px-0.5">
            Click or drag onto canvas
          </p>
        </div>
      )}

      {/* Scrollable Tool List */}
      <div className="flex-1 overflow-y-auto hud-scroll p-1.5 space-y-2.5">
        {groups.map((grp) => {
          const items = filteredTools.filter((t) => t.group === grp.id)
          if (items.length === 0) return null
          return (
            <div key={grp.id} className="space-y-1">
              {expanded ? (
                <div className="px-1 font-hud text-[8px] uppercase tracking-[1.5px] text-slate-500">
                  {grp.label}
                </div>
              ) : (
                <div className="h-px bg-slate-200 dark:bg-white/10 mx-1" />
              )}

              {items.map((item, idx) => {
                const Icon = getToolIcon(item)
                return (
                  <button
                    key={`${item.kind}-${item.shortLabel}-${idx}`}
                    type="button"
                    draggable
                    onDragStart={(e) => handleDragStart(e, item)}
                    onClick={() => onAddToolNode(item)}
                    title={`${item.label} — ${item.description}`}
                    className={`w-full rounded-lg border border-slate-200 dark:border-white/5 hover:border-sky-400 dark:hover:border-[#00f0ff]/35 bg-slate-50 dark:bg-black/35 hover:bg-sky-50 dark:hover:bg-[#00f0ff]/10 transition-all flex items-center ${
                      expanded ? 'px-2 py-1.5 gap-2 text-left' : 'h-7 justify-center'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: item.accent }} />
                    {expanded && (
                      <div className="min-w-0 flex-1">
                        <div className="font-hud text-[9px] text-slate-800 dark:text-slate-200 truncate">
                          {item.label}
                        </div>
                        <div className="font-data text-[8px] text-slate-500 truncate">
                          {item.description}
                        </div>
                      </div>
                    )}
                  </button>
                )
              })}
            </div>
          )
        })}
      </div>

      {/* Bottom Utilities: Auto-Layout & Templates */}
      <div className="p-1.5 border-t border-slate-200 dark:border-white/10 space-y-1 relative">
        <button
          type="button"
          onClick={onAutoLayout}
          title="Auto-Arrange Flowchart Layout"
          className={`w-full h-7 rounded-lg bg-slate-100 dark:bg-black/40 hover:bg-sky-100 dark:hover:bg-[#00f0ff]/15 border border-slate-200 dark:border-white/10 hover:border-sky-400 dark:hover:border-[#00f0ff]/40 flex items-center text-slate-700 dark:text-slate-300 hover:text-sky-700 dark:hover:text-[#00f0ff] transition-all ${
            expanded ? 'px-2 gap-2' : 'justify-center'
          }`}
        >
          <Workflow className="w-3.5 h-3.5 shrink-0" />
          {expanded && <span className="font-hud text-[9px] uppercase">Auto-Layout</span>}
        </button>

        <button
          type="button"
          onClick={() => setShowTemplates((v) => !v)}
          title="Load Starter Template"
          className={`w-full h-7 rounded-lg bg-purple-100 dark:bg-purple-500/10 hover:bg-purple-200 dark:hover:bg-purple-500/20 border border-purple-300 dark:border-purple-500/30 flex items-center text-purple-800 dark:text-purple-300 transition-all ${
            expanded ? 'px-2 gap-2' : 'justify-center'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          {expanded && <span className="font-hud text-[9px] uppercase">Templates</span>}
        </button>

        {showTemplates && (
          <div className="absolute left-full bottom-1 ml-1.5 w-48 p-2 rounded-xl bg-white dark:bg-[#061124]/98 border border-slate-300 dark:border-[#00f0ff]/30 shadow-2xl z-40 space-y-1">
            <div className="font-hud text-[8px] uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1 pb-1 border-b border-slate-200 dark:border-white/10">
              Insert Starter Board
            </div>
            {(
              [
                { id: 'sprint-flow', label: 'Sprint Flowchart + SubFlow' },
                { id: 'daily-clock', label: 'Day Clock + Calendar + Tasks' },
                { id: 'mindmap', label: 'Mind-Map Concept Hub' },
              ] as const
            ).map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => {
                  onApplyTemplate(tpl.id)
                  setShowTemplates(false)
                }}
                className="w-full text-left px-2 py-1.5 rounded-lg text-[10px] font-body text-slate-800 dark:text-slate-200 hover:bg-sky-100 dark:hover:bg-[#00f0ff]/15 hover:text-sky-700 dark:hover:text-[#00f0ff] transition-colors"
              >
                {tpl.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </aside>
  )
}
