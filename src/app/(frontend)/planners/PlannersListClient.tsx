'use client'

import React, { useState, useMemo } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  Plus,
  Pencil,
  Trash2,
  Eye,
  Layers,
  Network,
  ListChecks,
  AlignLeft,
  Edit3,
  Calendar,
  CheckSquare,
  Image,
  Smile,
  MapPin,
  Clock,
  GitBranch,
  Search,
  FolderKanban,
  Target,
} from 'lucide-react'

// ─── Types ──────────────────────────────────────────────────────

interface PlannerItem {
  id: number
  title: string
  slug?: string | null
  description?: string | null
  planTypes?: string[] | null
  status: string
  color: string
  tags?: string[] | null
  category?: string[] | null
  sortOrder: number
  mission?: { id: number; title: string; slug?: string | null } | null
  project?: { id: number; title: string; slug?: string | null; color?: string | null } | null
  updatedAt: string
  createdAt: string
}

interface Props {
  planners: PlannerItem[]
  missions: Array<{ id: number; title: string; slug?: string | null }>
  projects: Array<{ id: number; title: string; slug?: string | null; color?: string | null }>
  isGoogleConnected: boolean
}

// ─── Constants ──────────────────────────────────────────────────

const PLAN_TYPE_ICONS: Record<string, React.ReactNode> = {
  flowchart: <Network className="w-2.5 h-2.5 text-sky-600 dark:text-[#00f0ff]" />,
  checklist: <ListChecks className="w-2.5 h-2.5 text-emerald-600 dark:text-emerald-400" />,
  outline: <AlignLeft className="w-2.5 h-2.5 text-blue-600 dark:text-blue-400" />,
  mindmap: <Network className="w-2.5 h-2.5 text-purple-600 dark:text-purple-400" />,
  richtext: <Edit3 className="w-2.5 h-2.5 text-amber-600 dark:text-amber-400" />,
  calendar: <Calendar className="w-2.5 h-2.5 text-rose-600 dark:text-rose-400" />,
  'google-tasks': <CheckSquare className="w-2.5 h-2.5 text-green-600 dark:text-green-400" />,
  media: <Image className="w-2.5 h-2.5 text-pink-600 dark:text-pink-400" />,
  emoji: <Smile className="w-2.5 h-2.5 text-amber-600 dark:text-yellow-400" />,
  map: <MapPin className="w-2.5 h-2.5 text-indigo-600 dark:text-indigo-400" />,
  clock: <Clock className="w-2.5 h-2.5 text-orange-600 dark:text-orange-400" />,
}

const STATUS_BADGES: Record<string, string> = {
  draft: 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40',
  published: 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/40',
  archived: 'bg-slate-200 text-slate-700 border-slate-300 dark:bg-slate-500/20 dark:text-slate-400 dark:border-slate-500/40',
}

function getRelativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime()
  const minutes = Math.floor(diff / 60000)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

// ─── Component ──────────────────────────────────────────────────

