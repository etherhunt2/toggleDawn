'use client'

import React, { useState } from 'react'
import type { Node, Edge } from '@xyflow/react'
import {
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  Trash2,
  Copy,
  Plus,
  RefreshCw,
  Upload,
  FolderOpen,
  Calendar,
  Clock,
  CheckSquare,
  Type,
  Image as ImageIcon,
  MapPin,
  Network,
  Sparkles,
  FileText,
  Bold,
  Italic,
  Code,
  List,
  Check,
  Quote,
  Heading1,
  Search,
} from 'lucide-react'
import {
  TACTICAL_ICONS,
  TACTICAL_ICON_NAMES,
} from './PlannerNodeComponents'
import type {
  CanvasBackgroundStyle,
  ClockSlotItem,
  EdgeCurveStyle,
  PlannerNodeKind,
  PlannerTaskItem,
  PlanTypeValue,
} from './plannerTypes'
import { getB2SignedUrl, isB2Media, uploadFileViaB2, type MediaSourceLike } from '@/utilities/b2Media'

interface PlannerInspectorRightProps {
  isOpen: boolean
  onToggleOpen: () => void
  isEditing: boolean
  selectedNode: Node | null
  selectedEdge: Edge | null
  allNodes: Node[]
  isGoogleConnected: boolean
  hasCalendarScope: boolean
  bgStyle: CanvasBackgroundStyle
  onChangeBgStyle: (style: CanvasBackgroundStyle) => void
  snapToGrid: boolean
  onToggleSnapToGrid: () => void
  defaultEdgeCurve: EdgeCurveStyle
  onChangeDefaultEdgeCurve: (curve: EdgeCurveStyle) => void
  planTypes: PlanTypeValue[]
  richTextMarkdown: string
  onChangeRichTextMarkdown: (val: string) => void
  onUpdateNodeData: (nodeId: string, patch: Record<string, any>) => void
  onDeleteNode: (nodeId: string) => void
  onDuplicateNode: (nodeId: string) => void
  onAttachToSubFlow: (nodeId: string, subFlowId: string | null) => void
  onAppendConnectedNode: (sourceNodeId: string, kind: PlannerNodeKind, extraData?: Record<string, any>) => void
  onSpawnMindmapBranch: (sourceNodeId: string) => void
  onUpdateEdge: (edgeId: string, patch: { data?: Record<string, any>; animated?: boolean; hasArrow?: boolean }) => void
  onDeleteEdge: (edgeId: string) => void
  onOpenMetadataModal: () => void
}

const ACCENT_SWATCHES = [
  '#00f0ff',
  '#00ff9d',
  '#f59e0b',
  '#a855f7',
  '#f43f5e',
  '#ec4899',
  '#6366f1',
  '#eab308',
]

const EMOJI_PRESETS = [
  '🎯', '🚀', '⚡', '🔥', '🧠', '💡', '📊', '📋',
  '🗺', '📅', '🕐', '✅', '🏆', '📚', '💻', '🛠',
  '🎨', '🔬', '💪', '🛡', '📌', '🚩', '🔍', '🌟',
  '💼', '📈', '📝', '🔗', '⚙️', '🎵', '🎬', '🌍',
]

