'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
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
} from 'lucide-react'

// ─── Types ──────────────────────────────────────────────────────

interface PlannerData {
  id: number
  title: string
  slug?: string | null
  description?: string | null
  planTypes?: string[] | null
  status: string
  color: string
  sortOrder: number
  tags?: string[] | null
  category?: string[] | null
  updatedAt: string
}

interface PlannerSectionProps {
  planners: PlannerData[]
  missionId?: number
  missionSlug?: string
  projectId?: number
  projectSlug?: string
  projectTitle?: string
  missionTitle?: string
}

// ─── Constants ──────────────────────────────────────────────────

const PLAN_TYPE_ICONS: Record<string, React.ReactNode> = {
  flowchart: <Network className="w-3 h-3 text-sky-600 dark:text-[#00f0ff]" />,
  checklist: <ListChecks className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />,
  outline: <AlignLeft className="w-3 h-3 text-blue-600 dark:text-blue-400" />,
  mindmap: <Network className="w-3 h-3 text-purple-600 dark:text-purple-400" />,
  richtext: <Edit3 className="w-3 h-3 text-amber-600 dark:text-amber-400" />,
  calendar: <Calendar className="w-3 h-3 text-rose-600 dark:text-rose-400" />,
  'google-tasks': <CheckSquare className="w-3 h-3 text-green-600 dark:text-green-400" />,
  media: <Image className="w-3 h-3 text-pink-600 dark:text-pink-400" />,
  emoji: <Smile className="w-3 h-3 text-yellow-600 dark:text-yellow-400" />,
  map: <MapPin className="w-3 h-3 text-indigo-600 dark:text-indigo-400" />,
  clock: <Clock className="w-3 h-3 text-orange-600 dark:text-orange-400" />,
}

const STATUS_BADGES: Record<string, string> = {
  draft: 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40',
  published: 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/40',
  archived: 'bg-slate-200 text-slate-600 border-slate-300 dark:bg-slate-500/20 dark:text-slate-400 dark:border-slate-500/40',
}

// ─── Helpers ────────────────────────────────────────────────────

function getRelativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime()
  const minutes = Math.floor(diff / 60000)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  })
}

// ─── Component ──────────────────────────────────────────────────