export const PlannersListClient: React.FC<Props> = ({
  planners,
  missions,
  projects,
}) => {
  const router = useRouter()
  const [searchQuery, setSearchQuery] = useState('')
  const [filterStatus, setFilterStatus] = useState<string>('all')
  const [filterProject, setFilterProject] = useState<string>('all')
  const [filterMission, setFilterMission] = useState<string>('all')
  const [deletingId, setDeletingId] = useState<number | null>(null)

  const filtered = useMemo(() => {
    return planners.filter((p) => {
      if (searchQuery) {
        const q = searchQuery.toLowerCase()
        const matches =
          p.title.toLowerCase().includes(q) ||
          p.description?.toLowerCase().includes(q) ||
          p.tags?.some((t) => t.toLowerCase().includes(q))
        if (!matches) return false
      }
      if (filterStatus !== 'all' && p.status !== filterStatus) return false
      if (filterProject !== 'all' && String(p.project?.id) !== filterProject) return false
      if (filterMission !== 'all' && String(p.mission?.id) !== filterMission) return false
      return true
    })
  }, [planners, searchQuery, filterStatus, filterProject, filterMission])

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this planner permanently?')) return
    setDeletingId(id)
    try {
      const res = await fetch(`/api/planners/${id}`, { method: 'DELETE', credentials: 'include' })
      if (res.ok) router.refresh()
      else alert('Failed to delete.')
    } catch {
      alert('Network error.')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="hud-bg min-h-screen text-slate-900 dark:text-slate-100 font-body">
      <div className="scanline-overlay" />
      <div className="relative z-10 max-w-5xl mx-auto px-3 sm:px-6 pt-6 sm:pt-8 pb-32 sm:pb-36">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-white/85 border border-slate-200 hover:border-sky-400 hover:bg-sky-50 dark:bg-white/5 dark:border-white/10 dark:hover:border-[#00f0ff]/30 dark:hover:bg-white/10 transition-all group"
          >
            <ArrowLeft className="w-4 h-4 text-slate-600 group-hover:text-sky-700 dark:text-slate-400 dark:group-hover:text-[#00f0ff] transition-colors" />
            <span className="font-hud text-[10px] uppercase tracking-wider text-slate-700 group-hover:text-sky-700 dark:text-slate-400 dark:group-hover:text-[#00f0ff] transition-colors font-semibold">
              Operations
            </span>
          </Link>
          <Link
            href="/planners/create"
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl font-hud text-[10px] uppercase tracking-wider text-white dark:text-[#060e1a] bg-sky-600 hover:bg-sky-700 dark:bg-[#00f0ff] dark:hover:bg-[#00f0ff]/90 border border-sky-700 dark:border-[#00f0ff] transition-all shadow-sm dark:shadow-[0_0_15px_rgba(0,240,255,0.3)] font-bold"
          >
            <Plus className="w-3.5 h-3.5" /> Create Planner
          </Link>
        </div>

        {/* Title */}
        <div className="hud-card p-5 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-sky-100 border border-sky-300 dark:bg-[#00f0ff]/10 dark:border-[#00f0ff]/30 flex items-center justify-center">
              <GitBranch className="w-6 h-6 text-sky-700 dark:text-[#00f0ff]" />
            </div>
            <div>
              <h1 className="font-hud text-xl font-bold text-slate-900 dark:text-slate-100">Tactical Planners</h1>
              <p className="font-data text-[10px] text-slate-600 dark:text-slate-400 mt-0.5">
                {planners.length} planner{planners.length !== 1 ? 's' : ''} across all missions & projects
              </p>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="hud-card p-3 mb-6">
          <div className="flex flex-wrap gap-2">
            <div className="flex-1 min-w-[180px]">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search planners..."
                  className="hud-input w-full pl-8 pr-3 py-2 rounded-lg font-body text-xs outline-none"
                />
              </div>
            </div>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="hud-input px-2.5 py-2 rounded-lg font-data text-[10px] outline-none"
            >
              <option value="all">All Status</option>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>
            <select
              value={filterProject}
              onChange={(e) => setFilterProject(e.target.value)}
              className="hud-input px-2.5 py-2 rounded-lg font-data text-[10px] outline-none"
            >
              <option value="all">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={String(p.id)}>{p.title}</option>
              ))}
            </select>
            <select
              value={filterMission}
              onChange={(e) => setFilterMission(e.target.value)}
              className="hud-input px-2.5 py-2 rounded-lg font-data text-[10px] outline-none"
            >
              <option value="all">All Missions</option>
              {missions.map((m) => (
                <option key={m.id} value={String(m.id)}>{m.title}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Planner Grid */}
        {filtered.length === 0 ? (
          <div className="hud-card p-8 text-center">
            <GitBranch className="w-10 h-10 text-slate-400 dark:text-slate-600 mx-auto mb-3" />
            <p className="font-hud text-xs text-slate-700 dark:text-slate-400 mb-1 font-semibold">No planners found</p>
            <p className="font-data text-[10px] text-slate-500 mb-4">
              {planners.length > 0 ? 'Try adjusting your filters.' : 'Create your first planner to get started.'}
            </p>
            <Link
              href="/planners/create"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg font-hud text-[10px] uppercase tracking-wider text-sky-700 bg-sky-50 border border-sky-300 hover:bg-sky-100 dark:text-[#00f0ff] dark:bg-[#00f0ff]/10 dark:border-[#00f0ff]/30 dark:hover:bg-[#00f0ff]/20 transition-all font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Create Planner
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filtered.map((p) => (
              <div
                key={p.id}
                className="hud-card relative p-4 hover:border-sky-400 dark:hover:border-[#00f0ff]/30 transition-all group"
                style={{ borderLeftColor: p.color || '#0284c7', borderLeftWidth: '3px' }}
              >
                {/* Title */}
                <div className="flex items-start justify-between gap-2 mb-2">
                  <Link
                    href={`/planners/${p.slug || p.id}/edit`}
                    className="flex items-center gap-2 min-w-0 group/link"
                  >
                    <Layers className="w-3.5 h-3.5 text-sky-600 dark:text-[#00f0ff] shrink-0" />
                    <span className="font-hud text-[11px] text-slate-900 dark:text-slate-200 font-bold truncate group-hover/link:text-sky-700 dark:group-hover/link:text-[#00f0ff] transition-colors">
                      {p.title}
                    </span>
                  </Link>
                  <span className={`font-hud text-[7px] px-1.5 py-0.5 rounded border uppercase shrink-0 ${STATUS_BADGES[p.status] || STATUS_BADGES.draft}`}>
                    {p.status}
                  </span>
                </div>

                {/* Description */}
                {p.description && (
                  <p className="font-body text-[10px] text-slate-600 dark:text-slate-400 line-clamp-2 mb-2">{p.description}</p>
                )}

                {/* Plan types */}
                {p.planTypes && p.planTypes.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-2">
                    {p.planTypes.map((type) => (
                      <span key={type} className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 dark:bg-white/5 dark:border-white/10 text-[7px] font-data dark:text-slate-400 uppercase">
                        {PLAN_TYPE_ICONS[type]} {type}
                      </span>
                    ))}
                  </div>
                )}

                {/* Project / Mission badges */}
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {p.project && (
                    <Link
                      href={`/projects/${p.project.slug || p.project.id}`}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 hover:text-sky-700 dark:bg-white/5 dark:border-white/10 text-[8px] font-data dark:text-slate-400 dark:hover:text-[#00f0ff] transition-colors"
                    >
                      <FolderKanban className="w-2.5 h-2.5" style={{ color: p.project.color || '#0284c7' }} />
                      {p.project.title}
                    </Link>
                  )}
                  {p.mission && (
                    <Link
                      href={`/mission/${p.mission.slug || p.mission.id}`}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 hover:text-purple-700 dark:bg-white/5 dark:border-white/10 text-[8px] font-data dark:text-slate-400 dark:hover:text-purple-400 transition-colors"
                    >
                      <Target className="w-2.5 h-2.5 text-purple-600 dark:text-purple-400" />
                      {p.mission.title}
                    </Link>
                  )}
                </div>

                {/* Footer */}
                <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-white/5">
                  <span className="font-data text-[8px] text-slate-500">{getRelativeTime(p.updatedAt)}</span>
                  <div className="flex items-center gap-1">
                    <Link
                      href={`/planners/${p.slug || p.id}/preview`}
                      className="p-1 rounded hover:bg-emerald-100 text-slate-500 hover:text-emerald-700 dark:hover:bg-white/10 dark:text-slate-400 dark:hover:text-emerald-300 transition-all"
                      title="Preview Planner"
                    >
                      <Eye className="w-3 h-3" />
                    </Link>
                    <Link href={`/planners/${p.slug || p.id}/edit`} className="p-1 rounded hover:bg-sky-100 text-slate-500 hover:text-sky-700 dark:hover:bg-[#00f0ff]/10 dark:text-slate-400 dark:hover:text-[#00f0ff] transition-all" title="Edit Planner">
                      <Pencil className="w-3 h-3" />
                    </Link>
                    <button type="button" onClick={() => handleDelete(p.id)} disabled={deletingId === p.id} className="p-1 rounded hover:bg-rose-100 text-slate-500 hover:text-rose-700 dark:hover:bg-rose-500/10 dark:text-slate-400 dark:hover:text-rose-400 transition-all disabled:opacity-50 cursor-pointer">
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