export const PlannerInspectorRight: React.FC<PlannerInspectorRightProps> = ({
  isOpen,
  onToggleOpen,
  isEditing,
  selectedNode,
  selectedEdge,
  allNodes,
  isGoogleConnected,
  hasCalendarScope,
  bgStyle,
  onChangeBgStyle,
  snapToGrid,
  onToggleSnapToGrid,
  defaultEdgeCurve,
  onChangeDefaultEdgeCurve,
  planTypes,
  richTextMarkdown,
  onChangeRichTextMarkdown,
  onUpdateNodeData,
  onDeleteNode,
  onDuplicateNode,
  onAttachToSubFlow,
  onAppendConnectedNode,
  onSpawnMindmapBranch,
  onUpdateEdge,
  onDeleteEdge,
  onOpenMetadataModal,
}) => {
  // Google Tasks loader state
  const [gLists, setGLists] = useState<Array<{ id: string; title: string }>>([])
  const [gTasks, setGTasks] = useState<Array<{ id: string; title: string; status: string; due?: string }>>([])
  const [loadingGTasks, setLoadingGTasks] = useState(false)
  const [gTasksMsg, setGTasksMsg] = useState<string | null>(null)
  const [newGoogleTaskTitle, setNewGoogleTaskTitle] = useState('')

  // Google Calendar loader state
  const [calEvents, setCalEvents] = useState<Array<{ id: string; summary: string; start: any; source?: string }>>([])
  const [loadingCal, setLoadingCal] = useState(false)
  const [calMsg, setCalMsg] = useState<string | null>(null)
  const [calHasScopeLive, setCalHasScopeLive] = useState(hasCalendarScope)

  // Media upload / library state
  const [uploadingMedia, setUploadingMedia] = useState(false)
  const [mediaLibrary, setMediaLibrary] = useState<Array<{ id: number; url: string; previewUrl: string; filename?: string; mimeType?: string }>>([])
  const [loadingLibrary, setLoadingLibrary] = useState(false)

  // Clock slot input state
  const [slotTime, setSlotTime] = useState('10:00')
  const [slotEnd, setSlotEnd] = useState('11:00')
  const [slotLabel, setSlotLabel] = useState('')
  const [slotCategory, setSlotCategory] = useState<ClockSlotItem['category']>('focus')

  // Map place search state
  const [placeQuery, setPlaceQuery] = useState('')
  const [searchingPlace, setSearchingPlace] = useState(false)
  const [newBranchText, setNewBranchText] = useState('')

  const subFlowContainers = allNodes.filter(
    (n) => n.type === 'subFlowNode' && n.id !== selectedNode?.id,
  )

  if (!isEditing) return null

  const loadGoogleTaskLists = async () => {
    setLoadingGTasks(true)
    setGTasksMsg(null)
    try {
      const res = await fetch('/api/google-tasks/lists', { credentials: 'include' })
      const json = await res.json()
      if (!json.connected) {
        setGTasksMsg(json.error || 'Connect your Google account to load Google Task Lists.')
        setGLists([])
      } else {
        setGLists(json.lists || [])
        if ((json.lists || []).length === 0) setGTasksMsg('No Google Task lists found.')
      }
    } catch {
      setGTasksMsg('Failed to fetch Google Task Lists.')
    } finally {
      setLoadingGTasks(false)
    }
  }

  const loadGoogleTasksForList = async (listId: string, nodeId: string, listTitle?: string) => {
    if (!listId) return
    setLoadingGTasks(true)
    setGTasksMsg(null)
    try {
      const res = await fetch(`/api/google-tasks/tasks?listId=${encodeURIComponent(listId)}&showCompleted=true`, {
        credentials: 'include',
      })
      const json = await res.json()
      const items = Array.isArray(json.tasks) ? json.tasks : []
      setGTasks(items)

      const mapped: PlannerTaskItem[] = items.map((t: any) => ({
        id: `gt-${t.id}`,
        text: t.title || 'Untitled Task',
        done: t.status === 'completed',
        due: t.due,
        googleTaskId: t.id,
        googleListId: listId,
      }))

      onUpdateNodeData(nodeId, {
        mode: 'google',
        googleListId: listId,
        googleListTitle: listTitle || 'Google Tasks',
        title: listTitle || 'Google Tasks',
        tasks: mapped,
      })
    } catch {
      setGTasksMsg('Failed to load tasks from Google.')
    } finally {
      setLoadingGTasks(false)
    }
  }

  const createTaskInGoogleList = async (node: Node) => {
    const title = newGoogleTaskTitle.trim()
    const listId = (node.data?.googleListId as string) || '@default'
    if (!title) return
    setLoadingGTasks(true)
    try {
      const res = await fetch('/api/google-tasks/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ listId, title }),
      })
      const json = await res.json()
      if (res.ok && json.task) {
        const currentTasks: PlannerTaskItem[] = Array.isArray(node.data?.tasks) ? node.data.tasks : []
        onUpdateNodeData(node.id, {
          mode: 'google',
          googleListId: listId,
          tasks: [
            ...currentTasks,
            {
              id: `gt-${json.task.id}`,
              text: json.task.title,
              done: false,
              googleTaskId: json.task.id,
              googleListId: listId,
            },
          ],
        })
        setNewGoogleTaskTitle('')
      } else {
        setGTasksMsg(json.error || 'Could not create task in Google.')
      }
    } finally {
      setLoadingGTasks(false)
    }
  }

  const loadCalendarEvents = async (dateStr?: string) => {
    setLoadingCal(true)
    setCalMsg(null)
    try {
      const q = dateStr ? `?date=${encodeURIComponent(dateStr)}` : ''
      const res = await fetch(`/api/google-calendar/events${q}`, { credentials: 'include' })
      const json = await res.json()
      setCalHasScopeLive(Boolean(json.connected))
      const merged = [
        ...(Array.isArray(json.events) ? json.events : []),
        ...(Array.isArray(json.localEvents) ? json.localEvents : []),
      ]
      setCalEvents(merged)
      if (!json.connected && json.message) {
        setCalMsg(json.message)
      }
    } catch {
      setCalMsg('Failed to load calendar events.')
    } finally {
      setLoadingCal(false)
    }
  }

  const handleMediaFileUpload = async (file: File, node: Node) => {
    setUploadingMedia(true)
    try {
      const mime = file.type || ''
      const uploaded = await uploadFileViaB2(file, {
        alt: file.name,
        folder: mime.startsWith('image/') ? 'uploads' : 'extra',
        allowServerFallback: true,
        allowLocalFallback: true,
      })
      const storedUrl = uploaded.src || uploaded.signedUrl || ''
      const mediaType = mime.startsWith('video/')
        ? 'video'
        : mime.startsWith('audio/')
          ? 'audio'
          : 'image'
      if (storedUrl) {
        onUpdateNodeData(node.id, {
          url: storedUrl,
          b2Key: uploaded.b2Key || undefined,
          mediaId: uploaded.mediaId || undefined,
          mediaType,
          caption: (uploaded.doc?.alt as string) || file.name,
        })
      }
    } catch {
      alert('Failed to upload media. Make sure you are signed in.')
    } finally {
      setUploadingMedia(false)
    }
  }

  const loadPayloadMediaLibrary = async () => {
    setLoadingLibrary(true)
    try {
      const res = await fetch('/api/media?limit=12&sort=-createdAt', { credentials: 'include' })
      const json = await res.json()
      const items = await Promise.all(
        (json.docs || [])
          .filter((d: MediaSourceLike) => d.src || d.url || d.b2Key)
          .map(async (d: MediaSourceLike) => {
            const canonicalUrl = d.src || d.url || ''
            let previewUrl = d.url || d.src || ''
            if (isB2Media(d)) {
              const target = d.b2Key || d.src || ''
              if (target) {
                try {
                  previewUrl = await getB2SignedUrl(target, {
                    folder: d.mimeType?.startsWith('image/') ? 'uploads' : 'extra',
                    mediaId: d.id ?? undefined,
                  })
                } catch {
                  previewUrl = d.url || ''
                }
              }
            }
            return {
              id: Number(d.id),
              url: canonicalUrl,
              previewUrl,
              filename: d.filename || undefined,
              mimeType: d.mimeType || undefined,
            }
          }),
      )
      setMediaLibrary(items)
    } finally {
      setLoadingLibrary(false)
    }
  }

  const handleSearchPlace = async (node: Node) => {
    const q = placeQuery.trim()
    if (!q) return
    setSearchingPlace(true)
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`,
      )
      const results = await res.json()
      if (Array.isArray(results) && results[0]) {
        onUpdateNodeData(node.id, {
          mapMode: 'location',
          location: results[0].display_name?.split(',').slice(0, 2).join(',') || q,
          lat: parseFloat(results[0].lat),
          lng: parseFloat(results[0].lon),
        })
      }
    } catch {
      // Fallback: update label only
      onUpdateNodeData(node.id, { location: q })
    } finally {
      setSearchingPlace(false)
    }
  }

  // Collapsed right-wall pill
  if (!isOpen) {
    return (
      <div className="h-full bg-white/95 dark:bg-[#060e1a]/95 border-l border-slate-200 dark:border-white/10 flex flex-col items-center py-2 px-1 shrink-0 z-20">
        <button
          type="button"
          onClick={onToggleOpen}
          title="Open Inspector Panel"
          className="w-7 h-7 rounded-lg bg-sky-100 dark:bg-[#00f0ff]/10 hover:bg-sky-200 dark:hover:bg-[#00f0ff]/20 border border-sky-300 dark:border-[#00f0ff]/35 flex items-center justify-center text-sky-700 dark:text-[#00f0ff] transition-all"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
        <div className="mt-3 [writing-mode:vertical-rl] rotate-180 font-hud text-[8px] uppercase tracking-[2px] text-slate-500 select-none">
          Inspector
        </div>
      </div>
    )
  }

  return (
    <aside className="w-64 sm:w-80 h-full bg-white/95 dark:bg-[#060e1a]/98 border-l border-slate-200 dark:border-white/10 flex flex-col shrink-0 z-20">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200 dark:border-white/10 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <SlidersHorizontal className="w-3.5 h-3.5 text-sky-600 dark:text-[#00f0ff] shrink-0" />
          <span className="font-hud text-[10px] uppercase tracking-wider text-slate-900 dark:text-slate-100 font-bold truncate">
            {selectedNode
              ? `${selectedNode.type?.replace('Node', '')} Properties`
              : selectedEdge
                ? 'Connection Properties'
                : 'Board & Document'}
          </span>
        </div>
        <button
          type="button"
          onClick={onToggleOpen}
          title="Collapse Inspector"
          className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Scrollable Inspector Body */}
      <div className="flex-1 overflow-y-auto hud-scroll p-3 space-y-4">
        {/* ═══ CASE 1: NO SELECTION (BOARD & RICH DOCUMENT) ═══ */}
        {!selectedNode && !selectedEdge && (
          <>
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-black/35 border border-slate-200 dark:border-white/10 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-hud text-[9px] uppercase tracking-wider text-sky-700 dark:text-[#00f0ff]">
                  Canvas Settings
                </span>
                <button
                  type="button"
                  onClick={onOpenMetadataModal}
                  className="font-data text-[9px] px-2 py-0.5 rounded bg-sky-100 dark:bg-[#00f0ff]/10 border border-sky-300 dark:border-[#00f0ff]/30 text-sky-700 dark:text-[#00f0ff] hover:bg-sky-200 dark:hover:bg-[#00f0ff]/20"
                >
                  Edit Info
                </button>
              </div>

              <div>
                <label className="font-data text-[9px] text-slate-600 dark:text-slate-400 block mb-1">Background Grid</label>
                <div className="grid grid-cols-4 gap-1">
                  {(['dots', 'lines', 'cross', 'none'] as CanvasBackgroundStyle[]).map((style) => (
                    <button
                      key={style}
                      type="button"
                      onClick={() => onChangeBgStyle(style)}
                      className={`py-1 rounded text-[9px] font-data uppercase border transition-all ${
                        bgStyle === style
                          ? 'bg-sky-100 dark:bg-[#00f0ff]/20 border-sky-400 dark:border-[#00f0ff]/50 text-sky-700 dark:text-[#00f0ff]'
                          : 'bg-white dark:bg-black/40 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {style}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="font-data text-[9px] text-slate-600 dark:text-slate-400 block mb-1">Default Wire Style</label>
                <div className="grid grid-cols-2 gap-1">
                  {(['smoothstep', 'bezier', 'step', 'straight'] as EdgeCurveStyle[]).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => onChangeDefaultEdgeCurve(c)}
                      className={`py-1 rounded text-[9px] font-data uppercase border transition-all ${
                        defaultEdgeCurve === c
                          ? 'bg-sky-100 dark:bg-[#00f0ff]/20 border-sky-400 dark:border-[#00f0ff]/50 text-sky-700 dark:text-[#00f0ff]'
                          : 'bg-white dark:bg-black/40 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center justify-between pt-1 cursor-pointer">
                <span className="font-data text-[9px] text-slate-700 dark:text-slate-300">Snap Nodes to Grid (16px)</span>
                <input
                  type="checkbox"
                  checked={snapToGrid}
                  onChange={onToggleSnapToGrid}
                  className="accent-sky-600 dark:accent-[#00f0ff]"
                />
              </label>
            </div>

            {/* Auto-Detected PlanTypes */}
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-black/35 border border-slate-200 dark:border-white/10 space-y-1.5">
              <div className="font-hud text-[9px] uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Auto-Detected Plan Types
              </div>
              {planTypes.length === 0 ? (
                <p className="font-data text-[9px] text-slate-500">
                  Add nodes from the left panel to auto-tag planner types.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1">
                  {planTypes.map((pt) => (
                    <span
                      key={pt}
                      className="px-2 py-0.5 rounded bg-sky-100 dark:bg-[#00f0ff]/10 border border-sky-300 dark:border-[#00f0ff]/30 font-data text-[9px] uppercase text-sky-700 dark:text-[#00f0ff]"
                    >
                      {pt}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Standalone Rich Document (synced to Payload richContent Lexical field) */}
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-black/35 border border-slate-200 dark:border-white/10 space-y-2">
              <div className="flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-sky-600 dark:text-[#00f0ff]" />
                <span className="font-hud text-[9px] uppercase tracking-wider text-sky-700 dark:text-[#00f0ff]">
                  Rich Document (Lexical Sync)
                </span>
              </div>
              <p className="font-data text-[8px] text-slate-500">
                Standalone notes stored alongside the canvas in Payload&apos;s Rich Text field.
              </p>
              <textarea
                value={richTextMarkdown}
                onChange={(e) => onChangeRichTextMarkdown(e.target.value)}
                rows={7}
                placeholder="Write strategic overview, specs, or standup notes..."
                className="w-full p-2 rounded-lg bg-white dark:bg-black/50 border border-slate-300 dark:border-white/10 focus:border-sky-500 dark:focus:border-[#00f0ff]/50 font-body text-xs text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-600 outline-none resize-y"
              />
            </div>
          </>
        )}

        {/* ═══ CASE 2: SELECTED EDGE ═══ */}
        {selectedEdge && !selectedNode && (
          <div className="space-y-3">
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-black/35 border border-slate-200 dark:border-white/10 space-y-2.5">
              <div>
                <label className="font-data text-[9px] text-slate-600 dark:text-slate-400 uppercase block mb-1">
                  Connection Label
                </label>
                <input
                  type="text"
                  value={(selectedEdge.data?.label as string) || ''}
                  onChange={(e) =>
                    onUpdateEdge(selectedEdge.id, {
                      data: { ...selectedEdge.data, label: e.target.value },
                    })
                  }
                  placeholder="e.g. Yes, No, Phase 2..."
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-black/50 border border-slate-300 dark:border-white/15 focus:border-sky-500 dark:focus:border-[#00f0ff]/50 text-xs font-body text-slate-900 dark:text-slate-100 outline-none placeholder:text-slate-400 dark:placeholder:text-slate-600"
                />
              </div>

              <div>
                <label className="font-data text-[9px] text-slate-600 dark:text-slate-400 uppercase block mb-1">
                  Wire Path Shape
                </label>
                <div className="grid grid-cols-2 gap-1">
                  {(['smoothstep', 'bezier', 'step', 'straight'] as EdgeCurveStyle[]).map((pt) => (
                    <button
                      key={pt}
                      type="button"
                      onClick={() =>
                        onUpdateEdge(selectedEdge.id, {
                          data: { ...selectedEdge.data, pathType: pt },
                        })
                      }
                      className={`py-1 rounded text-[9px] font-data uppercase border ${
                        ((selectedEdge.data?.pathType as string) || 'smoothstep') === pt
                          ? 'bg-sky-100 dark:bg-[#00f0ff]/20 border-sky-400 dark:border-[#00f0ff]/50 text-sky-700 dark:text-[#00f0ff]'
                          : 'bg-white dark:bg-black/40 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {pt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 pt-1">
                <label className="flex items-center justify-between text-[10px] font-data text-slate-700 dark:text-slate-300 cursor-pointer">
                  <span>Animated Flow</span>
                  <input
                    type="checkbox"
                    checked={Boolean(selectedEdge.animated)}
                    onChange={(e) => onUpdateEdge(selectedEdge.id, { animated: e.target.checked })}
                    className="accent-sky-600 dark:accent-[#00f0ff]"
                  />
                </label>
                <label className="flex items-center justify-between text-[10px] font-data text-slate-700 dark:text-slate-300 cursor-pointer">
                  <span>Dashed Wire</span>
                  <input
                    type="checkbox"
                    checked={Boolean(selectedEdge.data?.dashed)}
                    onChange={(e) =>
                      onUpdateEdge(selectedEdge.id, {
                        data: { ...selectedEdge.data, dashed: e.target.checked },
                      })
                    }
                    className="accent-sky-600 dark:accent-[#00f0ff]"
                  />
                </label>
              </div>

              <div>
                <label className="font-data text-[9px] text-slate-600 dark:text-slate-400 uppercase block mb-1">Wire Color</label>
                <div className="flex flex-wrap gap-1.5">
                  {ACCENT_SWATCHES.map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() =>
                        onUpdateEdge(selectedEdge.id, {
                          data: { ...selectedEdge.data, color: col },
                        })
                      }
                      className="w-5 h-5 rounded-full border border-slate-300 dark:border-white/25"
                      style={{ backgroundColor: col }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onDeleteEdge(selectedEdge.id)}
              className="w-full py-2 rounded-xl bg-rose-100 dark:bg-rose-500/15 hover:bg-rose-200 dark:hover:bg-rose-500/25 border border-rose-300 dark:border-rose-500/40 text-rose-700 dark:text-rose-300 font-hud text-[10px] uppercase flex items-center justify-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete Connection
            </button>
          </div>
        )}

        {/* ═══ CASE 3: SELECTED NODE ═══ */}
        {selectedNode && (
          <div className="space-y-3">
            {/* Quick Append End-of-Flow Module */}
            <div className="p-2.5 rounded-xl bg-sky-50 dark:bg-[#00f0ff]/5 border border-sky-200 dark:border-[#00f0ff]/20 space-y-1.5">
              <div className="font-hud text-[9px] uppercase tracking-wider text-sky-700 dark:text-[#00f0ff]">
                Attach Module Below Node
              </div>
              <div className="grid grid-cols-4 gap-1">
                {(
                  [
                    { kind: 'textNode', icon: Type, label: 'Text' },
                    { kind: 'taskNode', icon: CheckSquare, label: 'Tasks' },
                    { kind: 'calendarNode', icon: Calendar, label: 'Cal' },
                    { kind: 'clockNode', icon: Clock, label: 'Clock' },
                    { kind: 'mediaNode', icon: ImageIcon, label: 'Media' },
                    { kind: 'mapNode', icon: MapPin, label: 'Map' },
                    { kind: 'emojiNode', icon: Sparkles, label: 'Badge' },
                    { kind: 'flowNode', icon: Plus, label: 'Step' },
                  ] as Array<{ kind: PlannerNodeKind; icon: any; label: string }>
                ).map((btn) => {
                  const Icon = btn.icon
                  return (
                    <button
                      key={btn.kind}
                      type="button"
                      onClick={() => onAppendConnectedNode(selectedNode.id, btn.kind)}
                      title={`Connect ${btn.label} node below`}
                      className="flex flex-col items-center gap-0.5 py-1.5 rounded-lg bg-white dark:bg-black/40 hover:bg-sky-100 dark:hover:bg-[#00f0ff]/15 border border-slate-200 dark:border-white/10 hover:border-sky-400 dark:hover:border-[#00f0ff]/40 text-slate-700 dark:text-slate-300 hover:text-sky-700 dark:hover:text-[#00f0ff] transition-all"
                    >
                      <Icon className="w-3 h-3" />
                      <span className="font-data text-[8px]">{btn.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* ─── Type-Specific Editors ─── */}

            {/* 1. Flowchart Node */}
            {selectedNode.type === 'flowNode' && (
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-black/35 border border-slate-200 dark:border-white/10 space-y-2.5">
                <div>
                  <label className="font-data text-[9px] text-slate-600 dark:text-slate-400 uppercase block mb-1">Shape</label>
                  <div className="grid grid-cols-2 gap-1">
                    {(['start', 'process', 'decision', 'milestone'] as const).map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => onUpdateNodeData(selectedNode.id, { variant: v })}
                        className={`py-1 rounded text-[9px] font-data uppercase border ${
                          selectedNode.data?.variant === v
                            ? 'bg-sky-100 dark:bg-[#00f0ff]/20 border-sky-400 dark:border-[#00f0ff]/50 text-sky-700 dark:text-[#00f0ff]'
                            : 'bg-white dark:bg-black/40 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="font-data text-[9px] text-slate-600 dark:text-slate-400 uppercase block mb-1">Status</label>
                  <div className="grid grid-cols-3 gap-1">
                    {(['todo', 'active', 'done'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => onUpdateNodeData(selectedNode.id, { status: st })}
                        className={`py-1 rounded text-[9px] font-data uppercase border ${
                          (selectedNode.data?.status || 'todo') === st
                            ? 'bg-emerald-100 dark:bg-emerald-500/20 border-emerald-400 dark:border-emerald-500/50 text-emerald-800 dark:text-emerald-300'
                            : 'bg-white dark:bg-black/40 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="font-data text-[9px] text-slate-600 dark:text-slate-400 uppercase block mb-1">Label</label>
                  <input
                    type="text"
                    value={(selectedNode.data?.label as string) || ''}
                    onChange={(e) => onUpdateNodeData(selectedNode.id, { label: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-black/50 border border-slate-300 dark:border-white/15 text-xs font-body text-slate-900 dark:text-slate-100 outline-none focus:border-sky-500 dark:focus:border-[#00f0ff]/50"
                  />
                </div>

                <div>
                  <label className="font-data text-[9px] text-slate-600 dark:text-slate-400 uppercase block mb-1">Details</label>
                  <textarea
                    rows={2}
                    value={(selectedNode.data?.subtitle as string) || ''}
                    onChange={(e) => onUpdateNodeData(selectedNode.id, { subtitle: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-black/50 border border-slate-300 dark:border-white/15 text-xs font-body text-slate-900 dark:text-slate-100 outline-none focus:border-sky-500 dark:focus:border-[#00f0ff]/50 resize-none"
                  />
                </div>
              </div>
            )}

            {/* 2. Sub-Flow Group Container */}
            {selectedNode.type === 'subFlowNode' && (
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-black/35 border border-slate-200 dark:border-white/10 space-y-2.5">
                <div>
                  <label className="font-data text-[9px] text-slate-600 dark:text-slate-400 uppercase block mb-1">
                    Sub-Flow Name
                  </label>
                  <input
                    type="text"
                    value={(selectedNode.data?.label as string) || ''}
                    onChange={(e) => onUpdateNodeData(selectedNode.id, { label: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-black/50 border border-slate-300 dark:border-white/15 text-xs font-body text-slate-900 dark:text-slate-100 outline-none"
                  />
                </div>
                <div>
                  <label className="font-data text-[9px] text-slate-600 dark:text-slate-400 uppercase block mb-1">
                    Subtitle
                  </label>
                  <input
                    type="text"
                    value={(selectedNode.data?.subtitle as string) || ''}
                    onChange={(e) => onUpdateNodeData(selectedNode.id, { subtitle: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-black/50 border border-slate-300 dark:border-white/15 text-xs font-body text-slate-900 dark:text-slate-100 outline-none"
                  />
                </div>
              </div>
            )}

            {/* 3. Rich Text Node */}
            {selectedNode.type === 'textNode' && (
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-black/35 border border-slate-200 dark:border-white/10 space-y-2">
                <div>
                  <label className="font-data text-[9px] text-slate-600 dark:text-slate-400 uppercase block mb-1">Heading</label>
                  <input
                    type="text"
                    value={(selectedNode.data?.title as string) || ''}
                    onChange={(e) => onUpdateNodeData(selectedNode.id, { title: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-black/50 border border-slate-300 dark:border-white/15 text-xs font-body text-slate-900 dark:text-slate-100 outline-none"
                  />
                </div>

                {/* Formatting Toolbar */}
                <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-white dark:bg-black/50 border border-slate-200 dark:border-white/10">
                  {[
                    { icon: Heading1, snippet: '\n# Section Heading\n', title: 'Heading' },
                    { icon: Bold, snippet: '**bold text**', title: 'Bold' },
                    { icon: Italic, snippet: '*italic*', title: 'Italic' },
                    { icon: Code, snippet: '`code`', title: 'Code' },
                    { icon: List, snippet: '\n- List item', title: 'Bullet' },
                    { icon: Check, snippet: '\n- [ ] Task item', title: 'Checklist' },
                    { icon: Quote, snippet: '\n> Key quote', title: 'Quote' },
                  ].map((fmt, idx) => {
                    const Icon = fmt.icon
                    return (
                      <button
                        key={idx}
                        type="button"
                        title={fmt.title}
                        onClick={() =>
                          onUpdateNodeData(selectedNode.id, {
                            content: `${(selectedNode.data?.content as string) || ''}${fmt.snippet}`,
                          })
                        }
                        className="p-1.5 rounded hover:bg-sky-100 dark:hover:bg-[#00f0ff]/15 text-slate-600 dark:text-slate-300 hover:text-sky-700 dark:hover:text-[#00f0ff]"
                      >
                        <Icon className="w-3 h-3" />
                      </button>
                    )
                  })}
                </div>

                <textarea
                  rows={7}
                  value={(selectedNode.data?.content as string) || ''}
                  onChange={(e) => onUpdateNodeData(selectedNode.id, { content: e.target.value })}
                  placeholder="Write formatted rich text..."
                  className="w-full p-2 rounded-lg bg-white dark:bg-black/50 border border-slate-300 dark:border-white/15 text-xs font-body text-slate-900 dark:text-slate-100 outline-none resize-y placeholder:text-slate-400 dark:placeholder:text-slate-600"
                />
              </div>
            )}

            {/* 4. Sticky Note */}
            {selectedNode.type === 'stickyNode' && (
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-black/35 border border-slate-200 dark:border-white/10 space-y-2">
                <input
                  type="text"
                  value={(selectedNode.data?.label as string) || ''}
                  onChange={(e) => onUpdateNodeData(selectedNode.id, { label: e.target.value })}
                  placeholder="Note Title"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-black/50 border border-slate-300 dark:border-white/15 text-xs font-body text-slate-900 dark:text-slate-100 outline-none"
                />
                <textarea
                  rows={4}
                  value={(selectedNode.data?.content as string) || ''}
                  onChange={(e) => onUpdateNodeData(selectedNode.id, { content: e.target.value })}
                  placeholder="Capture thought..."
                  className="w-full p-2 rounded-lg bg-white dark:bg-black/50 border border-slate-300 dark:border-white/15 text-xs font-body text-slate-900 dark:text-slate-100 outline-none resize-y"
                />
              </div>
            )}

            {/* 5. Google Tasks / Checklist Node */}
            {selectedNode.type === 'taskNode' && (
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-black/35 border border-slate-200 dark:border-white/10 space-y-2.5">
                <div>
                  <label className="font-data text-[9px] text-slate-600 dark:text-slate-400 uppercase block mb-1">Title</label>
                  <input
                    type="text"
                    value={(selectedNode.data?.title as string) || ''}
                    onChange={(e) => onUpdateNodeData(selectedNode.id, { title: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-black/50 border border-slate-300 dark:border-white/15 text-xs font-body text-slate-900 dark:text-slate-100 outline-none"
                  />
                </div>

                {/* Google Tasks Integration Controls */}
                <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-300 dark:border-emerald-500/25 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-hud text-[9px] uppercase text-emerald-800 dark:text-emerald-300">
                      Google Tasks Sync
                    </span>
                    <button
                      type="button"
                      onClick={loadGoogleTaskLists}
                      disabled={loadingGTasks}
                      className="flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-500/20 hover:bg-emerald-200 dark:hover:bg-emerald-500/30 text-[9px] font-data text-emerald-800 dark:text-emerald-200"
                    >
                      <RefreshCw className={`w-2.5 h-2.5 ${loadingGTasks ? 'animate-spin' : ''}`} />
                      Load Lists
                    </button>
                  </div>

                  {gTasksMsg && (
                    <div className="text-[9px] font-data text-amber-700 dark:text-amber-300 space-y-1">
                      <p>{gTasksMsg}</p>
                      {!isGoogleConnected && (
                        <a
                          href={`/api/auth/google?calendar=1&redirect=${encodeURIComponent(window.location.pathname)}`}
                          className="inline-block underline text-sky-700 dark:text-[#00f0ff]"
                        >
                          Connect with Google →
                        </a>
                      )}
                    </div>
                  )}

                  {gLists.length > 0 && (
                    <div>
                      <label className="font-data text-[8px] text-slate-600 dark:text-slate-400 block mb-1">
                        Import Full Google Task List
                      </label>
                      <select
                        value={(selectedNode.data?.googleListId as string) || ''}
                        onChange={(e) => {
                          const list = gLists.find((l) => l.id === e.target.value)
                          if (list) loadGoogleTasksForList(list.id, selectedNode.id, list.title)
                        }}
                        className="w-full px-2 py-1.5 rounded bg-white dark:bg-black/50 border border-slate-300 dark:border-white/15 text-[10px] font-body text-slate-800 dark:text-slate-200 outline-none"
                      >
                        <option value="">-- Pick Google Task List --</option>
                        {gLists.map((l) => (
                          <option key={l.id} value={l.id}>{l.title}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {gTasks.length > 0 && (
                    <div>
                      <label className="font-data text-[8px] text-slate-600 dark:text-slate-400 block mb-1">
                        Or Pick Single Task
                      </label>
                      <select
                        onChange={(e) => {
                          const t = gTasks.find((item) => item.id === e.target.value)
                          if (t) {
                            onUpdateNodeData(selectedNode.id, {
                              mode: 'single-google',
                              title: 'Single Google Task',
                              tasks: [
                                {
                                  id: `gt-${t.id}`,
                                  text: t.title,
                                  done: t.status === 'completed',
                                  due: t.due,
                                  googleTaskId: t.id,
                                  googleListId: selectedNode.data?.googleListId || '@default',
                                },
                              ],
                            })
                          }
                        }}
                        className="w-full px-2 py-1.5 rounded bg-white dark:bg-black/50 border border-slate-300 dark:border-white/15 text-[10px] font-body text-slate-800 dark:text-slate-200 outline-none"
                      >
                        <option value="">-- Use Single Task Only --</option>
                        {gTasks.map((t) => (
                          <option key={t.id} value={t.id}>{t.title}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {Boolean(selectedNode.data?.googleListId) && (
                    <div className="flex gap-1 pt-1">
                      <input
                        type="text"
                        value={newGoogleTaskTitle}
                        onChange={(e) => setNewGoogleTaskTitle(e.target.value)}
                        placeholder="Create in Google Tasks..."
                        className="flex-1 px-2 py-1 rounded bg-white dark:bg-black/50 border border-slate-300 dark:border-white/15 text-[10px] font-body text-slate-800 dark:text-slate-200 outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => createTaskInGoogleList(selectedNode)}
                        className="px-2 py-1 rounded bg-emerald-600 text-white dark:bg-emerald-500/25 dark:text-emerald-200 text-[9px] font-hud uppercase"
                      >
                        Push
                      </button>
                    </div>
                  )}
                </div>

                {/* Task items editor */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-data text-[9px] text-slate-600 dark:text-slate-400 uppercase">Items</span>
                    <button
                      type="button"
                      onClick={() => {
                        const curr = Array.isArray(selectedNode.data?.tasks) ? selectedNode.data.tasks : []
                        onUpdateNodeData(selectedNode.id, {
                          tasks: [...curr, { id: `t-${Date.now()}`, text: 'New task', done: false }],
                        })
                      }}
                      className="text-[9px] font-data text-emerald-700 dark:text-emerald-400 hover:underline"
                    >
                      + Add Local
                    </button>
                  </div>
                  {(Array.isArray(selectedNode.data?.tasks) ? selectedNode.data.tasks : []).map(
                    (task: PlannerTaskItem, idx: number) => (
                      <div key={task.id} className="flex items-center gap-1">
                        <input
                          type="checkbox"
                          checked={task.done}
                          onChange={(e) => {
                            const next = [...(selectedNode.data.tasks as PlannerTaskItem[])]
                            next[idx] = { ...task, done: e.target.checked }
                            onUpdateNodeData(selectedNode.id, { tasks: next })
                          }}
                          className="accent-emerald-600 dark:accent-emerald-400"
                        />
                        <input
                          type="text"
                          value={task.text}
                          onChange={(e) => {
                            const next = [...(selectedNode.data.tasks as PlannerTaskItem[])]
                            next[idx] = { ...task, text: e.target.value }
                            onUpdateNodeData(selectedNode.id, { tasks: next })
                          }}
                          className="flex-1 px-1.5 py-0.5 rounded bg-white dark:bg-black/40 border border-slate-300 dark:border-white/10 text-[10px] font-body text-slate-800 dark:text-slate-200 outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const next = (selectedNode.data.tasks as PlannerTaskItem[]).filter(
                              (_, i) => i !== idx,
                            )
                            onUpdateNodeData(selectedNode.id, { tasks: next })
                          }}
                          className="text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 p-0.5"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ),
                  )}
                </div>
              </div>
            )}

            {/* 6. Google Calendar Node */}
            {selectedNode.type === 'calendarNode' && (
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-black/35 border border-slate-200 dark:border-white/10 space-y-2.5">
                <div>
                  <label className="font-data text-[9px] text-slate-600 dark:text-slate-400 uppercase block mb-1">Title</label>
                  <input
                    type="text"
                    value={(selectedNode.data?.title as string) || ''}
                    onChange={(e) => onUpdateNodeData(selectedNode.id, { title: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-black/50 border border-slate-300 dark:border-white/15 text-xs font-body text-slate-900 dark:text-slate-100 outline-none"
                  />
                </div>
                <div>
                  <label className="font-data text-[9px] text-slate-600 dark:text-slate-400 uppercase block mb-1">Selected Date</label>
                  <input
                    type="date"
                    value={(selectedNode.data?.date as string) || ''}
                    onChange={(e) => onUpdateNodeData(selectedNode.id, { date: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-black/50 border border-slate-300 dark:border-white/15 text-xs font-data text-slate-900 dark:text-slate-100 outline-none"
                  />
                </div>
                <div>
                  <label className="font-data text-[9px] text-slate-600 dark:text-slate-400 uppercase block mb-1">
                    Event Summary
                  </label>
                  <input
                    type="text"
                    value={(selectedNode.data?.eventSummary as string) || ''}
                    onChange={(e) => onUpdateNodeData(selectedNode.id, { eventSummary: e.target.value })}
                    placeholder="Deadline, exam, sprint demo..."
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-black/50 border border-slate-300 dark:border-white/15 text-xs font-body text-slate-900 dark:text-slate-100 outline-none"
                  />
                </div>

                {/* Live Google Calendar + Local Schedules Loader */}
                <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-500/10 border border-rose-300 dark:border-rose-500/25 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-hud text-[9px] uppercase text-rose-700 dark:text-rose-300">Calendar Sync</span>
                    <button
                      type="button"
                      onClick={() => loadCalendarEvents(selectedNode.data?.date as string)}
                      disabled={loadingCal}
                      className="flex items-center gap-1 px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-500/20 hover:bg-rose-200 dark:hover:bg-rose-500/30 text-[9px] font-data text-rose-800 dark:text-rose-200"
                    >
                      <RefreshCw className={`w-2.5 h-2.5 ${loadingCal ? 'animate-spin' : ''}`} />
                      Fetch Events
                    </button>
                  </div>

                  {!calHasScopeLive && (
                    <a
                      href={`/api/auth/google?calendar=1&redirect=${encodeURIComponent(window.location.pathname)}`}
                      className="block text-center py-1 rounded bg-white dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 border border-slate-300 dark:border-white/15 text-[9px] font-hud text-slate-800 dark:text-slate-200"
                    >
                      Connect Google Calendar Permission
                    </a>
                  )}
                  {calMsg && <p className="text-[9px] font-data text-amber-700 dark:text-amber-300">{calMsg}</p>}

                  {calEvents.length > 0 && (
                    <div className="max-h-36 overflow-y-auto space-y-1">
                      {calEvents.map((ev) => {
                        const rawStart = ev.start?.dateTime || ev.start?.date || ''
                        const ymd = rawStart.slice(0, 10)
                        const timePart = ev.start?.dateTime ? rawStart.slice(11, 16) : ''
                        return (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() =>
                              onUpdateNodeData(selectedNode.id, {
                                date: ymd || selectedNode.data?.date,
                                eventSummary: ev.summary,
                                eventTime: timePart,
                                source: ev.source || 'google',
                              })
                            }
                            className="w-full text-left px-2 py-1 rounded bg-white dark:bg-black/40 hover:bg-rose-100 dark:hover:bg-rose-500/20 border border-slate-200 dark:border-white/5 text-[9px] font-body text-slate-800 dark:text-slate-200"
                          >
                            <div className="font-semibold truncate">{ev.summary}</div>
                            <div className="font-data text-[8px] text-rose-600 dark:text-rose-300">
                              {ymd} {timePart} · {ev.source === 'google' ? 'Google' : 'Schedule'}
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 7. Day Clock Node */}
            {selectedNode.type === 'clockNode' && (
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-black/35 border border-slate-200 dark:border-white/10 space-y-2.5">
                <div>
                  <label className="font-data text-[9px] text-slate-600 dark:text-slate-400 uppercase block mb-1">Clock Title</label>
                  <input
                    type="text"
                    value={(selectedNode.data?.title as string) || ''}
                    onChange={(e) => onUpdateNodeData(selectedNode.id, { title: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-black/50 border border-slate-300 dark:border-white/15 text-xs font-body text-slate-900 dark:text-slate-100 outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="font-data text-[9px] text-slate-600 dark:text-slate-400 uppercase block mb-1">Dial Time</label>
                    <input
                      type="time"
                      value={(selectedNode.data?.time as string) || '09:00'}
                      onChange={(e) => onUpdateNodeData(selectedNode.id, { time: e.target.value })}
                      className="w-full px-2 py-1 rounded-lg bg-white dark:bg-black/50 border border-slate-300 dark:border-white/15 text-xs font-data text-slate-900 dark:text-slate-100 outline-none"
                    />
                  </div>
                  <div>
                    <label className="font-data text-[9px] text-slate-600 dark:text-slate-400 uppercase block mb-1">End Time</label>
                    <input
                      type="time"
                      value={(selectedNode.data?.endTime as string) || '11:00'}
                      onChange={(e) => onUpdateNodeData(selectedNode.id, { endTime: e.target.value })}
                      className="w-full px-2 py-1 rounded-lg bg-white dark:bg-black/50 border border-slate-300 dark:border-white/15 text-xs font-data text-slate-900 dark:text-slate-100 outline-none"
                    />
                  </div>
                </div>

                {/* Add Time-Block to Day Clock */}
                <div className="p-2 rounded-lg bg-orange-50 dark:bg-orange-500/10 border border-orange-300 dark:border-orange-500/25 space-y-1.5">
                  <div className="font-hud text-[9px] uppercase text-orange-800 dark:text-orange-300">Add Day Time-Block</div>
                  <div className="grid grid-cols-2 gap-1">
                    <input
                      type="time"
                      value={slotTime}
                      onChange={(e) => setSlotTime(e.target.value)}
                      className="px-1.5 py-1 rounded bg-white dark:bg-black/50 border border-slate-300 dark:border-white/15 text-[10px] font-data text-slate-800 dark:text-slate-200"
                    />
                    <input
                      type="time"
                      value={slotEnd}
                      onChange={(e) => setSlotEnd(e.target.value)}
                      className="px-1.5 py-1 rounded bg-white dark:bg-black/50 border border-slate-300 dark:border-white/15 text-[10px] font-data text-slate-800 dark:text-slate-200"
                    />
                  </div>
                  <input
                    type="text"
                    value={slotLabel}
                    onChange={(e) => setSlotLabel(e.target.value)}
                    placeholder="Activity (e.g. Study Block)"
                    className="w-full px-2 py-1 rounded bg-white dark:bg-black/50 border border-slate-300 dark:border-white/15 text-[10px] font-body text-slate-800 dark:text-slate-200"
                  />
                  <div className="flex gap-1">
                    <select
                      value={slotCategory}
                      onChange={(e) => setSlotCategory(e.target.value as any)}
                      className="flex-1 px-2 py-1 rounded bg-white dark:bg-black/50 border border-slate-300 dark:border-white/15 text-[10px] font-data text-slate-800 dark:text-slate-200"
                    >
                      <option value="focus">Focus</option>
                      <option value="meeting">Sync / Meeting</option>
                      <option value="habit">Habit</option>
                      <option value="break">Break</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        if (!slotLabel.trim()) return
                        const curr: ClockSlotItem[] = Array.isArray(selectedNode.data?.slots)
                          ? selectedNode.data.slots
                          : []
                        onUpdateNodeData(selectedNode.id, {
                          slots: [
                            ...curr,
                            {
                              id: `slot-${Date.now()}`,
                              time: slotTime,
                              endTime: slotEnd,
                              label: slotLabel.trim(),
                              category: slotCategory,
                            },
                          ],
                        })
                        setSlotLabel('')
                      }}
                      className="px-2.5 py-1 rounded bg-orange-600 text-white dark:bg-orange-500/25 dark:text-orange-200 text-[9px] font-hud uppercase"
                    >
                      Add
                    </button>
                  </div>
                </div>

                {/* Existing slots */}
                <div className="space-y-1">
                  {(Array.isArray(selectedNode.data?.slots) ? selectedNode.data.slots : []).map(
                    (s: ClockSlotItem, idx: number) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between gap-1 px-2 py-1 rounded bg-white dark:bg-black/40 border border-slate-200 dark:border-white/10 text-[9px]"
                      >
                        <span className="font-data text-orange-700 dark:text-orange-300 shrink-0">{s.time}</span>
                        <span className="font-body text-slate-800 dark:text-slate-200 truncate flex-1">{s.label}</span>
                        <button
                          type="button"
                          onClick={() => {
                            const next = (selectedNode.data.slots as ClockSlotItem[]).filter(
                              (_, i) => i !== idx,
                            )
                            onUpdateNodeData(selectedNode.id, { slots: next })
                          }}
                          className="text-slate-500 hover:text-rose-600 dark:hover:text-rose-400"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ),
                  )}
                </div>
              </div>
            )}

            {/* 8. Media Node */}
            {selectedNode.type === 'mediaNode' && (
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-black/35 border border-slate-200 dark:border-white/10 space-y-2.5">
                <div>
                  <label className="font-data text-[9px] text-slate-600 dark:text-slate-400 uppercase block mb-1">Title</label>
                  <input
                    type="text"
                    value={(selectedNode.data?.title as string) || ''}
                    onChange={(e) => onUpdateNodeData(selectedNode.id, { title: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-black/50 border border-slate-300 dark:border-white/15 text-xs font-body text-slate-900 dark:text-slate-100 outline-none"
                  />
                </div>

                <div>
                  <label className="font-data text-[9px] text-slate-600 dark:text-slate-400 uppercase block mb-1">Media Type</label>
                  <div className="grid grid-cols-3 gap-1">
                    {(['image', 'video', 'audio'] as const).map((mt) => (
                      <button
                        key={mt}
                        type="button"
                        onClick={() => onUpdateNodeData(selectedNode.id, { mediaType: mt })}
                        className={`py-1 rounded text-[9px] font-data uppercase border ${
                          (selectedNode.data?.mediaType || 'image') === mt
                            ? 'bg-pink-100 dark:bg-pink-500/20 border-pink-400 dark:border-pink-500/50 text-pink-800 dark:text-pink-300'
                            : 'bg-white dark:bg-black/40 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {mt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Upload to Payload /api/media */}
                <label className="flex items-center justify-center gap-1.5 w-full py-2 rounded-lg bg-pink-100 dark:bg-pink-500/15 hover:bg-pink-200 dark:hover:bg-pink-500/25 border border-pink-300 dark:border-pink-500/40 text-pink-800 dark:text-pink-200 font-hud text-[9px] uppercase cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingMedia ? 'Uploading...' : 'Upload to Payload Media'}</span>
                  <input
                    type="file"
                    accept="image/*,video/*,audio/*"
                    disabled={uploadingMedia}
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) handleMediaFileUpload(f, selectedNode)
                    }}
                  />
                </label>

                <button
                  type="button"
                  onClick={loadPayloadMediaLibrary}
                  disabled={loadingLibrary}
                  className="flex items-center justify-center gap-1.5 w-full py-1.5 rounded-lg bg-white dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 border border-slate-300 dark:border-white/15 text-slate-700 dark:text-slate-300 font-data text-[9px]"
                >
                  <FolderOpen className="w-3 h-3" />
                  <span>{loadingLibrary ? 'Loading...' : 'Pick from Media Library'}</span>
                </button>

                {mediaLibrary.length > 0 && (
                  <div className="grid grid-cols-3 gap-1 max-h-28 overflow-y-auto p-1 rounded bg-white dark:bg-black/50 border border-slate-200 dark:border-white/10">
                    {mediaLibrary.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() =>
                          onUpdateNodeData(selectedNode.id, {
                            url: m.url,
                            mediaType: m.mimeType?.startsWith('video/')
                              ? 'video'
                              : m.mimeType?.startsWith('audio/')
                                ? 'audio'
                                : 'image',
                            caption: m.filename || '',
                          })
                        }
                        className="h-12 rounded overflow-hidden border border-slate-200 dark:border-white/10 hover:border-pink-500 dark:hover:border-pink-400"
                        title={m.filename}
                      >
                        {m.mimeType?.startsWith('image/') && m.previewUrl ? (
                          <img src={m.previewUrl} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[8px] font-data text-slate-600 dark:text-slate-400">
                            {m.filename?.slice(0, 8)}
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                )}

                <div>
                  <label className="font-data text-[9px] text-slate-600 dark:text-slate-400 uppercase block mb-1">Or Media URL</label>
                  <input
                    type="url"
                    value={(selectedNode.data?.url as string) || ''}
                    onChange={(e) => onUpdateNodeData(selectedNode.id, { url: e.target.value })}
                    placeholder="https://..."
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-black/50 border border-slate-300 dark:border-white/15 text-xs font-data text-slate-900 dark:text-slate-100 outline-none"
                  />
                </div>
                <div>
                  <label className="font-data text-[9px] text-slate-600 dark:text-slate-400 uppercase block mb-1">Caption</label>
                  <input
                    type="text"
                    value={(selectedNode.data?.caption as string) || ''}
                    onChange={(e) => onUpdateNodeData(selectedNode.id, { caption: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-black/50 border border-slate-300 dark:border-white/15 text-xs font-body text-slate-900 dark:text-slate-100 outline-none"
                  />
                </div>
              </div>
            )}

            {/* 9. Emoji / Tactical Icon Node */}
            {selectedNode.type === 'emojiNode' && (
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-black/35 border border-slate-200 dark:border-white/10 space-y-2.5">
                <div className="grid grid-cols-2 gap-1">
                  {(['emoji', 'icon'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onUpdateNodeData(selectedNode.id, { mode: m })}
                      className={`py-1 rounded text-[9px] font-data uppercase border ${
                        (selectedNode.data?.mode || 'emoji') === m
                          ? 'bg-yellow-100 dark:bg-yellow-500/20 border-yellow-400 dark:border-yellow-500/50 text-yellow-800 dark:text-yellow-300'
                          : 'bg-white dark:bg-black/40 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>

                <div>
                  <label className="font-data text-[9px] text-slate-600 dark:text-slate-400 uppercase block mb-1">Badge Label</label>
                  <input
                    type="text"
                    value={(selectedNode.data?.label as string) || ''}
                    onChange={(e) => onUpdateNodeData(selectedNode.id, { label: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-black/50 border border-slate-300 dark:border-white/15 text-xs font-body text-slate-900 dark:text-slate-100 outline-none"
                  />
                </div>

                {(selectedNode.data?.mode || 'emoji') === 'emoji' ? (
                  <div className="grid grid-cols-8 gap-1">
                    {EMOJI_PRESETS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => onUpdateNodeData(selectedNode.id, { emoji: em, mode: 'emoji' })}
                        className={`h-7 rounded flex items-center justify-center text-base hover:bg-slate-200 dark:hover:bg-white/10 ${
                          selectedNode.data?.emoji === em ? 'bg-yellow-100 dark:bg-yellow-500/20 ring-1 ring-yellow-500 dark:ring-yellow-400' : ''
                        }`}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-5 gap-1">
                    {TACTICAL_ICON_NAMES.map((iconKey) => {
                      const Comp = TACTICAL_ICONS[iconKey]
                      return (
                        <button
                          key={iconKey}
                          type="button"
                          onClick={() => onUpdateNodeData(selectedNode.id, { iconName: iconKey, mode: 'icon' })}
                          title={iconKey}
                          className={`h-8 rounded flex items-center justify-center border ${
                            selectedNode.data?.iconName === iconKey
                              ? 'bg-sky-100 dark:bg-[#00f0ff]/20 border-sky-400 dark:border-[#00f0ff]/50 text-sky-700 dark:text-[#00f0ff]'
                              : 'bg-white dark:bg-black/40 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          <Comp className="w-4 h-4" />
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )}

            {/* 10. Dual-Mode Map Node */}
            {selectedNode.type === 'mapNode' && (
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-black/35 border border-slate-200 dark:border-white/10 space-y-2.5">
                <div className="grid grid-cols-2 gap-1">
                  {(
                    [
                      { id: 'location', label: 'Location Map', icon: MapPin },
                      { id: 'mindmap', label: 'Mind-Map', icon: Network },
                    ] as const
                  ).map((m) => {
                    const Icon = m.icon
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onUpdateNodeData(selectedNode.id, { mapMode: m.id })}
                        className={`py-1.5 rounded text-[9px] font-data uppercase border flex items-center justify-center gap-1 ${
                          (selectedNode.data?.mapMode || 'location') === m.id
                            ? 'bg-indigo-100 dark:bg-indigo-500/25 border-indigo-400/70 dark:border-indigo-400/50 text-indigo-800 dark:text-indigo-200'
                            : 'bg-white dark:bg-black/40 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        <Icon className="w-3 h-3" /> {m.label}
                      </button>
                    )
                  })}
                </div>

                {(selectedNode.data?.mapMode || 'location') === 'location' ? (
                  <>
                    <div className="flex gap-1">
                      <input
                        type="text"
                        value={placeQuery}
                        onChange={(e) => setPlaceQuery(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            handleSearchPlace(selectedNode)
                          }
                        }}
                        placeholder="Search city or place..."
                        className="flex-1 px-2 py-1.5 rounded-lg bg-white dark:bg-black/50 border border-slate-300 dark:border-white/15 text-xs font-body text-slate-900 dark:text-slate-100 outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleSearchPlace(selectedNode)}
                        disabled={searchingPlace}
                        className="px-2.5 py-1.5 rounded-lg bg-indigo-100 dark:bg-indigo-500/25 border border-indigo-300 dark:border-indigo-400/40 text-indigo-700 dark:text-indigo-200"
                      >
                        <Search className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div>
                      <label className="font-data text-[9px] text-slate-600 dark:text-slate-400 uppercase block mb-1">
                        Pin Label
                      </label>
                      <input
                        type="text"
                        value={(selectedNode.data?.location as string) || ''}
                        onChange={(e) => onUpdateNodeData(selectedNode.id, { location: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-black/50 border border-slate-300 dark:border-white/15 text-xs font-body text-slate-900 dark:text-slate-100 outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <div>
                        <label className="font-data text-[8px] text-slate-600 dark:text-slate-400">Latitude</label>
                        <input
                          type="number"
                          step="0.001"
                          value={Number(selectedNode.data?.lat ?? 28.6139)}
                          onChange={(e) =>
                            onUpdateNodeData(selectedNode.id, { lat: parseFloat(e.target.value) || 0 })
                          }
                          className="w-full px-2 py-1 rounded bg-white dark:bg-black/50 border border-slate-300 dark:border-white/15 text-[10px] font-data text-slate-800 dark:text-slate-200"
                        />
                      </div>
                      <div>
                        <label className="font-data text-[8px] text-slate-600 dark:text-slate-400">Longitude</label>
                        <input
                          type="number"
                          step="0.001"
                          value={Number(selectedNode.data?.lng ?? 77.209)}
                          onChange={(e) =>
                            onUpdateNodeData(selectedNode.id, { lng: parseFloat(e.target.value) || 0 })
                          }
                          className="w-full px-2 py-1 rounded bg-white dark:bg-black/50 border border-slate-300 dark:border-white/15 text-[10px] font-data text-slate-800 dark:text-slate-200"
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label className="font-data text-[9px] text-slate-600 dark:text-slate-400 uppercase block mb-1">
                        Central Topic
                      </label>
                      <input
                        type="text"
                        value={(selectedNode.data?.centralTopic as string) || ''}
                        onChange={(e) =>
                          onUpdateNodeData(selectedNode.id, { centralTopic: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-black/50 border border-slate-300 dark:border-white/15 text-xs font-body text-slate-900 dark:text-slate-100 outline-none"
                      />
                    </div>
                    <div className="flex gap-1">
                      <input
                        type="text"
                        value={newBranchText}
                        onChange={(e) => setNewBranchText(e.target.value)}
                        placeholder="Add topic tag..."
                        className="flex-1 px-2 py-1 rounded bg-white dark:bg-black/50 border border-slate-300 dark:border-white/15 text-[10px] font-body text-slate-900 dark:text-slate-100 outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newBranchText.trim()) return
                          const curr = Array.isArray(selectedNode.data?.branches)
                            ? selectedNode.data.branches
                            : []
                          onUpdateNodeData(selectedNode.id, {
                            branches: [...curr, newBranchText.trim()],
                          })
                          setNewBranchText('')
                        }}
                        className="px-2 py-1 rounded bg-indigo-100 dark:bg-indigo-500/25 text-indigo-800 dark:text-indigo-200 text-[9px] font-hud"
                      >
                        Add
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSpawnMindmapBranch(selectedNode.id)}
                      className="w-full py-1.5 rounded-lg bg-indigo-100 dark:bg-indigo-500/20 hover:bg-indigo-200 dark:hover:bg-indigo-500/30 border border-indigo-300 dark:border-indigo-400/40 text-indigo-800 dark:text-indigo-200 font-hud text-[9px] uppercase flex items-center justify-center gap-1"
                    >
                      <Plus className="w-3 h-3" /> Spawn Connected Branch Node
                    </button>
                  </>
                )}
              </div>
            )}

            {/* ─── Universal Node Controls: Color, Sub-Flow Nesting, Duplicate, Delete ─── */}
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-black/35 border border-slate-200 dark:border-white/10 space-y-2.5">
              <div>
                <label className="font-data text-[9px] text-slate-600 dark:text-slate-400 uppercase block mb-1">
                  Accent Color
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {ACCENT_SWATCHES.map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => onUpdateNodeData(selectedNode.id, { accent: col })}
                      className={`w-5 h-5 rounded-full border transition-transform ${
                        selectedNode.data?.accent === col
                          ? 'scale-110 border-slate-900 dark:border-white ring-1 ring-sky-500 dark:ring-[#00f0ff]'
                          : 'border-slate-300 dark:border-white/25'
                      }`}
                      style={{ backgroundColor: col }}
                    />
                  ))}
                </div>
              </div>

              {selectedNode.type !== 'subFlowNode' && subFlowContainers.length > 0 && (
                <div>
                  <label className="font-data text-[9px] text-slate-600 dark:text-slate-400 uppercase block mb-1">
                    Sub-Flow Group Parent
                  </label>
                  <select
                    value={selectedNode.parentId || ''}
                    onChange={(e) => onAttachToSubFlow(selectedNode.id, e.target.value || null)}
                    className="w-full px-2 py-1.5 rounded-lg bg-white dark:bg-black/50 border border-slate-300 dark:border-white/15 text-[10px] font-body text-slate-800 dark:text-slate-200 outline-none"
                  >
                    <option value="">Standalone (Top Level)</option>
                    {subFlowContainers.map((sf) => (
                      <option key={sf.id} value={sf.id}>
                        Inside: {(sf.data?.label as string) || sf.id}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => onDuplicateNode(selectedNode.id)}
                  className="py-1.5 rounded-lg bg-white dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 border border-slate-300 dark:border-white/10 text-slate-700 dark:text-slate-200 font-hud text-[9px] uppercase flex items-center justify-center gap-1"
                >
                  <Copy className="w-3 h-3" /> Duplicate
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteNode(selectedNode.id)}
                  className="py-1.5 rounded-lg bg-rose-100 dark:bg-rose-500/15 hover:bg-rose-200 dark:hover:bg-rose-500/25 border border-rose-300 dark:border-rose-500/35 text-rose-700 dark:text-rose-300 font-hud text-[9px] uppercase flex items-center justify-center gap-1"
                >
                  <Trash2 className="w-3 h-3" /> Delete
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  )
}
