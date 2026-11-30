'use client'

import React, { useState, useEffect } from 'react'
import {
  X,
  ChevronRight,
  ChevronLeft,
  Sparkles,
  FolderKanban,
  Target,
  Tag,
  Calendar,
  CheckSquare,
  Pencil,
  Check,
} from 'lucide-react'

// ─── Types ──────────────────────────────────────────────────────

export interface PlannerFormData {
  title: string
  description: string
  missionId?: number
  projectId?: number
  category: string[]
  tags: string[]
  color: string
  isGoogleConnected: boolean
  hasCalendarScope?: boolean
}

interface CreatePlannerFormProps {
  isOpen: boolean
  mode?: 'create' | 'edit'
  initialData?: Partial<PlannerFormData>
  onClose: () => void
  onContinue: (formData: PlannerFormData) => void
  preSelectedMissionId?: number
  preSelectedProjectId?: number
  missions?: Array<{ id: number; title: string; slug?: string | null }>
  projects?: Array<{ id: number; title: string; slug?: string | null }>
  isGoogleConnected?: boolean
  hasCalendarScope?: boolean
  redirectPath?: string
}

// ─── Constants ──────────────────────────────────────────────────

const CATEGORIES = [
  { value: 'strategy', label: 'Strategy', emoji: '📊' },
  { value: 'sprint', label: 'Sprint Plan', emoji: '📋' },
  { value: 'roadmap', label: 'Roadmap', emoji: '🗺' },
  { value: 'brainstorm', label: 'Brainstorm', emoji: '🧠' },
  { value: 'study', label: 'Study Plan', emoji: '📚' },
  { value: 'habit', label: 'Workout / Habit', emoji: '💪' },
  { value: 'business', label: 'Business', emoji: '💼' },
  { value: 'goals', label: 'Goals', emoji: '🎯' },
  { value: 'general', label: 'General', emoji: '📝' },
]

const COLOR_SWATCHES = [
  '#00f0ff',
  '#00ff9d',
  '#a855f7',
  '#f59e0b',
  '#f43f5e',
  '#ec4899',
  '#6366f1',
]

// ─── Component ──────────────────────────────────────────────────

export const CreatePlannerForm: React.FC<CreatePlannerFormProps> = (props) => {
  if (!props.isOpen) return null
  return <CreatePlannerFormDialog {...props} />
}

