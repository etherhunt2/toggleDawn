'use client'

import React, { createContext, useContext, useState } from 'react'
import {
    Handle,
    Position,
    NodeResizer,
    NodeToolbar,
    type NodeProps,
    type NodeTypes,
} from '@xyflow/react'
import {
    Type,
    CheckSquare,
    Square,
    Image as ImageIcon,
    Calendar,
    Clock,
    MapPin,
    GitBranch,
    Copy,
    Trash2,
    SlidersHorizontal,
    Plus,
    Flag,
    Play,
    Diamond,
    Box,
    StickyNote,
    Target,
    Rocket,
    Flame,
    Cpu,
    Brain,
    Star,
    Zap,
    Compass,
    BookOpen,
    Code,
    Shield,
    Award,
    Layers,
    CheckCircle2,
    Sparkles,
    Unlink,
    ExternalLink,
    Network,
} from 'lucide-react'
import type { PlannerCanvasCallbacks, PlannerNodeKind, PlannerTaskItem, ClockSlotItem } from './plannerTypes'
import { useResolvedMediaUrl } from '@/utilities/b2Media'

// ─── Node Context ───────────────────────────────────────────────

const defaultCallbacks: PlannerCanvasCallbacks = {
    isEditing: true,
    isGoogleConnected: false,
    hasCalendarScope: false,
    onUpdateNodeData: () => { },
    onDeleteNode: () => { },
    onDuplicateNode: () => { },
    onFocusInspector: () => { },
    onAppendConnectedNode: () => { },
    onSpawnMindmapBranch: () => { },
    onDetachFromParent: () => { },
}

export const PlannerNodeContext = createContext<PlannerCanvasCallbacks>(defaultCallbacks)

export function usePlannerNodeContext() {
    return useContext(PlannerNodeContext)
}

// ─── Lucide Tactical Icon Lookup ────────────────────────────────

export const TACTICAL_ICONS: Record<string, React.ComponentType<{ className?: string; style?: React.CSSProperties }>> = {
    Target,
    Rocket,
    Flame,
    Cpu,
    Brain,
    Star,
    Zap,
    Compass,
    BookOpen,
    Code,
    Shield,
    Award,
    Layers,
    CheckCircle2,
    Flag,
    Sparkles,
    MapPin,
    GitBranch,
    Calendar,
    Clock,
}

export const TACTICAL_ICON_NAMES = Object.keys(TACTICAL_ICONS)

// ─── Shared Handles, Resizer, Toolbar ───────────────────────────

const handleClass =
    '!w-2.5 !h-2.5 !bg-white dark:!bg-[#060e1a] !border-2 !border-sky-600 dark:!border-[#00f0ff] hover:!bg-sky-500 dark:hover:!bg-[#00f0ff] hover:!scale-125 transition-all'

interface NodeShellProps {
    id: string
    selected?: boolean
    parentId?: string
    minWidth?: number
    minHeight?: number
    accent?: string
    className?: string
    showQuickBranch?: boolean
    children: React.ReactNode
}

