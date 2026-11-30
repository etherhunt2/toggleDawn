'use client'

import React, { useState, useCallback, useRef, useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  MiniMap,
  BackgroundVariant,
  ConnectionMode,
  MarkerType,
  SelectionMode,
  useNodesState,
  useEdgesState,
  useReactFlow,
  useOnSelectionChange,
  addEdge,
  reconnectEdge,
  type Node,
  type Edge,
  type OnConnect,
  type OnReconnect,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import {
  Pencil,
  X,
  Eye,
  Save,
  Upload,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Lock,
  Unlock,
  Grid3X3,
  Map as MapIcon,
  ArrowLeft,
} from 'lucide-react'
import {
  PLANNER_NODE_TYPES,
  PlannerNodeContext,
} from './PlannerNodeComponents'
import { PlannerEdgeComponent } from './PlannerEdgeComponent'
import { PlannerSidebarLeft } from './PlannerSidebarLeft'
import { PlannerInspectorRight } from './PlannerInspectorRight'
import { PlannerPreviewModal } from './PlannerPreviewModal'
import { useTheme } from '@/providers/Theme'
import {
  PLANNER_TOOL_PALETTE,
  detectPlanTypesFromCanvas,
  textToLexicalJson,
  lexicalJsonToText,
  buildStarterTemplate,
  type CanvasBackgroundStyle,
  type EdgeCurveStyle,
  type PlannerMetadataState,
  type PlannerNodeKind,
  type PlanTypeValue,
  type StarterTemplateId,
  type ToolPaletteItem,
} from './plannerTypes'

export interface PlannerSavePayload {
  nodes: Node[]
  edges: Edge[]
  viewport: { x: number; y: number; zoom: number }
  planTypes: PlanTypeValue[]
  richContent: any
}

interface PlannerCanvasProps {
  mode: 'create' | 'edit' | 'preview'
  plannerId?: number
  plannerSlug?: string
  metadata: PlannerMetadataState
  initialNodes?: Node[]
  initialEdges?: Edge[]
  initialViewport?: { x: number; y: number; zoom: number }
  initialRichContent?: any
  onOpenEditModal?: () => void
  onSave?: (data: PlannerSavePayload) => Promise<void>
  onPublish?: (data: PlannerSavePayload) => Promise<void>
  onDraft?: (data: PlannerSavePayload) => Promise<void>
}

const edgeTypes = {
  plannerEdge: PlannerEdgeComponent,
}

/** Ensures parent group (subFlowNode) items appear before child items as required by @xyflow/react. */
function sortParentNodesFirst(nodes: Node[]): Node[] {
  return [...nodes].sort((a, b) => {
    const aHasParent = Boolean(a.parentId)
    const bHasParent = Boolean(b.parentId)
    if (aHasParent === bHasParent) return 0
    return aHasParent ? 1 : -1
  })
}

function getAbsolutePosition(node: Node, allNodes: Node[]): { x: number; y: number } {
  if (!node.parentId) return { ...node.position }
  const parent = allNodes.find((n) => n.id === node.parentId)
  if (!parent) return { ...node.position }
  const pPos = getAbsolutePosition(parent, allNodes)
  return { x: pPos.x + node.position.x, y: pPos.y + node.position.y }
}

function ToolBtn({
  icon: Icon,
  label,
  onClick,
  active,
  disabled,
  color = 'text-slate-600 dark:text-slate-400 hover:text-sky-700 dark:hover:text-[#00f0ff]',
  size = 'w-7 h-7',
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  onClick: () => void
  active?: boolean
  disabled?: boolean
  color?: string
  size?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      className={`${size} rounded-lg flex items-center justify-center transition-all disabled:opacity-30 disabled:cursor-not-allowed ${
        active
          ? 'bg-sky-100 dark:bg-[#00f0ff]/20 text-sky-700 dark:text-[#00f0ff] border border-sky-400 dark:border-[#00f0ff]/45 shadow-sm dark:shadow-[0_0_8px_rgba(0,240,255,0.2)]'
          : `bg-slate-100 dark:bg-black/45 ${color} border border-slate-300 dark:border-white/10 hover:border-sky-400 dark:hover:border-[#00f0ff]/35 hover:bg-sky-50 dark:hover:bg-[#00f0ff]/10`
      }`}
    >
      <Icon className="w-3.5 h-3.5" />
    </button>
  )
}

// ─── Inner Canvas Component (inside ReactFlowProvider) ──────────

const PlannerCanvasInner: React.FC<PlannerCanvasProps> = ({
  mode,
  plannerId,
  plannerSlug,
  metadata,
  initialNodes = [],
  initialEdges = [],
  initialViewport = { x: 0, y: 0, zoom: 0.85 },
  initialRichContent,
  onOpenEditModal,
  onSave,
  onPublish,
  onDraft,
}) => {
  const router = useRouter()
  const { theme } = useTheme()
  const isLight = theme === 'light'
  const rf = useReactFlow()
  const wrapperRef = useRef<HTMLDivElement | null>(null)

  const [nodes, setNodes, onNodesChange] = useNodesState<Node>(sortParentNodesFirst(initialNodes))
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(initialEdges)

  // Track latest nodes/edges in refs for clean snapshot capture & undo/redo
  const nodesRef = useRef<Node[]>(nodes)
  const edgesRef = useRef<Edge[]>(edges)
  nodesRef.current = nodes
  edgesRef.current = edges

  // Canvas & UI controls
  const [isCanvasLocked, setIsCanvasLocked] = useState(mode === 'preview')
  const [interactionMode, setInteractionMode] = useState<'pan' | 'select'>('pan')
  const [showMinimap, setShowMinimap] = useState(false)
  const [bgStyle, setBgStyle] = useState<CanvasBackgroundStyle>('dots')
  const [snapToGrid, setSnapToGrid] = useState(true)
  const [defaultEdgeCurve, setDefaultEdgeCurve] = useState<EdgeCurveStyle>('smoothstep')
  const [inspectorOpen, setInspectorOpen] = useState(mode !== 'preview')
  const [previewOpen, setPreviewOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveNotice, setSaveNotice] = useState<string | null>(null)
  const [zoomPercent, setZoomPercent] = useState(Math.round((initialViewport?.zoom || 0.85) * 100))

  // Rich content string synchronized with Payload lexical field
  const [richTextMarkdown, setRichTextMarkdown] = useState<string>(() =>
    lexicalJsonToText(initialRichContent),
  )

  // Selected node/edge tracking via xyFlow hook
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null)

  useOnSelectionChange({
    onChange: ({ nodes: selNodes, edges: selEdges }) => {
      setSelectedNodeId(selNodes[0]?.id ?? null)
      setSelectedEdgeId(selNodes.length === 0 ? (selEdges[0]?.id ?? null) : null)
    },
  })

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) || null,
    [nodes, selectedNodeId],
  )
  const selectedEdge = useMemo(
    () => edges.find((e) => e.id === selectedEdgeId) || null,
    [edges, selectedEdgeId],
  )

  // History stack for Undo / Redo
  const pastRef = useRef<Array<{ nodes: Node[]; edges: Edge[] }>>([])
  const futureRef = useRef<Array<{ nodes: Node[]; edges: Edge[] }>>([])
  const [historyVersion, setHistoryVersion] = useState(0)

  const pushHistory = useCallback(() => {
    pastRef.current = [
      ...pastRef.current.slice(-29),
      {
        nodes: structuredClone(nodesRef.current),
        edges: structuredClone(edgesRef.current),
      },
    ]
    futureRef.current = []
    setHistoryVersion((v) => v + 1)
  }, [])

  const handleUndo = useCallback(() => {
    const prev = pastRef.current.pop()
    if (!prev) return
    futureRef.current.push({
      nodes: structuredClone(nodesRef.current),
      edges: structuredClone(edgesRef.current),
    })
    setNodes(sortParentNodesFirst(prev.nodes))
    setEdges(prev.edges)
    setHistoryVersion((v) => v + 1)
  }, [setNodes, setEdges])

  const handleRedo = useCallback(() => {
    const next = futureRef.current.pop()
    if (!next) return
    pastRef.current.push({
      nodes: structuredClone(nodesRef.current),
      edges: structuredClone(edgesRef.current),
    })
    setNodes(sortParentNodesFirst(next.nodes))
    setEdges(next.edges)
    setHistoryVersion((v) => v + 1)
  }, [setNodes, setEdges])

  const isEditing = mode !== 'preview' && !isCanvasLocked

  // Counter for unique node/edge IDs
  const idCounterRef = useRef(initialNodes.length + 10)
  const nextNodeId = () => `node-${Date.now().toString(36)}-${idCounterRef.current++}`

  // Auto-detected plan types
  const detectedPlanTypes = useMemo(
    () =>
      detectPlanTypesFromCanvas(
        nodes,
        edges,
        richTextMarkdown.trim() ? textToLexicalJson(richTextMarkdown) : undefined,
      ),
    [nodes, edges, richTextMarkdown],
  )

  // Connect & Reconnect Edges using @xyflow/react
  const onConnect: OnConnect = useCallback(
    (params) => {
      pushHistory()
      setEdges((eds) =>
        addEdge(
          {
            ...params,
            type: 'plannerEdge',
            animated: true,
            markerEnd: { type: MarkerType.ArrowClosed, color: '#00f0ff' },
            data: { pathType: defaultEdgeCurve, color: '#00f0ff', label: '' },
          },
          eds,
        ),
      )
    },
    [pushHistory, setEdges, defaultEdgeCurve],
  )

  const onReconnect: OnReconnect = useCallback(
    (oldEdge, newConnection) => {
      pushHistory()
      setEdges((eds) => reconnectEdge(oldEdge, newConnection, eds))
    },
    [pushHistory, setEdges],
  )

  // Update node data cleanly
  const handleUpdateNodeData = useCallback(
    (nodeId: string, patch: Record<string, any>) => {
      setNodes((nds) =>
        nds.map((n) =>
          n.id === nodeId ? { ...n, data: { ...(n.data || {}), ...patch } } : n,
        ),
      )
    },
    [setNodes],
  )

  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      pushHistory()
      setNodes((nds) =>
        sortParentNodesFirst(
          nds
            .filter((n) => n.id !== nodeId)
            .map((n) => (n.parentId === nodeId ? { ...n, parentId: undefined, extent: undefined } : n)),
        ),
      )
      setEdges((eds) => eds.filter((e) => e.source !== nodeId && e.target !== nodeId))
      if (selectedNodeId === nodeId) setSelectedNodeId(null)
    },
    [pushHistory, setNodes, setEdges, selectedNodeId],
  )

  const handleDuplicateNode = useCallback(
    (nodeId: string) => {
      const orig = nodesRef.current.find((n) => n.id === nodeId)
      if (!orig) return
      pushHistory()
      const clone: Node = {
        ...structuredClone(orig),
        id: nextNodeId(),
        selected: true,
        position: { x: orig.position.x + 32, y: orig.position.y + 32 },
      }
      setNodes((nds) =>
        sortParentNodesFirst([
          ...nds.map((n) => ({ ...n, selected: false })),
          clone,
        ]),
      )
      setSelectedNodeId(clone.id)
    },
    [pushHistory, setNodes],
  )

  const handleFocusInspector = useCallback((nodeId: string) => {
    setSelectedNodeId(nodeId)
    setSelectedEdgeId(null)
    setInspectorOpen(true)
  }, [])

  // Attach or detach node inside a Sub-Flow Group container
  const handleAttachToSubFlow = useCallback(
    (nodeId: string, subFlowId: string | null) => {
      pushHistory()
      setNodes((nds) => {
        const target = nds.find((n) => n.id === nodeId)
        if (!target) return nds
        const abs = getAbsolutePosition(target, nds)

        if (!subFlowId) {
          return sortParentNodesFirst(
            nds.map((n) =>
              n.id === nodeId
                ? { ...n, parentId: undefined, extent: undefined, position: abs }
                : n,
            ),
          )
        }

        const parent = nds.find((n) => n.id === subFlowId)
        if (!parent) return nds
        const parentAbs = getAbsolutePosition(parent, nds)
        const relX = Math.max(16, abs.x - parentAbs.x)
        const relY = Math.max(44, abs.y - parentAbs.y)

        return sortParentNodesFirst(
          nds.map((n) =>
            n.id === nodeId
              ? {
                  ...n,
                  parentId: subFlowId,
                  extent: 'parent',
                  position: { x: relX, y: relY },
                }
              : n,
          ),
        )
      })
    },
    [pushHistory, setNodes],
  )

  // Helper: Find a Sub-Flow group enclosing a canvas coordinate
  const findEnclosingSubFlow = useCallback((pos: { x: number; y: number }): Node | null => {
    for (let i = nodesRef.current.length - 1; i >= 0; i--) {
      const n = nodesRef.current[i]
      if (n.type !== 'subFlowNode') continue
      const abs = getAbsolutePosition(n, nodesRef.current)
      const w = Number(n.measured?.width ?? n.style?.width ?? 360)
      const h = Number(n.measured?.height ?? n.style?.height ?? 240)
      if (pos.x >= abs.x && pos.x <= abs.x + w && pos.y >= abs.y && pos.y <= abs.y + h) {
        return n
      }
    }
    return null
  }, [])

  // Spawn a tool item (at position OR appended below currently selected node)
  const spawnToolItem = useCallback(
    (item: ToolPaletteItem, explicitFlowPos?: { x: number; y: number }) => {
      pushHistory()
      const newId = nextNodeId()

      // If user clicked palette (no explicit drop position) and a node is selected, append connected node!
      const sourceNode =
        !explicitFlowPos && selectedNodeId
          ? nodesRef.current.find((n) => n.id === selectedNodeId)
          : null

      let targetPos = explicitFlowPos
      if (!targetPos) {
        if (sourceNode) {
          const srcH = Number(sourceNode.measured?.height ?? sourceNode.style?.height ?? 110)
          targetPos = {
            x: sourceNode.position.x + 12,
            y: sourceNode.position.y + srcH + 64,
          }
        } else {
          const rect = wrapperRef.current?.getBoundingClientRect()
          const screenCenter = rect
            ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
            : { x: window.innerWidth / 2, y: window.innerHeight / 2 }
          const flowCenter = rf.screenToFlowPosition(screenCenter)
          targetPos = {
            x: flowCenter.x - item.defaultSize.width / 2 + (Math.random() - 0.5) * 40,
            y: flowCenter.y - item.defaultSize.height / 2 + (Math.random() - 0.5) * 40,
          }
        }
      }

      const enclosingGroup =
        !sourceNode && item.kind !== 'subFlowNode' ? findEnclosingSubFlow(targetPos) : null
      const parentId = sourceNode?.parentId || enclosingGroup?.id

      const finalPosition = enclosingGroup
        ? {
            x: Math.max(16, targetPos.x - getAbsolutePosition(enclosingGroup, nodesRef.current).x),
            y: Math.max(44, targetPos.y - getAbsolutePosition(enclosingGroup, nodesRef.current).y),
          }
        : targetPos

      const created: Node = {
        id: newId,
        type: item.kind,
        position: finalPosition,
        style: { width: item.defaultSize.width, height: item.defaultSize.height },
        data: structuredClone(item.defaultData),
        ...(parentId ? { parentId, extent: 'parent' as const } : {}),
        ...(item.kind === 'subFlowNode' ? { zIndex: -1 } : {}),
        selected: true,
      }

      setNodes((nds) =>
        sortParentNodesFirst([
          ...nds.map((n) => ({ ...n, selected: false })),
          created,
        ]),
      )
      setSelectedNodeId(created.id)
      setSelectedEdgeId(null)

      if (sourceNode && item.kind !== 'subFlowNode') {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            setEdges((eds) =>
              addEdge(
                {
                  id: `e-${sourceNode.id}-${newId}`,
                  source: sourceNode.id,
                  target: newId,
                  sourceHandle: 'bottom',
                  targetHandle: 'top',
                  type: 'plannerEdge',
                  animated: true,
                  markerEnd: { type: MarkerType.ArrowClosed, color: item.accent },
                  data: { pathType: defaultEdgeCurve, color: item.accent, label: '' },
                },
                eds,
              ),
            )
          })
        })
      }
    },
    [pushHistory, selectedNodeId, rf, findEnclosingSubFlow, setNodes, setEdges, defaultEdgeCurve],
  )

  const handleAppendConnectedNode = useCallback(
    (sourceNodeId: string, kind: PlannerNodeKind, extraData?: Record<string, any>) => {
      const tpl = PLANNER_TOOL_PALETTE.find((t) => t.kind === kind) || PLANNER_TOOL_PALETTE[1]
      const source = nodesRef.current.find((n) => n.id === sourceNodeId)
      if (!source) return
      pushHistory()

      const srcH = Number(source.measured?.height ?? source.style?.height ?? 100)
      const newId = nextNodeId()
      const created: Node = {
        id: newId,
        type: tpl.kind,
        position: { x: source.position.x, y: source.position.y + srcH + 64 },
        style: { width: tpl.defaultSize.width, height: tpl.defaultSize.height },
        data: { ...structuredClone(tpl.defaultData), ...(extraData || {}) },
        ...(source.parentId ? { parentId: source.parentId, extent: 'parent' as const } : {}),
        selected: true,
      }

      setNodes((nds) =>
        sortParentNodesFirst([
          ...nds.map((n) => ({ ...n, selected: false })),
          created,
        ]),
      )
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setEdges((eds) =>
            addEdge(
              {
                id: `e-${sourceNodeId}-${newId}`,
                source: sourceNodeId,
                target: newId,
                sourceHandle: 'bottom',
                targetHandle: 'top',
                type: 'plannerEdge',
                animated: true,
                markerEnd: { type: MarkerType.ArrowClosed, color: tpl.accent },
                data: { pathType: defaultEdgeCurve, color: tpl.accent, label: '' },
              },
              eds,
            ),
          )
        })
      })
      setSelectedNodeId(newId)
    },
    [pushHistory, setNodes, setEdges, defaultEdgeCurve],
  )

  const handleSpawnMindmapBranch = useCallback(
    (sourceNodeId: string) => {
      const source = nodesRef.current.find((n) => n.id === sourceNodeId)
      if (!source) return
      const existingOut = edgesRef.current.filter((e) => e.source === sourceNodeId).length
      const angle = (existingOut * 0.9) - 0.6
      const offsetX = Math.round(Math.cos(angle) * 290)
      const offsetY = Math.round(Math.sin(angle) * 160)

      pushHistory()
      const newId = nextNodeId()
      const created: Node = {
        id: newId,
        type: 'flowNode',
        position: { x: source.position.x + offsetX, y: source.position.y + offsetY },
        style: { width: 190, height: 88 },
        data: {
          variant: 'process',
          label: `Branch ${existingOut + 1}`,
          subtitle: 'Mind-map sub-topic',
          status: 'todo',
          accent: '#6366f1',
        },
        selected: true,
      }

      setNodes((nds) =>
        sortParentNodesFirst([
          ...nds.map((n) => ({ ...n, selected: false })),
          created,
        ]),
      )
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setEdges((eds) =>
            addEdge(
              {
                id: `e-${sourceNodeId}-${newId}`,
                source: sourceNodeId,
                target: newId,
                sourceHandle: offsetX >= 0 ? 'right' : 'left',
                targetHandle: offsetX >= 0 ? 'left' : 'right',
                type: 'plannerEdge',
                animated: true,
                markerEnd: { type: MarkerType.ArrowClosed, color: '#6366f1' },
                data: { pathType: 'bezier', color: '#6366f1', label: 'Branch' },
              },
              eds,
            ),
          )
        })
      })
      setSelectedNodeId(newId)
    },
    [pushHistory, setNodes, setEdges],
  )

  // Edge editor handlers
  const handleUpdateEdge = useCallback(
    (edgeId: string, patch: { data?: Record<string, any>; animated?: boolean }) => {
      setEdges((eds) =>
        eds.map((e) =>
          e.id === edgeId
            ? {
                ...e,
                ...(patch.animated !== undefined ? { animated: patch.animated } : {}),
                ...(patch.data ? { data: patch.data } : {}),
                markerEnd: {
                  type: MarkerType.ArrowClosed,
                  color: (patch.data?.color as string) || (e.data?.color as string) || '#00f0ff',
                },
              }
            : e,
        ),
      )
    },
    [setEdges],
  )

  const handleDeleteEdge = useCallback(
    (edgeId: string) => {
      pushHistory()
      setEdges((eds) => eds.filter((e) => e.id !== edgeId))
      if (selectedEdgeId === edgeId) setSelectedEdgeId(null)
    },
    [pushHistory, setEdges, selectedEdgeId],
  )

  // Drag-and-drop handlers on Canvas
  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
  }, [])

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      if (!isEditing) return
      const raw = e.dataTransfer.getData('application/toggledawn-planner-tool')
      if (!raw) return
      try {
        const item = JSON.parse(raw) as ToolPaletteItem
        const pos = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY })
        spawnToolItem(item, {
          x: pos.x - item.defaultSize.width / 2,
          y: pos.y - item.defaultSize.height / 2,
        })
      } catch {
        // Ignore invalid drag payload
      }
    },
    [isEditing, rf, spawnToolItem],
  )

  // Auto-Layout algorithm (clean topological layered placement for top-level nodes)
  const handleAutoLayout = useCallback(() => {
    if (nodesRef.current.length === 0) return
    pushHistory()

    const topNodes = nodesRef.current.filter((n) => !n.parentId)
    const adj = new Map<string, string[]>()
    const inDeg = new Map<string, number>()

    topNodes.forEach((n) => {
      adj.set(n.id, [])
      inDeg.set(n.id, 0)
    })

    edgesRef.current.forEach((e) => {
      if (adj.has(e.source) && inDeg.has(e.target)) {
        adj.get(e.source)!.push(e.target)
        inDeg.set(e.target, (inDeg.get(e.target) || 0) + 1)
      }
    })

    const levels = new Map<string, number>()
    const queue = topNodes.filter((n) => (inDeg.get(n.id) || 0) === 0).map((n) => n.id)
    if (queue.length === 0 && topNodes[0]) queue.push(topNodes[0].id)

    queue.forEach((id) => levels.set(id, 0))
    let head = 0
    while (head < queue.length) {
      const cur = queue[head++]
      const curLvl = levels.get(cur) || 0
      for (const nxt of adj.get(cur) || []) {
        if (!levels.has(nxt) || (levels.get(nxt) || 0) < curLvl + 1) {
          levels.set(nxt, curLvl + 1)
          queue.push(nxt)
        }
      }
    }

    topNodes.forEach((n, idx) => {
      if (!levels.has(n.id)) levels.set(n.id, idx)
    })

    const byLevel = new Map<number, Node[]>()
    topNodes.forEach((n) => {
      const lvl = levels.get(n.id) || 0
      if (!byLevel.has(lvl)) byLevel.set(lvl, [])
      byLevel.get(lvl)!.push(n)
    })

    const positioned = new Map<string, { x: number; y: number }>()
    let currentY = 60
    Array.from(byLevel.keys())
      .sort((a, b) => a - b)
      .forEach((lvl) => {
        const row = byLevel.get(lvl) || []
        const totalWidth = row.reduce((acc, n) => acc + Number(n.style?.width || 220) + 40, -40)
        let curX = Math.max(40, 420 - totalWidth / 2)
        let maxH = 0
        row.forEach((n) => {
          const w = Number(n.style?.width || 220)
          const h = Number(n.style?.height || 130)
          positioned.set(n.id, { x: curX, y: currentY })
          curX += w + 48
          if (h > maxH) maxH = h
        })
        currentY += maxH + 75
      })

    setNodes((nds) =>
      sortParentNodesFirst(
        nds.map((n) => (positioned.has(n.id) ? { ...n, position: positioned.get(n.id)! } : n)),
      ),
    )

    window.setTimeout(() => rf.fitView({ padding: 0.18, duration: 350 }), 60)
  }, [pushHistory, setNodes, rf])

  // Apply Starter Template
  const handleApplyTemplate = useCallback(
    (templateId: StarterTemplateId) => {
      if (
        nodesRef.current.length > 0 &&
        !confirm('Insert starter template onto this board? (Existing nodes remain)')
      ) {
        return
      }
      pushHistory()
      const tpl = buildStarterTemplate(templateId)
      const suffix = Date.now().toString(36)
      const idMap = new Map<string, string>()
      tpl.nodes.forEach((n) => idMap.set(n.id, `${n.id}-${suffix}`))

      const offsetY = nodesRef.current.length > 0 ? 180 : 0
      const newNodes: Node[] = tpl.nodes.map((n) => ({
        ...n,
        id: idMap.get(n.id)!,
        parentId: n.parentId ? idMap.get(n.parentId) : undefined,
        position: n.parentId ? n.position : { x: n.position.x, y: n.position.y + offsetY },
      }))
      const newEdges: Edge[] = tpl.edges.map((e) => ({
        ...e,
        id: `${e.id}-${suffix}`,
        source: idMap.get(e.source) || e.source,
        target: idMap.get(e.target) || e.target,
        markerEnd: { type: MarkerType.ArrowClosed, color: (e.data?.color as string) || '#00f0ff' },
      }))

      setNodes((nds) => sortParentNodesFirst([...nds, ...newNodes]))
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setEdges((eds) => [...eds, ...newEdges])
          window.setTimeout(() => rf.fitView({ padding: 0.15, duration: 350 }), 40)
        })
      })
    },
    [pushHistory, setNodes, setEdges, rf],
  )

  // Keyboard shortcuts (Ctrl+Z Undo, Ctrl+Y / Ctrl+Shift+Z Redo, Ctrl+D Duplicate)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      if (inInput) return

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) handleRedo()
        else handleUndo()
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        handleRedo()
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd' && selectedNodeId) {
        e.preventDefault()
        handleDuplicateNode(selectedNodeId)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleUndo, handleRedo, handleDuplicateNode, selectedNodeId])

  // Save Draft / Publish
  const getSavePayload = useCallback((): PlannerSavePayload => {
    const viewport = rf.getViewport()
    const richContent = textToLexicalJson(richTextMarkdown)
    return {
      nodes: nodesRef.current,
      edges: edgesRef.current,
      viewport,
      planTypes: detectPlanTypesFromCanvas(nodesRef.current, edgesRef.current, richContent),
      richContent,
    }
  }, [rf, richTextMarkdown])

  const handleSave = async (action: 'draft' | 'publish') => {
    setSaving(true)
    setSaveNotice(null)
    try {
      const payloadData = getSavePayload()
      if (action === 'draft' && onDraft) {
        await onDraft(payloadData)
        setSaveNotice('Saved as Draft')
      } else if (action === 'publish' && onPublish) {
        await onPublish(payloadData)
        setSaveNotice('Published!')
      } else if (onSave) {
        await onSave(payloadData)
        setSaveNotice('Saved!')
      }
      window.setTimeout(() => setSaveNotice(null), 2500)
    } catch (err) {
      console.error('Save failed:', err)
      alert('Failed to save planner. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const handleCancel = () => {
    if (mode !== 'preview' && (nodes.length > 0 || edges.length > 0 || richTextMarkdown.trim())) {
      if (!confirm('Cancel and discard unsaved changes? (Nothing will be saved as draft)')) return
    }
    router.back()
  }

  const handleEditTopClick = () => {
    if (mode === 'preview') {
      router.push(`/planners/${plannerSlug || plannerId}/edit`)
      return
    }
    // User requirement: Clicking Edit opens multi-step popup form to edit planner info!
    if (onOpenEditModal) {
      onOpenEditModal()
    }
  }

  const cycleBgStyle = () => {
    const order: CanvasBackgroundStyle[] = ['dots', 'lines', 'cross', 'none']
    const next = order[(order.indexOf(bgStyle) + 1) % order.length]
    setBgStyle(next)
  }

  const contextValue = useMemo(
    () => ({
      isEditing,
      isGoogleConnected: metadata.isGoogleConnected,
      hasCalendarScope: Boolean(metadata.hasCalendarScope),
      onUpdateNodeData: handleUpdateNodeData,
      onDeleteNode: handleDeleteNode,
      onDuplicateNode: handleDuplicateNode,
      onFocusInspector: handleFocusInspector,
      onAppendConnectedNode: handleAppendConnectedNode,
      onSpawnMindmapBranch: handleSpawnMindmapBranch,
      onDetachFromParent: (nodeId: string) => handleAttachToSubFlow(nodeId, null),
    }),
    [
      isEditing,
      metadata.isGoogleConnected,
      metadata.hasCalendarScope,
      handleUpdateNodeData,
      handleDeleteNode,
      handleDuplicateNode,
      handleFocusInspector,
      handleAppendConnectedNode,
      handleSpawnMindmapBranch,
      handleAttachToSubFlow,
    ],
  )

  return (
    <div className="fixed inset-0 z-[60] bg-slate-50 dark:bg-[#060e1a] flex flex-col" style={{ height: '100dvh' }}>
      {/* ═══ TOP WALL — Strictly 5 small action buttons ═══ */}
      <header className="flex items-center justify-between px-2 py-1 bg-white/95 dark:bg-[#060e1a]/95 border-b border-slate-200 dark:border-[#00f0ff]/20 shrink-0 z-30 shadow-sm dark:shadow-none">
        <div className="flex items-center gap-2 min-w-0">
          {mode === 'preview' ? (
            <button
              type="button"
              onClick={() => router.push('/planners')}
              className="p-1 rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 hover:text-sky-700 dark:hover:text-[#00f0ff]"
              title="Back to Planners"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          ) : null}
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: metadata.color || '#0284c7' }}
          />
          <span className="font-hud text-[10px] sm:text-xs uppercase tracking-wider text-slate-900 dark:text-slate-200 font-bold truncate max-w-[140px] sm:max-w-xs">
            {metadata.title || 'New Planner'}
          </span>
          {saveNotice && (
            <span className="hidden sm:inline font-data text-[9px] px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-500/20 border border-emerald-300 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300">
              {saveNotice}
            </span>
          )}
        </div>

        {/* The 5 Top Wall Buttons */}
        <div className="flex items-center gap-1 shrink-0">
          <ToolBtn
            icon={Pencil}
            label="Edit Planner Info (Multi-step Form)"
            onClick={handleEditTopClick}
            color="text-sky-700 dark:text-[#00f0ff] hover:text-sky-900 dark:hover:text-white"
          />
          <ToolBtn
            icon={X}
            label="Cancel (Discard without saving draft)"
            onClick={handleCancel}
            color="text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
          />
          <ToolBtn
            icon={Eye}
            label="Preview (Payload Live Preview)"
            onClick={() => setPreviewOpen(true)}
            active={previewOpen}
          />
          <ToolBtn
            icon={Save}
            label="Save Draft"
            onClick={() => handleSave('draft')}
            disabled={saving || mode === 'preview'}
            color="text-amber-700 dark:text-amber-300 hover:text-amber-900 dark:hover:text-amber-200"
          />
          <ToolBtn
            icon={Upload}
            label="Publish Planner"
            onClick={() => handleSave('publish')}
            disabled={saving || mode === 'preview'}
            color="text-emerald-700 dark:text-emerald-400 hover:text-emerald-900 dark:hover:text-emerald-300"
          />
        </div>
      </header>

      {/* ═══ MAIN BODY: LEFT WALL + CANVAS + RIGHT WALL ═══ */}
      <div className="flex-1 flex relative overflow-hidden min-h-0">
        {/* LEFT TOOL PALETTE */}
        <PlannerSidebarLeft
          isEditing={isEditing}
          interactionMode={interactionMode}
          onToggleInteractionMode={setInteractionMode}
          onAddToolNode={(item) => spawnToolItem(item)}
          onAutoLayout={handleAutoLayout}
          onApplyTemplate={handleApplyTemplate}
        />

        {/* XYFLOW CANVAS */}
        <div
          ref={wrapperRef}
          className="flex-1 relative min-w-0 h-full"
          onDragOver={onDragOver}
          onDrop={onDrop}
        >
          <PlannerNodeContext.Provider value={contextValue}>
            <ReactFlow
              nodes={nodes}
              edges={edges}
              onNodesChange={isEditing ? onNodesChange : undefined}
              onEdgesChange={isEditing ? onEdgesChange : undefined}
              onConnect={isEditing ? onConnect : undefined}
              onReconnect={isEditing ? onReconnect : undefined}
              onMove={(_e, vp) => setZoomPercent(Math.round(vp.zoom * 100))}
              nodeTypes={PLANNER_NODE_TYPES}
              edgeTypes={edgeTypes}
              connectionMode={ConnectionMode.Loose}
              defaultEdgeOptions={{
                type: 'plannerEdge',
                animated: true,
                markerEnd: { type: MarkerType.ArrowClosed, color: isLight ? '#0284c7' : '#00f0ff' },
                data: { pathType: defaultEdgeCurve, color: '', label: '' },
              }}
              defaultViewport={initialViewport}
              fitView={initialNodes.length > 0}
              snapToGrid={snapToGrid}
              snapGrid={[16, 16]}
              panOnDrag={interactionMode === 'pan' ? true : [1, 2]}
              selectionOnDrag={isEditing && interactionMode === 'select'}
              selectionMode={SelectionMode.Partial}
              nodesDraggable={isEditing}
              nodesConnectable={isEditing}
              elementsSelectable={mode !== 'preview'}
              deleteKeyCode={isEditing ? ['Backspace', 'Delete'] : []}
              style={{ background: isLight ? '#f8fafc' : '#060e1a' }}
            >
              {bgStyle !== 'none' && (
                <Background
                  variant={
                    bgStyle === 'lines'
                      ? BackgroundVariant.Lines
                      : bgStyle === 'cross'
                        ? BackgroundVariant.Cross
                        : BackgroundVariant.Dots
                  }
                  gap={20}
                  size={bgStyle === 'dots' ? 1.2 : 1}
                  color={
                    isLight
                      ? bgStyle === 'dots'
                        ? '#cbd5e1'
                        : '#0284c720'
                      : bgStyle === 'dots'
                        ? '#ffffff18'
                        : '#00f0ff10'
                  }
                />
              )}
              {showMinimap && (
                <MiniMap
                  pannable
                  zoomable
                  nodeStrokeColor={(n) => (n.data?.accent as string) || (isLight ? '#0284c7' : '#00f0ff')}
                  nodeColor={(n) =>
                    n.type === 'subFlowNode' ? 'rgba(168,85,247,0.22)' : isLight ? '#e2e8f0' : '#0a1628'
                  }
                  maskColor={isLight ? 'rgba(241,245,249,0.72)' : 'rgba(3,8,18,0.8)'}
                  style={{
                    background: isLight ? '#ffffff' : '#081222',
                    border: isLight ? '1px solid rgba(148,163,184,0.45)' : '1px solid rgba(0,240,255,0.25)',
                    borderRadius: 10,
                  }}
                />
              )}
            </ReactFlow>
          </PlannerNodeContext.Provider>

          {/* Subtle Empty Hint */}
          {nodes.length === 0 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
              <div className="max-w-xs text-center p-4 rounded-2xl bg-white/90 dark:bg-[#081529]/75 border border-slate-200 dark:border-[#00f0ff]/20 backdrop-blur-sm shadow-lg dark:shadow-none">
                <p className="font-hud text-xs uppercase tracking-wider text-sky-700 dark:text-[#00f0ff] mb-1">
                  Tactical Canvas Ready
                </p>
                <p className="font-body text-xs text-slate-600 dark:text-slate-400">
                  Drag or click tools from the left panel (Flowchart steps, Sub-Flows, Rich Text, Google Tasks, Calendar, Clock, Media, Maps), or pick a Starter Template.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT INSPECTOR SIDEBAR */}
        <PlannerInspectorRight
          isOpen={inspectorOpen}
          onToggleOpen={() => setInspectorOpen((v) => !v)}
          isEditing={isEditing}
          selectedNode={selectedNode}
          selectedEdge={selectedEdge}
          allNodes={nodes}
          isGoogleConnected={metadata.isGoogleConnected}
          hasCalendarScope={Boolean(metadata.hasCalendarScope)}
          bgStyle={bgStyle}
          onChangeBgStyle={setBgStyle}
          snapToGrid={snapToGrid}
          onToggleSnapToGrid={() => setSnapToGrid((v) => !v)}
          defaultEdgeCurve={defaultEdgeCurve}
          onChangeDefaultEdgeCurve={setDefaultEdgeCurve}
          planTypes={detectedPlanTypes}
          richTextMarkdown={richTextMarkdown}
          onChangeRichTextMarkdown={setRichTextMarkdown}
          onUpdateNodeData={handleUpdateNodeData}
          onDeleteNode={handleDeleteNode}
          onDuplicateNode={handleDuplicateNode}
          onAttachToSubFlow={handleAttachToSubFlow}
          onAppendConnectedNode={handleAppendConnectedNode}
          onSpawnMindmapBranch={handleSpawnMindmapBranch}
          onUpdateEdge={handleUpdateEdge}
          onDeleteEdge={handleDeleteEdge}
          onOpenMetadataModal={handleEditTopClick}
        />
      </div>

      {/* Preview Rich Document bar when in preview route */}
      {mode === 'preview' && richTextMarkdown.trim() && (
        <div className="max-h-36 overflow-y-auto bg-white dark:bg-[#081222] border-t border-slate-200 dark:border-white/10 px-4 py-2.5 shrink-0">
          <div className="font-hud text-[9px] uppercase tracking-wider text-sky-700 dark:text-[#00f0ff] mb-1">
            Rich Document Notes
          </div>
          <div className="font-body text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
            {richTextMarkdown}
          </div>
        </div>
      )}

      {/* ═══ BOTTOM WALL TOOLBAR ═══ */}
      <footer className="flex items-center justify-between gap-2 px-2 py-1 bg-white/95 dark:bg-[#060e1a]/95 border-t border-slate-200 dark:border-white/10 shrink-0 z-30">
        <div className="flex items-center gap-1 overflow-x-auto">
          {mode !== 'preview' && (
            <>
              <ToolBtn
                icon={Undo2}
                label="Undo (Ctrl+Z)"
                onClick={handleUndo}
                disabled={historyVersion >= 0 && pastRef.current.length === 0}
                size="w-6 h-6"
              />
              <ToolBtn
                icon={Redo2}
                label="Redo (Ctrl+Y)"
                onClick={handleRedo}
                disabled={historyVersion >= 0 && futureRef.current.length === 0}
                size="w-6 h-6"
              />
              <div className="w-px h-4 bg-slate-300 dark:bg-white/10 mx-0.5" />
            </>
          )}
          <ToolBtn
            icon={ZoomOut}
            label="Zoom Out"
            onClick={() => rf.zoomOut({ duration: 200 })}
            size="w-6 h-6"
          />
          <span className="font-data text-[9px] text-slate-600 dark:text-slate-400 px-1 min-w-[34px] text-center">
            {zoomPercent}%
          </span>
          <ToolBtn
            icon={ZoomIn}
            label="Zoom In"
            onClick={() => rf.zoomIn({ duration: 200 })}
            size="w-6 h-6"
          />
          <ToolBtn
            icon={Maximize2}
            label="Fit View"
            onClick={() => rf.fitView({ padding: 0.15, duration: 250 })}
            size="w-6 h-6"
          />

          {mode !== 'preview' && (
            <>
              <div className="w-px h-4 bg-slate-300 dark:bg-white/10 mx-0.5" />
              <ToolBtn
                icon={isCanvasLocked ? Lock : Unlock}
                label={isCanvasLocked ? 'Unlock Canvas' : 'Lock Canvas'}
                onClick={() => setIsCanvasLocked((v) => !v)}
                active={isCanvasLocked}
                size="w-6 h-6"
              />
              <ToolBtn
                icon={Grid3X3}
                label={`Snap to Grid (${snapToGrid ? 'On' : 'Off'}) · Cycle BG`}
                onClick={cycleBgStyle}
                active={snapToGrid}
                size="w-6 h-6"
              />
            </>
          )}

          <ToolBtn
            icon={MapIcon}
            label="Toggle MiniMap"
            onClick={() => setShowMinimap((v) => !v)}
            active={showMinimap}
            size="w-6 h-6"
          />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden md:flex items-center gap-1">
            {detectedPlanTypes.slice(0, 4).map((pt) => (
              <span
                key={pt}
                className="px-1.5 py-0.5 rounded bg-sky-100 dark:bg-[#00f0ff]/10 border border-sky-300 dark:border-[#00f0ff]/25 font-data text-[8px] uppercase text-sky-700 dark:text-[#00f0ff]"
              >
                {pt}
              </span>
            ))}
            {detectedPlanTypes.length > 4 && (
              <span className="font-data text-[8px] text-slate-500 dark:text-slate-400">
                +{detectedPlanTypes.length - 4}
              </span>
            )}
          </div>

          <span className="font-data text-[9px] text-slate-600 dark:text-slate-400">
            {nodes.length}N · {edges.length}E
          </span>
          {saving && (
            <span className="font-data text-[9px] text-amber-600 dark:text-amber-400 animate-pulse">Saving...</span>
          )}
        </div>
      </footer>

      {/* PREVIEW MODAL (Non-Admin & Admin Live Preview) */}
      <PlannerPreviewModal
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        plannerId={plannerId}
        plannerSlug={plannerSlug}
        metadata={metadata}
        nodes={nodes}
        edges={edges}
        planTypes={detectedPlanTypes}
        richTextMarkdown={richTextMarkdown}
      />
    </div>
  )
}

export const PlannerCanvas: React.FC<PlannerCanvasProps> = (props) => {
  return (
    <ReactFlowProvider>
      <PlannerCanvasInner {...props} />
    </ReactFlowProvider>
  )
}