export const PlannerSection: React.FC<PlannerSectionProps> = ({
  planners,
  missionId,
  missionSlug,
  projectId,
  projectSlug,
}) => {
  const router = useRouter()
  const [deletingId, setDeletingId] = useState<number | null>(null)

  const createUrl = (() => {
    const params = new URLSearchParams()
    if (missionId) params.set('mission', String(missionId))
    if (projectId) params.set('project', String(projectId))
    const qs = params.toString()
    return `/planners/create${qs ? `?${qs}` : ''}`
  })()

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this planner? This action cannot be undone.')) return
    setDeletingId(id)
    try {
      const res = await fetch(`/api/planners/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      })
      if (res.ok) {
        router.refresh()
      } else {
        alert('Failed to delete planner.')
      }
    } catch {
      alert('Network error. Please try again.')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="hud-card p-4 sm:p-5 mb-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-1 h-4 bg-sky-600/70 dark:bg-[#00f0ff]/60 rounded-full" />
          <GitBranch className="w-3.5 h-3.5 text-sky-600 dark:text-[#00f0ff]" />
          <span className="font-hud text-[10px] uppercase tracking-[2px] text-slate-700 dark:text-slate-300 font-bold">
            Tactical Planners
          </span>
          <span className="font-data text-[9px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400">
            {planners.length}
          </span>
        </div>

        <Link
          href={createUrl}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg font-hud text-[9px] uppercase tracking-wider text-sky-700 dark:text-[#00f0ff] bg-sky-50 dark:bg-[#00f0ff]/10 hover:bg-sky-100 dark:hover:bg-[#00f0ff]/20 border border-sky-300 dark:border-[#00f0ff]/30 hover:border-sky-400 dark:hover:border-[#00f0ff]/50 transition-all group"
        >
          <Plus className="w-3 h-3 group-hover:rotate-90 transition-transform" />
          <span className="hidden sm:inline">Create Planner</span>
          <span className="sm:hidden">New</span>
        </Link>
      </div>

      {/* Planner Cards */}
      {planners.length === 0 ? (
        <div className="text-center py-8">
          <GitBranch className="w-8 h-8 text-slate-400 dark:text-slate-600 mx-auto mb-3" />
          <p className="font-data text-[11px] text-slate-500 mb-3">
            No tactical planners created yet. Plan your strategy with flow charts, checklists, and more.
          </p>
          <Link
            href={createUrl}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg font-hud text-[10px] uppercase tracking-wider text-sky-700 dark:text-[#00f0ff] bg-sky-50 dark:bg-[#00f0ff]/10 hover:bg-sky-100 dark:hover:bg-[#00f0ff]/20 border border-sky-300 dark:border-[#00f0ff]/30 transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            Create Your First Planner
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {planners.map((p) => (
            <div
              key={p.id}
              className="relative p-3.5 rounded-xl bg-slate-100/80 dark:bg-black/30 border border-slate-200 dark:border-white/5 hover:border-sky-400 dark:hover:border-[#00f0ff]/30 transition-all group"
              style={{ borderLeftColor: p.color || '#0284c7', borderLeftWidth: '3px' }}
            >
              {/* Title & Status */}
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Layers className="w-3.5 h-3.5 text-sky-600 dark:text-[#00f0ff] shrink-0" />
                  <span className="font-hud text-[11px] text-slate-800 dark:text-slate-200 font-bold truncate">
                    {p.title}
                  </span>
                </div>
                <span
                  className={`font-hud text-[7px] px-1.5 py-0.5 rounded border uppercase tracking-wider shrink-0 ${
                    STATUS_BADGES[p.status] || STATUS_BADGES.draft
                  }`}
                >
                  {p.status}
                </span>
              </div>

              {/* Description */}
              {p.description && (
                <p className="font-body text-[10px] text-slate-600 dark:text-slate-400 line-clamp-2 mb-2">
                  {p.description}
                </p>
              )}

              {/* Plan Type Badges */}
              {p.planTypes && p.planTypes.length > 0 && (
                <div className="flex flex-wrap gap-1 mb-2">
                  {p.planTypes.map((type) => (
                    <span
                      key={type}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-[7px] font-data text-slate-600 dark:text-slate-400 uppercase"
                    >
                      {PLAN_TYPE_ICONS[type] || <Layers className="w-2.5 h-2.5" />}
                      {type}
                    </span>
                  ))}
                </div>
              )}

              {/* Tags */}
              {p.tags && p.tags.length > 0 && (
                <div className="flex flex-wrap gap-1 mb-2">
                  {p.tags.slice(0, 4).map((tag) => (
                    <span
                      key={tag}
                      className="px-1.5 py-0.5 rounded bg-sky-50 dark:bg-[#00f0ff]/5 border border-sky-200 dark:border-[#00f0ff]/20 text-[7px] font-data text-sky-700 dark:text-[#00f0ff]/70"
                    >
                      #{tag}
                    </span>
                  ))}
                  {p.tags.length > 4 && (
                    <span className="text-[7px] font-data text-slate-500">
                      +{p.tags.length - 4}
                    </span>
                  )}
                </div>
              )}

              {/* Footer: Time + Actions */}
              <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-200 dark:border-white/5">
                <span className="font-data text-[8px] text-slate-500">
                  Updated {getRelativeTime(p.updatedAt)}
                </span>
                <div className="flex items-center gap-1.5">
                  <Link
                    href={`/planners/${p.slug || p.id}/preview`}
                    className="p-1.5 rounded-lg hover:bg-emerald-50 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-300 transition-all"
                    title="Preview Planner"
                  >
                    <Eye className="w-3 h-3" />
                  </Link>
                  <Link
                    href={`/planners/${p.slug || p.id}/edit`}
                    className="p-1.5 rounded-lg hover:bg-sky-50 dark:hover:bg-[#00f0ff]/10 text-slate-500 dark:text-slate-400 hover:text-sky-700 dark:hover:text-[#00f0ff] transition-all"
                    title="Edit Planner"
                  >
                    <Pencil className="w-3 h-3" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleDelete(p.id)}
                    disabled={deletingId === p.id}
                    className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-500/10 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-all disabled:opacity-50"
                    title="Delete Planner"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