const NodeShell: React.FC<NodeShellProps> = ({
    id,
    selected,
    parentId,
    minWidth = 140,
    minHeight = 70,
    accent = '#0ea5e9',
    className = '',
    showQuickBranch = true,
    children,
}) => {
    const ctx = usePlannerNodeContext()

    return (
        <div
            className={`relative w-full h-full rounded-xl transition-shadow shadow-md dark:shadow-[0_4px_16px_rgba(0,0,0,0.45)] ${className}`}
            style={
                selected
                    ? {
                        boxShadow: `0 0 0 1.5px ${accent}, 0 0 18px ${accent}33`,
                    }
                    : undefined
            }
        >
            <NodeResizer
                isVisible={Boolean(selected && ctx.isEditing)}
                minWidth={minWidth}
                minHeight={minHeight}
                lineClassName="!border-sky-500/70 dark:!border-[#00f0ff]/60"
                handleClassName="!w-2.5 !h-2.5 !bg-sky-600 dark:!bg-[#00f0ff] !border !border-white dark:!border-[#060e1a] !rounded-sm"
            />

            {ctx.isEditing && (
                <NodeToolbar isVisible={Boolean(selected)} position={Position.Top} offset={8}>
                    <div className="nodrag flex items-center gap-0.5 px-1.5 py-1 rounded-lg bg-white/95 dark:bg-[#061124]/95 border border-slate-300 dark:border-[#00f0ff]/30 shadow-lg dark:shadow-[0_8px_24px_rgba(0,0,0,0.85)] backdrop-blur-md">
                        <button
                            type="button"
                            onClick={() => ctx.onFocusInspector(id)}
                            title="Edit Properties"
                            className="p-1 rounded hover:bg-sky-100 dark:hover:bg-[#00f0ff]/15 text-slate-600 dark:text-slate-300 hover:text-sky-700 dark:hover:text-[#00f0ff] transition-colors"
                        >
                            <SlidersHorizontal className="w-3 h-3" />
                        </button>
                        {showQuickBranch && (
                            <button
                                type="button"
                                onClick={() => ctx.onAppendConnectedNode(id, 'flowNode')}
                                title="Add Connected Step Below"
                                className="p-1 rounded hover:bg-emerald-100 dark:hover:bg-emerald-500/15 text-slate-600 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors"
                            >
                                <Plus className="w-3 h-3" />
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => ctx.onDuplicateNode(id)}
                            title="Duplicate Node"
                            className="p-1 rounded hover:bg-slate-200 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
                        >
                            <Copy className="w-3 h-3" />
                        </button>
                        {parentId && (
                            <button
                                type="button"
                                onClick={() => ctx.onDetachFromParent(id)}
                                title="Detach from Sub-Flow"
                                className="p-1 rounded hover:bg-purple-100 dark:hover:bg-purple-500/15 text-purple-700 dark:text-purple-300 hover:text-purple-900 dark:hover:text-purple-200 transition-colors"
                            >
                                <Unlink className="w-3 h-3" />
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => ctx.onDeleteNode(id)}
                            title="Delete Node"
                            className="p-1 rounded hover:bg-rose-100 dark:hover:bg-rose-500/20 text-slate-600 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-400 transition-colors"
                        >
                            <Trash2 className="w-3 h-3" />
                        </button>
                    </div>
                </NodeToolbar>
            )}

            {/* Paired target+source handles on all 4 sides so edges connect reliably in both initial strict render & loose mode */}
            <Handle id="top" type="target" position={Position.Top} className="!opacity-0 !pointer-events-none" isConnectable={ctx.isEditing} />
            <Handle id="top" type="source" position={Position.Top} className={handleClass} isConnectable={ctx.isEditing} />

            <Handle id="right" type="target" position={Position.Right} className="!opacity-0 !pointer-events-none" isConnectable={ctx.isEditing} />
            <Handle id="right" type="source" position={Position.Right} className={handleClass} isConnectable={ctx.isEditing} />

            <Handle id="bottom" type="target" position={Position.Bottom} className="!opacity-0 !pointer-events-none" isConnectable={ctx.isEditing} />
            <Handle id="bottom" type="source" position={Position.Bottom} className={handleClass} isConnectable={ctx.isEditing} />

            <Handle id="left" type="target" position={Position.Left} className="!opacity-0 !pointer-events-none" isConnectable={ctx.isEditing} />
            <Handle id="left" type="source" position={Position.Left} className={handleClass} isConnectable={ctx.isEditing} />

            {children}
        </div>
    )
}

// ─── 1. Flowchart Node (Start / Process / Decision / Milestone) ─

const FlowNodeComponent: React.FC<NodeProps> = ({ id, data, selected, parentId }) => {
    const ctx = usePlannerNodeContext()
    const variant = (data?.variant as string) || 'process'
    const accent = (data?.accent as string) || '#0ea5e9'
    const status = (data?.status as string) || 'todo'

    const VariantIcon =
        variant === 'start'
            ? Play
            : variant === 'decision'
                ? Diamond
                : variant === 'milestone'
                    ? Flag
                    : Box

    const statusBadge =
        status === 'done'
            ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/40'
            : status === 'active'
                ? 'bg-sky-100 text-sky-800 border-sky-300 dark:bg-[#00f0ff]/15 dark:text-[#00f0ff] dark:border-[#00f0ff]/40'
                : 'bg-slate-200 text-slate-600 border-slate-300 dark:bg-slate-700/40 dark:text-slate-400 dark:border-white/10'

    return (
        <NodeShell
            id={id}
            selected={selected}
            parentId={parentId}
            minWidth={165}
            minHeight={72}
            accent={accent}
            className={`bg-white/95 dark:bg-[#091528]/95 border border-slate-300 dark:border-white/15 p-2.5 flex flex-col justify-between ${variant === 'start'
                ? '!rounded-full px-4'
                : variant === 'decision'
                    ? 'border-dashed'
                    : ''
                }`}
        >
            <div
                className="w-full h-full flex flex-col justify-between cursor-pointer"
                style={{ borderColor: `${accent}55` }}
                onDoubleClick={() => ctx.isEditing && ctx.onFocusInspector(id)}
            >
                <div className="flex items-center justify-between gap-1.5 mb-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                        <VariantIcon className="w-3.5 h-3.5 shrink-0" style={{ color: accent }} />
                        <span className="font-hud text-[9px] uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                            {variant}
                        </span>
                    </div>
                    <span className={`font-data text-[8px] px-1.5 py-0.5 rounded border uppercase shrink-0 ${statusBadge}`}>
                        {status}
                    </span>
                </div>
                <div className="font-hud text-xs font-bold text-slate-900 dark:text-slate-100 leading-snug break-words">
                    {(data?.label as string) || 'Action Step'}
                </div>
                {data?.subtitle ? (
                    <div className="font-body text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 line-clamp-2">
                        {String(data.subtitle)}
                    </div>
                ) : null}
            </div>
        </NodeShell>
    )
}

// ─── 2. Sub-Flow Group Container Node ───────────────────────────

const SubFlowNodeComponent: React.FC<NodeProps> = ({ id, data, selected, parentId }) => {
    const ctx = usePlannerNodeContext()
    const accent = (data?.accent as string) || '#a855f7'

    return (
        <NodeShell
            id={id}
            selected={selected}
            parentId={parentId}
            minWidth={260}
            minHeight={180}
            accent={accent}
            className="bg-slate-100/75 dark:bg-[#0d1226]/60 backdrop-blur-[2px] border-2 border-dashed border-purple-400/70 dark:border-purple-500/40"
        >
            <div
                className="w-full h-full rounded-xl flex flex-col"
                style={{ borderColor: `${accent}66` }}
                onDoubleClick={() => ctx.isEditing && ctx.onFocusInspector(id)}
            >
                <div
                    className="flex items-center justify-between gap-2 px-3 py-1.5 border-b rounded-t-xl"
                    style={{
                        borderColor: `${accent}30`,
                        backgroundColor: `${accent}14`,
                    }}
                >
                    <div className="flex items-center gap-1.5 min-w-0">
                        <GitBranch className="w-3.5 h-3.5 shrink-0" style={{ color: accent }} />
                        <span className="font-hud text-[10px] uppercase tracking-wider font-bold text-slate-800 dark:text-slate-200 truncate">
                            {(data?.label as string) || 'Sub-Flow Group'}
                        </span>
                    </div>
                    <span className="font-data text-[8px] text-slate-500 dark:text-slate-400 shrink-0">
                        {String(data?.subtitle || 'Group Container')}
                    </span>
                </div>
                <div className="flex-1 p-2 pointer-events-none" />
            </div>
        </NodeShell>
    )
}

// ─── 3. Rich Text Editor Node ───────────────────────────────────

function renderFormattedLine(line: string, index: number) {
    if (!line.trim()) return <div key={index} className="h-2" />
    if (line.startsWith('# ')) {
        return (
            <h4 key={index} className="font-hud text-xs font-bold text-sky-700 dark:text-[#00f0ff] mb-1">
                {line.slice(2)}
            </h4>
        )
    }
    if (line.startsWith('> ')) {
        return (
            <blockquote key={index} className="border-l-2 border-sky-500 dark:border-[#00f0ff]/60 pl-2 text-[11px] italic text-slate-600 dark:text-slate-300 my-1">
                {line.slice(2)}
            </blockquote>
        )
    }
    if (line.startsWith('- [x] ') || line.startsWith('- [ ] ')) {
        const checked = line.startsWith('- [x] ')
        return (
            <div key={index} className="flex items-center gap-1.5 text-[11px] my-0.5">
                <span className={checked ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'}>{checked ? '☑' : '☐'}</span>
                <span className={checked ? 'line-through text-slate-500' : 'text-slate-800 dark:text-slate-200'}>{line.slice(6)}</span>
            </div>
        )
    }
    if (line.startsWith('- ')) {
        return (
            <div key={index} className="flex items-start gap-1.5 text-[11px] text-slate-800 dark:text-slate-200 my-0.5">
                <span className="text-sky-600 dark:text-[#00f0ff]">•</span>
                <span>{line.slice(2)}</span>
            </div>
        )
    }

    // Inline **bold**, *italic*, `code`
    const parts = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g)
    return (
        <p key={index} className="font-body text-[11px] text-slate-800 dark:text-slate-200 leading-relaxed">
            {parts.map((part, pIdx) => {
                if (part.startsWith('**') && part.endsWith('**')) {
                    return <strong key={pIdx} className="font-bold text-slate-900 dark:text-white">{part.slice(2, -2)}</strong>
                }
                if (part.startsWith('*') && part.endsWith('*')) {
                    return <em key={pIdx} className="italic text-slate-600 dark:text-slate-300">{part.slice(1, -1)}</em>
                }
                if (part.startsWith('`') && part.endsWith('`')) {
                    return (
                        <code key={pIdx} className="px-1 py-0.5 rounded bg-slate-100 dark:bg-black/50 border border-slate-300 dark:border-white/10 font-data text-[10px] text-emerald-700 dark:text-[#00ff9d]">
                            {part.slice(1, -1)}
                        </code>
                    )
                }
                return <React.Fragment key={pIdx}>{part}</React.Fragment>
            })}
        </p>
    )
}

const TextNodeComponent: React.FC<NodeProps> = ({ id, data, selected, parentId }) => {
    const ctx = usePlannerNodeContext()
    const [inlineEdit, setInlineEdit] = useState(false)
    const accent = (data?.accent as string) || '#0ea5e9'
    const content = (data?.content as string) || ''

    return (
        <NodeShell
            id={id}
            selected={selected}
            parentId={parentId}
            minWidth={190}
            minHeight={110}
            accent={accent}
            className="bg-white/95 dark:bg-[#081426]/95 border border-sky-400/70 dark:border-[#00f0ff]/35 p-3 flex flex-col overflow-hidden"
        >
            <div className="flex items-center justify-between gap-2 mb-2 pb-1.5 border-b border-slate-200 dark:border-white/10 shrink-0">
                <div className="flex items-center gap-1.5 min-w-0">
                    <Type className="w-3.5 h-3.5 text-sky-600 dark:text-[#00f0ff] shrink-0" />
                    <span className="font-hud text-[9px] uppercase tracking-wider text-sky-700 dark:text-[#00f0ff] truncate">
                        {(data?.title as string) || 'Rich Text'}
                    </span>
                </div>
                {ctx.isEditing && (
                    <button
                        type="button"
                        onClick={() => setInlineEdit((v) => !v)}
                        className="nodrag font-data text-[8px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/5 hover:bg-sky-100 dark:hover:bg-[#00f0ff]/15 text-slate-700 dark:text-slate-300 hover:text-sky-700 dark:hover:text-[#00f0ff]"
                    >
                        {inlineEdit ? 'Done' : 'Edit'}
                    </button>
                )}
            </div>

            {inlineEdit && ctx.isEditing ? (
                <textarea
                    value={content}
                    onChange={(e) => ctx.onUpdateNodeData(id, { content: e.target.value })}
                    placeholder="**Heading**\n- Bullet item\n- [ ] Checklist"
                    className="nodrag nowheel flex-1 w-full bg-slate-50 dark:bg-black/50 border border-sky-300 dark:border-[#00f0ff]/30 rounded-lg p-2 text-[11px] font-body text-slate-900 dark:text-slate-100 outline-none resize-none"
                    autoFocus
                />
            ) : (
                <div
                    className="flex-1 overflow-y-auto hud-scroll pr-1 cursor-text"
                    onDoubleClick={() => ctx.isEditing && setInlineEdit(true)}
                >
                    {content ? (
                        content.split('\n').map((line, i) => renderFormattedLine(line, i))
                    ) : (
                        <p className="font-data text-[10px] text-slate-500 italic">Double-click or use Inspector to write...</p>
                    )}
                </div>
            )}
        </NodeShell>
    )
}

// ─── 4. Sticky Note Node ────────────────────────────────────────

const StickyNodeComponent: React.FC<NodeProps> = ({ id, data, selected, parentId }) => {
    const ctx = usePlannerNodeContext()
    const accent = (data?.accent as string) || '#d97706'

    return (
        <NodeShell
            id={id}
            selected={selected}
            parentId={parentId}
            minWidth={150}
            minHeight={100}
            accent={accent}
            className="bg-amber-50/95 dark:bg-[#09121e]/95 p-3 flex flex-col border border-amber-300 dark:border-amber-500/40"
        >
            <div
                className="w-full h-full flex flex-col rounded-lg"
                style={{ backgroundColor: `${accent}14`, borderColor: `${accent}45` }}
            >
                <div className="flex items-center gap-1.5 mb-1.5">
                    <StickyNote className="w-3 h-3 shrink-0" style={{ color: accent }} />
                    <span className="font-hud text-[9px] uppercase tracking-wider font-bold truncate" style={{ color: accent }}>
                        {(data?.label as string) || 'Sticky Note'}
                    </span>
                </div>
                {ctx.isEditing ? (
                    <textarea
                        value={(data?.content as string) || ''}
                        onChange={(e) => ctx.onUpdateNodeData(id, { content: e.target.value })}
                        placeholder="Quick idea..."
                        className="nodrag nowheel flex-1 w-full bg-transparent text-[11px] font-body text-slate-900 dark:text-slate-100 placeholder:text-slate-500 outline-none resize-none leading-relaxed"
                    />
                ) : (
                    <p className="font-body text-[11px] text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                        {(data?.content as string) || ''}
                    </p>
                )}
            </div>
        </NodeShell>
    )
}

// ─── 5. Google Tasks / Checklist Node ───────────────────────────

const TaskNodeComponent: React.FC<NodeProps> = ({ id, data, selected, parentId }) => {
    const ctx = usePlannerNodeContext()
    const [quickText, setQuickText] = useState('')
    const accent = (data?.accent as string) || '#10b981'
    const tasks: PlannerTaskItem[] = Array.isArray(data?.tasks) ? data.tasks : []
    const mode = (data?.mode as string) || 'local'

    const toggleTask = async (task: PlannerTaskItem) => {
        if (!ctx.isEditing) return
        const nextDone = !task.done
        const nextTasks = tasks.map((t) => (t.id === task.id ? { ...t, done: nextDone } : t))
        ctx.onUpdateNodeData(id, { tasks: nextTasks })

        // If linked to a real Google Task, sync status immediately
        if (task.googleTaskId && task.googleListId && ctx.isGoogleConnected) {
            try {
                await fetch(`/api/google-tasks/tasks/${encodeURIComponent(task.googleTaskId)}`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body: JSON.stringify({
                        listId: task.googleListId,
                        status: nextDone ? 'completed' : 'needsAction',
                    }),
                })
            } catch {
                // Optimistic update already applied in node data
            }
        }
    }

    const addQuickTask = () => {
        const trimmed = quickText.trim()
        if (!trimmed) return
        const next: PlannerTaskItem = {
            id: `task-${Date.now()}`,
            text: trimmed,
            done: false,
        }
        ctx.onUpdateNodeData(id, { tasks: [...tasks, next] })
        setQuickText('')
    }

    const completedCount = tasks.filter((t) => t.done).length

    return (
        <NodeShell
            id={id}
            selected={selected}
            parentId={parentId}
            minWidth={200}
            minHeight={130}
            accent={accent}
            className="bg-white/95 dark:bg-[#081524]/95 border border-emerald-400/70 dark:border-emerald-500/35 p-3 flex flex-col overflow-hidden"
        >
            <div className="flex items-center justify-between gap-2 mb-2 pb-1.5 border-b border-slate-200 dark:border-white/10 shrink-0">
                <div className="flex items-center gap-1.5 min-w-0">
                    <CheckSquare className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="font-hud text-[9px] uppercase tracking-wider text-emerald-700 dark:text-emerald-300 truncate">
                        {(data?.title as string) || 'Tasks'}
                    </span>
                </div>
                <span className="font-data text-[8px] px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300 shrink-0">
                    {mode === 'google' || mode === 'single-google' ? 'Google' : 'Checklist'} · {completedCount}/{tasks.length}
                </span>
            </div>

            <div className="flex-1 overflow-y-auto hud-scroll space-y-1.5 pr-1">
                {tasks.length === 0 ? (
                    <p className="font-data text-[10px] text-slate-500 italic">
                        Open Inspector to pick a Google Task List or add tasks.
                    </p>
                ) : (
                    tasks.map((task) => (
                        <button
                            key={task.id}
                            type="button"
                            onClick={() => toggleTask(task)}
                            className="nodrag w-full flex items-start gap-2 text-left group py-0.5"
                        >
                            {task.done ? (
                                <CheckSquare className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                            ) : (
                                <Square className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 shrink-0 mt-0.5" />
                            )}
                            <span
                                className={`font-body text-[11px] leading-snug break-words ${task.done ? 'text-slate-400 dark:text-slate-500 line-through' : 'text-slate-800 dark:text-slate-200'
                                    }`}
                            >
                                {task.text}
                            </span>
                        </button>
                    ))
                )}
            </div>

            {ctx.isEditing && mode !== 'single-google' && (
                <div className="nodrag flex items-center gap-1 mt-2 pt-1.5 border-t border-slate-200 dark:border-white/5 shrink-0">
                    <input
                        type="text"
                        value={quickText}
                        onChange={(e) => setQuickText(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                e.preventDefault()
                                addQuickTask()
                            }
                        }}
                        placeholder="+ Add item..."
                        className="flex-1 bg-slate-50 dark:bg-black/40 border border-slate-300 dark:border-white/10 rounded px-2 py-1 text-[10px] font-body text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-600 outline-none focus:border-emerald-500 dark:focus:border-emerald-500/40"
                    />
                    <button
                        type="button"
                        onClick={addQuickTask}
                        className="p-1 rounded bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-200 dark:hover:bg-emerald-500/30"
                    >
                        <Plus className="w-3 h-3" />
                    </button>
                </div>
            )}
        </NodeShell>
    )
}