const CreatePlannerFormDialog: React.FC<CreatePlannerFormProps> = ({
  mode = 'create',
  initialData,
  onClose,
  onContinue,
  preSelectedMissionId,
  preSelectedProjectId,
  missions = [],
  projects = [],
  isGoogleConnected = false,
  hasCalendarScope = false,
  redirectPath = '/planners/create',
}) => {
  const [step, setStep] = useState(1)
  const [title, setTitle] = useState(() => initialData?.title || '')
  const [description, setDescription] = useState(() => initialData?.description || '')
  const [color, setColor] = useState(() => initialData?.color || '#00f0ff')
  const [selectedMission, setSelectedMission] = useState<number | undefined>(() =>
    initialData?.missionId !== undefined ? initialData.missionId : preSelectedMissionId,
  )
  const [selectedProject, setSelectedProject] = useState<number | undefined>(() =>
    initialData?.projectId !== undefined ? initialData.projectId : preSelectedProjectId,
  )
  const [selectedCategories, setSelectedCategories] = useState<string[]>(() =>
    Array.isArray(initialData?.category) ? initialData.category : [],
  )
  const [tagInput, setTagInput] = useState('')
  const [tags, setTags] = useState<string[]>(() =>
    Array.isArray(initialData?.tags) ? initialData.tags : [],
  )

  // Close on Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const toggleCategory = (val: string) => {
    setSelectedCategories((prev) =>
      prev.includes(val) ? prev.filter((c) => c !== val) : [...prev, val],
    )
  }

  const addTag = () => {
    const trimmed = tagInput.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '')
    if (trimmed && !tags.includes(trimmed)) {
      setTags([...tags, trimmed])
    }
    setTagInput('')
  }

  const removeTag = (tag: string) => setTags(tags.filter((t) => t !== tag))

  const handleSubmit = () => {
    if (!title.trim()) return
    onContinue({
      title: title.trim(),
      description: description.trim(),
      missionId: selectedMission,
      projectId: selectedProject,
      category: selectedCategories,
      tags,
      color,
      isGoogleConnected,
      hasCalendarScope,
    })
  }

  const canProceedStep1 = title.trim().length > 0
  const googleAuthHref = `/api/auth/google?calendar=1&redirect=${encodeURIComponent(redirectPath)}`

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/45 dark:bg-black/75 backdrop-blur-sm p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="w-full max-w-lg bg-white dark:bg-[#060e1d]/98 border border-slate-200 dark:border-[#00f0ff]/30 rounded-2xl shadow-2xl dark:shadow-[0_20px_60px_rgba(0,0,0,0.9),0_0_30px_rgba(0,240,255,0.12)] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-transparent">
          <div className="flex items-center gap-2">
            {mode === 'edit' ? (
              <Pencil className="w-4 h-4 text-sky-600 dark:text-[#00f0ff]" />
            ) : (
              <Sparkles className="w-4 h-4 text-sky-600 dark:text-[#00f0ff]" />
            )}
            <span className="font-hud text-xs uppercase tracking-wider text-slate-900 dark:text-slate-100 font-bold">
              {mode === 'edit' ? 'Edit Planner Details' : 'Tactical Planner Setup'}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Clickable Step Indicators */}
            <div className="flex items-center gap-1">
              {[1, 2, 3].map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={!canProceedStep1 && s > 1}
                  onClick={() => canProceedStep1 && setStep(s)}
                  title={`Step ${s}`}
                  className={`w-5 h-5 rounded-full font-data text-[9px] flex items-center justify-center transition-all border ${
                    s === step
                      ? 'bg-sky-600 dark:bg-[#00f0ff] text-white dark:text-[#060e1a] border-sky-700 dark:border-[#00f0ff] font-bold shadow-sm dark:shadow-[0_0_8px_#00f0ff]'
                      : s < step || mode === 'edit'
                        ? 'bg-sky-100 dark:bg-[#00f0ff]/15 text-sky-700 dark:text-[#00f0ff] border-sky-300 dark:border-[#00f0ff]/40 hover:bg-sky-200 dark:hover:bg-[#00f0ff]/25'
                        : 'bg-slate-100 dark:bg-white/5 text-slate-400 dark:text-slate-500 border-slate-200 dark:border-white/10'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="px-4 sm:px-5 py-4 max-h-[65vh] overflow-y-auto hud-scroll">
          {/* ═══ STEP 1: Identity ═══ */}
          {step === 1 && (
            <div className="space-y-4">
              <p className="font-hud text-[10px] uppercase tracking-[2px] text-sky-700 dark:text-[#00f0ff]/80">
                Step 1 · Planner Identity
              </p>

              <div>
                <label className="font-data text-[10px] text-slate-600 dark:text-slate-400 uppercase tracking-wider block mb-1.5">
                  Title <span className="text-rose-500 dark:text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Enter planner title..."
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-black/45 border border-slate-300 dark:border-white/15 focus:border-sky-500 dark:focus:border-[#00f0ff]/60 text-slate-900 dark:text-slate-100 font-body text-sm placeholder:text-slate-400 dark:placeholder:text-slate-600 outline-none transition-all"
                  autoFocus
                />
              </div>

              <div>
                <label className="font-data text-[10px] text-slate-600 dark:text-slate-400 uppercase tracking-wider block mb-1.5">
                  Description
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Brief overview of this planner's purpose..."
                  rows={3}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-black/45 border border-slate-300 dark:border-white/15 focus:border-sky-500 dark:focus:border-[#00f0ff]/60 text-slate-900 dark:text-slate-100 font-body text-sm placeholder:text-slate-400 dark:placeholder:text-slate-600 outline-none transition-all resize-none"
                />
              </div>

              <div>
                <label className="font-data text-[10px] text-slate-600 dark:text-slate-400 uppercase tracking-wider block mb-1.5">
                  Card Accent Color
                </label>
                <div className="flex items-center gap-2">
                  {COLOR_SWATCHES.map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setColor(col)}
                      className={`w-6 h-6 rounded-full border transition-transform ${
                        color === col
                          ? 'scale-110 border-slate-900 dark:border-white ring-2 ring-sky-500/60 dark:ring-[#00f0ff]/60'
                          : 'border-slate-300 dark:border-white/25'
                      }`}
                      style={{ backgroundColor: col }}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ═══ STEP 2: Assignment & Classification ═══ */}
          {step === 2 && (
            <div className="space-y-4">
              <p className="font-hud text-[10px] uppercase tracking-[2px] text-sky-700 dark:text-[#00f0ff]/80">
                Step 2 · Assignment & Classification
              </p>

              {/* Optional Project / Mission Selectors */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-data text-[10px] text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                    <FolderKanban className="w-3 h-3" /> Project (Optional)
                    {preSelectedProjectId && selectedProject === preSelectedProjectId && (
                      <span className="text-sky-700 dark:text-[#00f0ff]">(auto)</span>
                    )}
                  </label>
                  <select
                    value={selectedProject || ''}
                    onChange={(e) =>
                      setSelectedProject(e.target.value ? Number(e.target.value) : undefined)
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-black/45 border border-slate-300 dark:border-white/15 focus:border-sky-500 dark:focus:border-[#00f0ff]/50 text-slate-800 dark:text-slate-200 font-body text-xs outline-none"
                  >
                    <option value="">None (Standalone)</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-data text-[10px] text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                    <Target className="w-3 h-3" /> Mission (Optional)
                    {preSelectedMissionId && selectedMission === preSelectedMissionId && (
                      <span className="text-sky-700 dark:text-[#00f0ff]">(auto)</span>
                    )}
                  </label>
                  <select
                    value={selectedMission || ''}
                    onChange={(e) =>
                      setSelectedMission(e.target.value ? Number(e.target.value) : undefined)
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-black/45 border border-slate-300 dark:border-white/15 focus:border-sky-500 dark:focus:border-[#00f0ff]/50 text-slate-800 dark:text-slate-200 font-body text-xs outline-none"
                  >
                    <option value="">None (Standalone)</option>
                    {missions.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Category Checkboxes */}
              <div>
                <label className="font-data text-[10px] text-slate-600 dark:text-slate-400 uppercase tracking-wider block mb-2">
                  Categories
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {CATEGORIES.map((cat) => {
                    const checked = selectedCategories.includes(cat.value)
                    return (
                      <button
                        key={cat.value}
                        type="button"
                        onClick={() => toggleCategory(cat.value)}
                        className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-left font-data text-[10px] transition-all border ${
                          checked
                            ? 'bg-sky-100 dark:bg-[#00f0ff]/15 border-sky-400 dark:border-[#00f0ff]/45 text-sky-800 dark:text-[#00f0ff]'
                            : 'bg-slate-50 dark:bg-black/35 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-white/25'
                        }`}
                      >
                        <span>{cat.emoji}</span>
                        <span className="truncate flex-1">{cat.label}</span>
                        {checked && <Check className="w-2.5 h-2.5 shrink-0" />}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Tags */}
              <div>
                <label className="font-data text-[10px] text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                  <Tag className="w-3 h-3" /> Tags
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        addTag()
                      }
                    }}
                    placeholder="Add tag & press Enter..."
                    className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-black/45 border border-slate-300 dark:border-white/15 focus:border-sky-500 dark:focus:border-[#00f0ff]/50 text-slate-800 dark:text-slate-200 font-body text-xs outline-none placeholder:text-slate-400 dark:placeholder:text-slate-600"
                  />
                  <button
                    type="button"
                    onClick={addTag}
                    className="px-3 py-2 rounded-xl bg-sky-100 dark:bg-[#00f0ff]/15 border border-sky-300 dark:border-[#00f0ff]/35 text-sky-700 dark:text-[#00f0ff] font-hud text-[10px] hover:bg-sky-200 dark:hover:bg-[#00f0ff]/25 transition-all"
                  >
                    Add
                  </button>
                </div>
                {tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-sky-100 dark:bg-[#00f0ff]/10 border border-sky-300 dark:border-[#00f0ff]/25 text-[9px] font-data text-sky-700 dark:text-[#00f0ff]"
                      >
                        #{tag}
                        <button
                          type="button"
                          onClick={() => removeTag(tag)}
                          className="hover:text-rose-600 dark:hover:text-rose-400"
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ═══ STEP 3: Google Integrations & Plan Type Notice ═══ */}
          {step === 3 && (
            <div className="space-y-4">
              <p className="font-hud text-[10px] uppercase tracking-[2px] text-sky-700 dark:text-[#00f0ff]/80">
                Step 3 · Google Calendar, Tasks & Canvas Mode
              </p>

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-black/35 border border-slate-200 dark:border-white/10 space-y-2.5">
                {/* Google Tasks Status */}
                <div
                  className={`flex items-center gap-3 p-3 rounded-lg border ${
                    isGoogleConnected
                      ? 'bg-emerald-50 border-emerald-300 dark:bg-emerald-500/10 dark:border-emerald-500/35'
                      : 'bg-white border-slate-200 dark:bg-white/5 dark:border-white/10'
                  }`}
                >
                  <CheckSquare
                    className={`w-4 h-4 shrink-0 ${
                      isGoogleConnected ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <p
                      className={`font-hud text-[10px] font-bold ${
                        isGoogleConnected ? 'text-emerald-800 dark:text-emerald-300' : 'text-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {isGoogleConnected ? 'Google Tasks Connected' : 'Google Tasks Not Connected'}
                    </p>
                    <p className="font-data text-[9px] text-slate-600 dark:text-slate-400">
                      {isGoogleConnected
                        ? 'Embed live Google Tasks & Lists inside any canvas node'
                        : 'Sign in with Google to sync Google Task Lists'}
                    </p>
                  </div>
                </div>

                {/* Google Calendar Status */}
                <div
                  className={`flex items-center gap-3 p-3 rounded-lg border ${
                    isGoogleConnected && hasCalendarScope
                      ? 'bg-emerald-50 border-emerald-300 dark:bg-emerald-500/10 dark:border-emerald-500/35'
                      : 'bg-white border-slate-200 dark:bg-white/5 dark:border-white/10'
                  }`}
                >
                  <Calendar
                    className={`w-4 h-4 shrink-0 ${
                      isGoogleConnected && hasCalendarScope ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <p
                      className={`font-hud text-[10px] font-bold ${
                        isGoogleConnected && hasCalendarScope ? 'text-emerald-800 dark:text-emerald-300' : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {isGoogleConnected && hasCalendarScope
                        ? 'Google Calendar Connected'
                        : isGoogleConnected
                          ? 'Google Account Linked (Calendar Sync Optional)'
                          : 'Google Calendar Not Connected'}
                    </p>
                    <p className="font-data text-[9px] text-slate-600 dark:text-slate-400">
                      {isGoogleConnected && hasCalendarScope
                        ? 'Pick dates & sync live events directly on canvas'
                        : 'Grant Calendar permission or use the built-in date & schedule picker'}
                    </p>
                  </div>
                </div>

                {(!isGoogleConnected || !hasCalendarScope) && (
                  <a
                    href={googleAuthHref}
                    className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-white hover:bg-slate-100 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-300 dark:border-white/20 hover:border-sky-400 dark:hover:border-[#00f0ff]/40 transition-all shadow-sm dark:shadow-none"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24">
                      <path
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
                        fill="#4285F4"
                      />
                      <path
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        fill="#34A853"
                      />
                      <path
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                        fill="#FBBC05"
                      />
                      <path
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                        fill="#EA4335"
                      />
                    </svg>
                    <span className="font-hud text-[10px] uppercase tracking-wider text-slate-800 dark:text-slate-200">
                      {isGoogleConnected
                        ? 'Enable Google Calendar Sync'
                        : 'Connect with Google'}
                    </span>
                  </a>
                )}
              </div>

              <div className="p-3 rounded-xl bg-sky-50 dark:bg-[#00f0ff]/5 border border-sky-200 dark:border-[#00f0ff]/20">
                <p className="font-data text-[9px] text-slate-700 dark:text-slate-300 leading-relaxed">
                  Plan types (<span className="text-sky-700 dark:text-[#00f0ff] font-semibold">flowchart</span>,{' '}
                  <span className="text-emerald-700 dark:text-emerald-300 font-semibold">google-tasks</span>,{' '}
                  <span className="text-rose-700 dark:text-rose-300 font-semibold">calendar</span>,{' '}
                  <span className="text-orange-700 dark:text-orange-300 font-semibold">clock</span>,{' '}
                  <span className="text-indigo-700 dark:text-indigo-300 font-semibold">map</span>,{' '}
                  <span className="text-pink-700 dark:text-pink-300 font-semibold">media</span>, etc.) are{' '}
                  <strong>automatically detected</strong> from everything you combine on the canvas when you save Draft or Publish.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-transparent">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep(step - 1)}
              className="flex items-center gap-1 px-3 py-2 rounded-xl font-hud text-[10px] uppercase tracking-wider text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 border border-slate-300 dark:border-white/10 transition-all"
            >
              <ChevronLeft className="w-3 h-3" /> Back
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            {mode === 'edit' && step < 3 && (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={!canProceedStep1}
                className="flex items-center gap-1 px-3 py-2 rounded-xl font-hud text-[10px] uppercase tracking-wider text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-500/15 hover:bg-emerald-200 dark:hover:bg-emerald-500/25 border border-emerald-300 dark:border-emerald-500/40 transition-all disabled:opacity-30"
              >
                <Check className="w-3 h-3" /> Apply Changes
              </button>
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={() => setStep(step + 1)}
                disabled={step === 1 && !canProceedStep1}
                className="flex items-center gap-1 px-4 py-2 rounded-xl font-hud text-[10px] uppercase tracking-wider text-sky-700 dark:text-[#00f0ff] bg-sky-100 dark:bg-[#00f0ff]/15 hover:bg-sky-200 dark:hover:bg-[#00f0ff]/25 border border-sky-300 dark:border-[#00f0ff]/40 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
              >
                Next <ChevronRight className="w-3 h-3" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={!canProceedStep1}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl font-hud text-[10px] uppercase tracking-wider text-white dark:text-[#060e1a] bg-sky-600 hover:bg-sky-700 dark:bg-[#00f0ff] dark:hover:bg-[#00f0ff]/90 border border-sky-700 dark:border-[#00f0ff] transition-all shadow-md dark:shadow-[0_0_15px_rgba(0,240,255,0.3)] disabled:opacity-30"
              >
                <Sparkles className="w-3 h-3" />
                {mode === 'edit' ? 'Apply & Return to Canvas' : 'Continue to Canvas'}
                <ChevronRight className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