// ─── 6. Google Calendar / Date Node ─────────────────────────────

const CalendarNodeComponent: React.FC<NodeProps> = ({ id, data, selected, parentId }) => {
    const ctx = usePlannerNodeContext()
    const accent = (data?.accent as string) || '#f43f5e'
    const dateStr = (data?.date as string) || new Date().toISOString().slice(0, 10)
    const parsed = new Date(`${dateStr}T00:00:00`)
    const valid = !isNaN(parsed.getTime())

    return (
        <NodeShell
            id={id}
            selected={selected}
            parentId={parentId}
            minWidth={185}
            minHeight={135}
            accent={accent}
            className="bg-white/95 dark:bg-[#0a1426]/95 border border-rose-400/70 dark:border-rose-500/35 p-3 flex flex-col justify-between overflow-hidden"
        >
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200 dark:border-white/10">
                <div className="flex items-center gap-1.5 min-w-0">
                    <Calendar className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                    <span className="font-hud text-[9px] uppercase tracking-wider text-rose-700 dark:text-rose-300 truncate">
                        {(data?.title as string) || 'Calendar'}
                    </span>
                </div>
                <span className="font-data text-[8px] text-rose-600 dark:text-rose-300/70 shrink-0">
                    {data?.source === 'google' ? 'GCal Sync' : 'Date'}
                </span>
            </div>

            <div className="flex items-center gap-3 my-2">
                <div className="w-12 h-12 rounded-xl bg-rose-100 dark:bg-rose-500/15 border border-rose-300 dark:border-rose-500/35 flex flex-col items-center justify-center shrink-0">
                    <span className="font-hud text-[8px] uppercase text-rose-700 dark:text-rose-300">
                        {valid ? parsed.toLocaleDateString('en-US', { month: 'short' }) : '---'}
                    </span>
                    <span className="font-data text-lg font-bold text-rose-900 dark:text-white leading-none">
                        {valid ? parsed.getDate() : '--'}
                    </span>
                </div>
                <div className="min-w-0 flex-1">
                    <div className="font-data text-[10px] text-slate-500 dark:text-slate-400">
                        {valid ? parsed.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric' }) : dateStr}
                    </div>
                    <div className="font-body text-xs text-slate-900 dark:text-slate-100 font-semibold truncate mt-0.5">
                        {(data?.eventSummary as string) || 'Scheduled milestone'}
                    </div>
                    {data?.eventTime ? (
                        <div className="font-data text-[9px] text-rose-600 dark:text-rose-300 mt-0.5">{String(data.eventTime)}</div>
                    ) : null}
                </div>
            </div>

            {ctx.isEditing && (
                <input
                    type="date"
                    value={dateStr}
                    onChange={(e) => ctx.onUpdateNodeData(id, { date: e.target.value })}
                    className="nodrag w-full px-2 py-1 rounded bg-slate-50 dark:bg-black/40 border border-slate-300 dark:border-white/10 text-[10px] font-data text-slate-800 dark:text-slate-200 outline-none focus:border-rose-500 dark:focus:border-rose-500/50"
                />
            )}
        </NodeShell>
    )
}

// ─── 7. Day Clock & Timeblock Node ──────────────────────────────

const ClockNodeComponent: React.FC<NodeProps> = ({ id, data, selected, parentId }) => {
    const accent = (data?.accent as string) || '#f97316'
    const timeStr = (data?.time as string) || '09:00'
    const [hRaw, mRaw] = timeStr.split(':').map((v) => parseInt(v, 10) || 0)
    const hourAngle = ((hRaw % 12) + mRaw / 60) * 30
    const minuteAngle = mRaw * 6
    const slots: ClockSlotItem[] = Array.isArray(data?.slots) ? data.slots : []

    return (
        <NodeShell
            id={id}
            selected={selected}
            parentId={parentId}
            minWidth={195}
            minHeight={145}
            accent={accent}
            className="bg-white/95 dark:bg-[#0a1426]/95 border border-orange-400/70 dark:border-orange-500/35 p-3 flex flex-col overflow-hidden"
        >
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200 dark:border-white/10 shrink-0">
                <div className="flex items-center gap-1.5 min-w-0">
                    <Clock className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400 shrink-0" />
                    <span className="font-hud text-[9px] uppercase tracking-wider text-orange-700 dark:text-orange-300 truncate">
                        {(data?.title as string) || 'Day Clock'}
                    </span>
                </div>
                <span className="font-data text-[10px] font-bold text-orange-700 dark:text-orange-300 shrink-0">
                    {timeStr}{data?.endTime ? `–${data.endTime}` : ''}
                </span>
            </div>

            <div className="flex items-center gap-3 mt-2 flex-1 min-h-0">
                {/* Compact SVG Analog Clock */}
                <svg viewBox="0 0 64 64" className="w-14 h-14 shrink-0">
                    <circle cx="32" cy="32" r="28" fill="var(--td-chart-node-fill)" stroke="#f97316" strokeWidth="1.5" strokeOpacity="0.6" />
                    {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
                        <line
                            key={deg}
                            x1="32"
                            y1="7"
                            x2="32"
                            y2="10"
                            stroke="#ea580c"
                            strokeOpacity="0.6"
                            strokeWidth="1"
                            transform={`rotate(${deg} 32 32)`}
                        />
                    ))}
                    <line
                        x1="32"
                        y1="32"
                        x2="32"
                        y2="16"
                        stroke="var(--td-heading)"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        transform={`rotate(${hourAngle} 32 32)`}
                    />
                    <line
                        x1="32"
                        y1="32"
                        x2="32"
                        y2="11"
                        stroke="#f97316"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        transform={`rotate(${minuteAngle} 32 32)`}
                    />
                    <circle cx="32" cy="32" r="2.5" fill="#f97316" />
                </svg>

                {/* Time blocks list */}
                <div className="flex-1 min-w-0 max-h-full overflow-y-auto hud-scroll space-y-1">
                    {slots.length === 0 ? (
                        <p className="font-data text-[9px] text-slate-500 dark:text-slate-400">Add blocks in Inspector</p>
                    ) : (
                        slots.slice(0, 4).map((slot) => (
                            <div
                                key={slot.id}
                                className="px-1.5 py-1 rounded bg-orange-50 dark:bg-orange-500/10 border border-orange-200 dark:border-orange-500/20 flex items-center justify-between gap-1"
                            >
                                <span className="font-data text-[8px] text-orange-700 dark:text-orange-300 shrink-0">{slot.time}</span>
                                <span className="font-body text-[10px] text-slate-800 dark:text-slate-200 truncate">{slot.label}</span>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </NodeShell>
    )
}

// ─── 8. Media Node (Image / Video / Audio / Embed) ─────────────

const MediaNodeComponent: React.FC<NodeProps> = ({ id, data, selected, parentId }) => {
    const accent = (data?.accent as string) || '#ec4899'
    const rawUrl = (data?.url as string) || ''
    const b2Key = (data?.b2Key as string) || undefined
    const mediaType = (data?.mediaType as string) || 'image'
    const { resolvedUrl: url, isLoading: loadingMedia } = useResolvedMediaUrl(
        rawUrl || b2Key
            ? {
                  id: (data?.mediaId as number | string | undefined) ?? undefined,
                  src: rawUrl,
                  url: rawUrl,
                  b2Key,
                  mimeType: mediaType === 'video' ? 'video/*' : mediaType === 'audio' ? 'audio/*' : 'image/*',
              }
            : null,
        mediaType === 'image' ? 'uploads' : 'extra',
    )

    return (
        <NodeShell
            id={id}
            selected={selected}
            parentId={parentId}
            minWidth={170}
            minHeight={130}
            accent={accent}
            className="bg-white/95 dark:bg-[#0a1426]/95 border border-pink-400/70 dark:border-pink-500/35 p-2.5 flex flex-col overflow-hidden"
        >
            <div className="flex items-center justify-between gap-2 mb-1.5 shrink-0">
                <div className="flex items-center gap-1.5 min-w-0">
                    <ImageIcon className="w-3.5 h-3.5 text-pink-600 dark:text-pink-400 shrink-0" />
                    <span className="font-hud text-[9px] uppercase tracking-wider text-pink-700 dark:text-pink-300 truncate">
                        {(data?.title as string) || 'Media'}
                    </span>
                </div>
                <span className="font-data text-[8px] text-pink-600 dark:text-pink-400/70 uppercase shrink-0">{mediaType}</span>
            </div>

            <div className="flex-1 min-h-0 flex items-center justify-center rounded-lg bg-slate-100 dark:bg-black/40 border border-slate-200 dark:border-white/5 overflow-hidden">
                {loadingMedia ? (
                    <div className="w-full h-full animate-pulse bg-slate-200 dark:bg-white/10" />
                ) : url ? (
                    mediaType === 'video' ? (
                        <video src={url} controls className="nodrag w-full h-full object-contain" />
                    ) : mediaType === 'audio' ? (
                        <audio src={url} controls className="nodrag w-full px-2" />
                    ) : (
                        <img src={url} alt={(data?.caption as string) || 'Planner media'} className="w-full h-full object-cover" />
                    )
                ) : (
                    <div className="text-center p-2">
                        <ImageIcon className="w-5 h-5 text-pink-500/60 dark:text-pink-400/40 mx-auto mb-1" />
                        <span className="font-data text-[9px] text-pink-700/70 dark:text-pink-300/60">Upload or paste URL in Inspector</span>
                    </div>
                )}
            </div>

            {data?.caption ? (
                <p className="font-data text-[9px] text-slate-600 dark:text-slate-400 mt-1.5 truncate shrink-0">{String(data.caption)}</p>
            ) : null}
        </NodeShell>
    )
}

// ─── 9. Emoji / Tactical Icon Badge Node ────────────────────────

const EmojiNodeComponent: React.FC<NodeProps> = ({ id, data, selected, parentId }) => {
    const accent = (data?.accent as string) || '#eab308'
    const mode = (data?.mode as string) || 'emoji'
    const IconComp = TACTICAL_ICONS[(data?.iconName as string) || 'Target'] || Target

    return (
        <NodeShell
            id={id}
            selected={selected}
            parentId={parentId}
            minWidth={95}
            minHeight={85}
            accent={accent}
            className="bg-white/95 dark:bg-[#0a1426]/95 border border-yellow-400/70 dark:border-yellow-500/35 p-2.5 flex flex-col items-center justify-center text-center"
        >
            {mode === 'icon' ? (
                <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center border"
                    style={{ backgroundColor: `${accent}18`, borderColor: `${accent}45` }}
                >
                    <IconComp className="w-6 h-6" style={{ color: accent }} />
                </div>
            ) : (
                <span className="text-3xl leading-none select-none">{(data?.emoji as string) || '🎯'}</span>
            )}
            {data?.label ? (
                <span className="font-hud text-[9px] uppercase tracking-wider text-slate-700 dark:text-slate-300 mt-1.5 truncate max-w-full">
                    {String(data.label)}
                </span>
            ) : null}
        </NodeShell>
    )
}

// ─── 10. Dual-Mode Map Node (Geographic Map / Mind-Map Hub) ────

const MapNodeComponent: React.FC<NodeProps> = ({ id, data, selected, parentId }) => {
    const ctx = usePlannerNodeContext()
    const accent = (data?.accent as string) || '#6366f1'
    const mapMode = (data?.mapMode as string) || 'location'
    const lat = Number(data?.lat ?? 28.6139)
    const lng = Number(data?.lng ?? 77.209)
    const delta = 0.04
    const osmUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${lng - delta}%2C${lat - delta}%2C${lng + delta}%2C${lat + delta}&layer=mapnik&marker=${lat}%2C${lng}`
    const externalMapUrl = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=13/${lat}/${lng}`

    return (
        <NodeShell
            id={id}
            selected={selected}
            parentId={parentId}
            minWidth={200}
            minHeight={150}
            accent={accent}
            className="bg-white/95 dark:bg-[#091426]/95 border border-indigo-400/70 dark:border-indigo-500/35 p-2.5 flex flex-col overflow-hidden"
        >
            <div className="flex items-center justify-between gap-2 mb-1.5 shrink-0">
                <div className="flex items-center gap-1.5 min-w-0">
                    {mapMode === 'mindmap' ? (
                        <Network className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    ) : (
                        <MapPin className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    )}
                    <span className="font-hud text-[9px] uppercase tracking-wider text-indigo-700 dark:text-indigo-300 truncate">
                        {mapMode === 'mindmap'
                            ? (data?.centralTopic as string) || 'Mind-Map Hub'
                            : (data?.location as string) || 'Location Map'}
                    </span>
                </div>
                {mapMode === 'location' ? (
                    <a
                        href={externalMapUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="nodrag text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-300"
                        title="Open in OpenStreetMap"
                    >
                        <ExternalLink className="w-3 h-3" />
                    </a>
                ) : null}
            </div>

            {mapMode === 'mindmap' ? (
                <div className="flex-1 flex flex-col justify-between gap-2 p-2 rounded-lg bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/20">
                    <div className="flex flex-wrap gap-1">
                        {(Array.isArray(data?.branches) ? data.branches : []).map((b: string, i: number) => (
                            <span
                                key={i}
                                className="px-2 py-0.5 rounded-full bg-white dark:bg-black/40 border border-indigo-300 dark:border-indigo-400/30 font-data text-[9px] text-indigo-800 dark:text-indigo-200"
                            >
                                {b}
                            </span>
                        ))}
                    </div>
                    {ctx.isEditing && (
                        <button
                            type="button"
                            onClick={() => ctx.onSpawnMindmapBranch(id)}
                            className="nodrag w-full py-1.5 rounded-lg bg-indigo-100 dark:bg-indigo-500/25 hover:bg-indigo-200 dark:hover:bg-indigo-500/40 border border-indigo-300 dark:border-indigo-400/40 text-indigo-800 dark:text-indigo-200 font-hud text-[9px] uppercase tracking-wider flex items-center justify-center gap-1"
                        >
                            <Plus className="w-3 h-3" /> Spawn Connected Branch
                        </button>
                    )}
                </div>
            ) : (
                <div className="flex-1 min-h-0 rounded-lg overflow-hidden border border-slate-200 dark:border-white/10 relative bg-slate-100 dark:bg-[#060e1a]">
                    <iframe
                        title={`Map ${id}`}
                        src={osmUrl}
                        className="nodrag nowheel w-full h-full border-0 dark:invert-[.9] dark:hue-rotate-180 dark:contrast-90"
                        loading="lazy"
                    />
                    <div className="pointer-events-none absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-white/90 dark:bg-black/75 border border-slate-300 dark:border-transparent text-[8px] font-data text-indigo-700 dark:text-indigo-300">
                        {lat.toFixed(3)}, {lng.toFixed(3)}
                    </div>
                </div>
            )}
        </NodeShell>
    )
}

export const PLANNER_NODE_TYPES: NodeTypes = {
    flowNode: FlowNodeComponent,
    subFlowNode: SubFlowNodeComponent,
    textNode: TextNodeComponent,
    stickyNode: StickyNodeComponent,
    taskNode: TaskNodeComponent,
    calendarNode: CalendarNodeComponent,
    clockNode: ClockNodeComponent,
    mediaNode: MediaNodeComponent,
    emojiNode: EmojiNodeComponent,
    mapNode: MapNodeComponent,
}

export const NODE_KIND_ICON: Record<PlannerNodeKind, React.ComponentType<{ className?: string }>> = {
    flowNode: Box,
    subFlowNode: GitBranch,
    stickyNode: StickyNote,
    textNode: Type,
    taskNode: CheckSquare,
    calendarNode: Calendar,
    clockNode: Clock,
    mediaNode: ImageIcon,
    emojiNode: Star,
    mapNode: MapPin,
}
