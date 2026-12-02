'use client'

import React, { useState } from 'react'
import { Lock, Loader2, Plus, Save, X } from 'lucide-react'
import type {
  MissionCategoryOption,
  MissionDetailRecord,
  MissionProjectOption,
  MissionTargetConfig,
  MissionTargetSlot,
  MissionTypeOption,
} from '@/lib/missionDetailServer'

interface MissionEditFormProps {
  mission: MissionDetailRecord
  canEdit: boolean
  projectOptions: MissionProjectOption[]
  missionTypeOptions: MissionTypeOption[]
  categoryOptions: MissionCategoryOption[]
  onCancel: () => void
  onSaved: (updated: MissionDetailRecord) => void
  submitLabel?: string
}

const STATUS_OPTIONS: ReadonlyArray<{
  value: MissionDetailRecord['status']
  label: string
}> = [
  { value: 'planning', label: 'Planning' },
  { value: 'active', label: 'Active' },
  { value: 'paused', label: 'Paused / On Hold' },
  { value: 'completed', label: 'Completed' },
  { value: 'archived', label: 'Archived' },
]

const PRIORITY_OPTIONS: ReadonlyArray<{
  value: NonNullable<MissionDetailRecord['priority']>
  label: string
}> = [
  { value: 'critical', label: '🔴 Critical' },
  { value: 'high', label: '🟠 High' },
  { value: 'medium', label: '🟡 Medium' },
  { value: 'low', label: '🟢 Low' },
]

const LEGACY_TYPE_OPTIONS: ReadonlyArray<{
  value: NonNullable<MissionDetailRecord['type']>
  label: string
}> = [
  { value: 'study', label: '📚 Study' },
  { value: 'habit', label: '🏋️ Habit' },
  { value: 'hobby', label: '🎨 Hobby' },
  { value: 'coding', label: '💻 Coding' },
  { value: 'lead-gen', label: '📞 Lead Gen' },
]

const TARGET_MODES: ReadonlyArray<{
  value: MissionTargetConfig['mode']
  label: string
}> = [
  { value: 'total', label: 'Total Target Hours' },
  { value: 'daily', label: 'Daily Hours Goal' },
  { value: 'weekly', label: 'Weekly Active Days' },
  { value: 'time-slots', label: 'Time Slots Schedule' },
  { value: 'custom', label: 'Custom Target Rules' },
]

const WEEKDAYS: ReadonlyArray<{
  value: NonNullable<MissionTargetConfig['weeklyActiveDays']>[number]
  label: string
}> = [
  { value: 'mon', label: 'Mon' },
  { value: 'tue', label: 'Tue' },
  { value: 'wed', label: 'Wed' },
  { value: 'thu', label: 'Thu' },
  { value: 'fri', label: 'Fri' },
  { value: 'sat', label: 'Sat' },
  { value: 'sun', label: 'Sun' },
]

const SLOT_NAME_OPTIONS: ReadonlyArray<{
  value: MissionTargetSlot['slotName']
  label: string
}> = [
  { value: 'morning', label: 'Morning (6–12h)' },
  { value: 'afternoon', label: 'Afternoon (12–17h)' },
  { value: 'evening', label: 'Evening (17–21h)' },
  { value: 'night', label: 'Night (21–24h)' },
  { value: 'custom', label: 'Custom Window' },
]

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-lg text-xs font-body bg-white dark:bg-black/50 border border-slate-300 dark:border-white/15 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-sky-500 dark:focus:border-[#00f0ff]/60 disabled:opacity-60'

const LABEL_CLASS =
  'block font-hud text-[9px] uppercase tracking-[1.5px] text-slate-600 dark:text-slate-400 font-bold mb-1'

function toDateInputValue(iso?: string | null): string {
  if (!iso) return ''
  const match = iso.match(/^(\d{4}-\d{2}-\d{2})/)
  return match ? match[1] : ''
}

function toNullableNumber(val: string): number | null {
  if (val.trim() === '') return null
  const num = Number(val)
  return Number.isFinite(num) ? num : null
}

function normalizeSlugInput(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/**
 * Shared full-field Mission Editor form (Light + Dark mode compatible).
 * Used on both `/mission/[slug]/edit` and optional modal overlays. Never exposes delete.
 */
export const MissionEditForm: React.FC<MissionEditFormProps> = ({
  mission,
  canEdit,
  projectOptions,
  missionTypeOptions,
  categoryOptions,
  onCancel,
  onSaved,
  submitLabel = 'Save Changes',
}) => {
  const [title, setTitle] = useState(mission.title)
  const [slug, setSlug] = useState(mission.slug || '')
  const [status, setStatus] = useState<MissionDetailRecord['status']>(mission.status || 'active')
  const [priority, setPriority] = useState<NonNullable<MissionDetailRecord['priority']>>(
    mission.priority || 'medium',
  )
  const [projectId, setProjectId] = useState<string>(
    mission.project?.id ? String(mission.project.id) : String(projectOptions[0]?.id || ''),
  )
  const [missionTypeId, setMissionTypeId] = useState<string>(
    mission.missionType?.id ? String(mission.missionType.id) : '',
  )
  const [legacyType, setLegacyType] = useState<string>(mission.type || '')
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<number[]>(
    (mission.categories || []).map((c) => c.id),
  )
  const [startDate, setStartDate] = useState(toDateInputValue(mission.startDate))
  const [deadline, setDeadline] = useState(toDateInputValue(mission.deadline))
  const [description, setDescription] = useState(mission.description || '')
  const [notes, setNotes] = useState(mission.notes || '')

  // Target Configuration
  const initialConfig = mission.targetConfig
  const [targetMode, setTargetMode] = useState<MissionTargetConfig['mode']>(
    initialConfig?.mode || 'total',
  )
  const [totalTargetHours, setTotalTargetHours] = useState<string>(
    String(initialConfig?.totalTargetHours ?? mission.targetHours ?? ''),
  )
  const [dailyTargetHours, setDailyTargetHours] = useState<string>(
    String(initialConfig?.dailyTargetHours ?? ''),
  )
  const [weeklyActiveDays, setWeeklyActiveDays] = useState<
    NonNullable<MissionTargetConfig['weeklyActiveDays']>
  >(initialConfig?.weeklyActiveDays || ['mon', 'tue', 'wed', 'thu', 'fri'])
  const [hoursPerActiveDay, setHoursPerActiveDay] = useState<string>(
    String(initialConfig?.hoursPerActiveDay ?? ''),
  )
  const [weeklyTotalTarget, setWeeklyTotalTarget] = useState<string>(
    String(initialConfig?.weeklyTotalTarget ?? ''),
  )
  const [timeSlots, setTimeSlots] = useState<MissionTargetSlot[]>(
    initialConfig?.timeSlots || [],
  )
  const [customTargetDescription, setCustomTargetDescription] = useState<string>(
    initialConfig?.customTargetDescription || '',
  )
  const [legacyTargetHours, setLegacyTargetHours] = useState<string>(
    String(mission.targetHours ?? ''),
  )

  // Streak Data
  const [currentStreak, setCurrentStreak] = useState<string>(
    String(mission.streakData?.currentStreak ?? 0),
  )
  const [longestStreak, setLongestStreak] = useState<string>(
    String(mission.streakData?.longestStreak ?? 0),
  )
  const [totalFollowed, setTotalFollowed] = useState<string>(
    String(mission.streakData?.totalFollowed ?? 0),
  )
  const [totalMissed, setTotalMissed] = useState<string>(
    String(mission.streakData?.totalMissed ?? 0),
  )

  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const toggleWeekday = (day: NonNullable<MissionTargetConfig['weeklyActiveDays']>[number]) => {
    setWeeklyActiveDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day],
    )
  }

  const toggleCategory = (catId: number) => {
    setSelectedCategoryIds((prev) =>
      prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId],
    )
  }

  const updateSlot = (idx: number, patch: Partial<MissionTargetSlot>) => {
    setTimeSlots((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)))
  }

  const addSlot = () => {
    setTimeSlots((prev) => [
      ...prev,
      { slotName: 'morning', customSlotLabel: '', targetMinutes: 60, startHour: 7, endHour: 8 },
    ])
  }

  const removeSlot = (idx: number) => {
    setTimeSlots((prev) => prev.filter((_, i) => i !== idx))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canEdit) {
      setErrorMsg('Read-only preview: sign in as the mission owner or an administrator to save edits.')
      return
    }
    if (!title.trim()) {
      setErrorMsg('Mission title is required.')
      return
    }
    if (!projectId) {
      setErrorMsg('Please select a parent project for this mission.')
      return
    }

    setSaving(true)
    setErrorMsg(null)

    const targetConfigPayload: MissionTargetConfig = {
      mode: targetMode,
      totalTargetHours: toNullableNumber(totalTargetHours),
      dailyTargetHours: toNullableNumber(dailyTargetHours),
      weeklyActiveDays,
      hoursPerActiveDay: toNullableNumber(hoursPerActiveDay),
      weeklyTotalTarget: toNullableNumber(weeklyTotalTarget),
      timeSlots: timeSlots.map((slot) => ({
        slotName: slot.slotName,
        customSlotLabel: slot.customSlotLabel || null,
        targetMinutes: Math.max(1, Number(slot.targetMinutes) || 30),
        startHour: slot.startHour ?? null,
        endHour: slot.endHour ?? null,
      })),
      customTargetDescription: customTargetDescription.trim() || null,
    }

    const cleanedSlug = slug.trim() ? normalizeSlugInput(slug) : undefined

    const payloadBody: Record<string, unknown> = {
      title: title.trim(),
      ...(cleanedSlug ? { slug: cleanedSlug, generateSlug: false } : { generateSlug: true }),
      status,
      priority,
      project: Number(projectId),
      missionType: missionTypeId ? Number(missionTypeId) : null,
      type: legacyType || null,
      categories: selectedCategoryIds,
      startDate: startDate ? new Date(`${startDate}T00:00:00.000Z`).toISOString() : null,
      deadline: deadline ? new Date(`${deadline}T00:00:00.000Z`).toISOString() : null,
      description: description.trim() || null,
      notes: notes.trim() || null,
      targetHours: toNullableNumber(legacyTargetHours) ?? toNullableNumber(totalTargetHours) ?? 0,
      targetConfig: targetConfigPayload,
      streakData: {
        currentStreak: Math.max(0, Number(currentStreak) || 0),
        longestStreak: Math.max(0, Number(longestStreak) || 0),
        totalFollowed: Math.max(0, Number(totalFollowed) || 0),
        totalMissed: Math.max(0, Number(totalMissed) || 0),
        streakHistory: mission.streakData?.streakHistory ?? null,
      },
    }

    try {
      const res = await fetch(`/api/missions/${mission.id}?depth=2`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payloadBody),
      })

      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        const message =
          json?.errors?.[0]?.message ||
          json?.message ||
          `Failed to update mission (HTTP ${res.status})`
        throw new Error(message)
      }

      const rawDoc = json.doc || json
      const resolvedProject =
        typeof rawDoc.project === 'object' && rawDoc.project
          ? {
              id: rawDoc.project.id,
              title: rawDoc.project.title || null,
              slug: rawDoc.project.slug || null,
              color: rawDoc.project.color || null,
              status: rawDoc.project.status || null,
              priority: rawDoc.project.priority || null,
              deadline: rawDoc.project.deadline || null,
              computedProgress: rawDoc.project.computedProgress ?? null,
            }
          : projectOptions.find((p) => String(p.id) === String(rawDoc.project ?? projectId)) ||
            mission.project ||
            null

      const resolvedMissionType =
        typeof rawDoc.missionType === 'object' && rawDoc.missionType
          ? {
              id: rawDoc.missionType.id,
              name: rawDoc.missionType.name || null,
              presetIcon: rawDoc.missionType.presetIcon || null,
              description: rawDoc.missionType.description || null,
              measurementDimensions: mission.missionType?.measurementDimensions,
            }
          : missionTypeId
            ? missionTypeOptions.find((mt) => String(mt.id) === missionTypeId) ||
              mission.missionType ||
              null
            : null

      const resolvedCategories = categoryOptions.filter((c) => selectedCategoryIds.includes(c.id))

      const updatedRecord: MissionDetailRecord = {
        ...mission,
        ...rawDoc,
        categories: resolvedCategories,
        project: resolvedProject
          ? {
              id: resolvedProject.id,
              title: resolvedProject.title || null,
              slug: resolvedProject.slug || null,
              color: resolvedProject.color || null,
              status: 'status' in resolvedProject ? resolvedProject.status || null : null,
              priority: 'priority' in resolvedProject ? resolvedProject.priority || null : null,
              deadline: 'deadline' in resolvedProject ? resolvedProject.deadline || null : null,
              computedProgress:
                'computedProgress' in resolvedProject
                  ? resolvedProject.computedProgress ?? null
                  : null,
            }
          : null,
        missionType: resolvedMissionType
          ? {
              id: resolvedMissionType.id,
              name: resolvedMissionType.name || null,
              presetIcon: resolvedMissionType.presetIcon || null,
              description: resolvedMissionType.description || null,
              measurementDimensions:
                'measurementDimensions' in resolvedMissionType
                  ? resolvedMissionType.measurementDimensions
                  : undefined,
            }
          : null,
      }

      onSaved(updatedRecord)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save mission changes.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {!canEdit && (
        <div className="px-4 py-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 dark:bg-amber-500/10 dark:border-amber-500/35 dark:text-amber-300 text-xs font-body flex items-start gap-2.5">
          <Lock className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-hud text-[10px] uppercase tracking-wider font-bold mb-0.5">
              Read-Only Preview
            </p>
            <p>
              This mission belongs to{' '}
              <span className="font-semibold">
                {mission.owner?.name || mission.owner?.email || 'another user'}
              </span>
              {mission.owner?.email ? ` (${mission.owner.email})` : ''}. Sign in as the mission
              owner or an administrator to persist changes.
            </p>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="px-3 py-2.5 rounded-lg bg-rose-50 border border-rose-300 text-rose-800 dark:bg-rose-500/10 dark:border-rose-500/40 dark:text-rose-300 text-xs font-body">
          {errorMsg}
        </div>
      )}

      {/* Core Identity */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="sm:col-span-2">
          <label htmlFor="mission-edit-title" className={LABEL_CLASS}>
            Mission Title *
          </label>
          <input
            id="mission-edit-title"
            type="text"
            required
            disabled={!canEdit}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={INPUT_CLASS}
            placeholder="Enter mission title"
          />
        </div>

        <div>
          <label htmlFor="mission-edit-slug" className={LABEL_CLASS}>
            Route Slug
          </label>
          <input
            id="mission-edit-slug"
            type="text"
            disabled={!canEdit}
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            className={INPUT_CLASS}
            placeholder="mission-url-slug"
          />
        </div>

        <div>
          <label htmlFor="mission-edit-status" className={LABEL_CLASS}>
            Status *
          </label>
          <select
            id="mission-edit-status"
            disabled={!canEdit}
            value={status}
            onChange={(e) => setStatus(e.target.value as MissionDetailRecord['status'])}
            className={INPUT_CLASS}
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="mission-edit-priority" className={LABEL_CLASS}>
            Priority
          </label>
          <select
            id="mission-edit-priority"
            disabled={!canEdit}
            value={priority}
            onChange={(e) =>
              setPriority(e.target.value as NonNullable<MissionDetailRecord['priority']>)
            }
            className={INPUT_CLASS}
          >
            {PRIORITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="mission-edit-project" className={LABEL_CLASS}>
            Parent Project *
          </label>
          <select
            id="mission-edit-project"
            disabled={!canEdit}
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className={INPUT_CLASS}
          >
            {projectOptions.map((proj) => (
              <option key={proj.id} value={String(proj.id)}>
                {proj.title}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="mission-edit-type-rel" className={LABEL_CLASS}>
            Mission Type (Measurement)
          </label>
          <select
            id="mission-edit-type-rel"
            disabled={!canEdit}
            value={missionTypeId}
            onChange={(e) => setMissionTypeId(e.target.value)}
            className={INPUT_CLASS}
          >
            <option value="">None (Default Timer Calculation)</option>
            {missionTypeOptions.map((mt) => (
              <option key={mt.id} value={String(mt.id)}>
                {mt.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="mission-edit-legacy-type" className={LABEL_CLASS}>
            Category Tag
          </label>
          <select
            id="mission-edit-legacy-type"
            disabled={!canEdit}
            value={legacyType}
            onChange={(e) => setLegacyType(e.target.value)}
            className={INPUT_CLASS}
          >
            <option value="">None</option>
            {LEGACY_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="mission-edit-start-date" className={LABEL_CLASS}>
            Start Date
          </label>
          <input
            id="mission-edit-start-date"
            type="date"
            disabled={!canEdit}
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label htmlFor="mission-edit-deadline" className={LABEL_CLASS}>
            Deadline
          </label>
          <input
            id="mission-edit-deadline"
            type="date"
            disabled={!canEdit}
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>
      </div>

      {/* Categories Multi-Select */}
      {categoryOptions.length > 0 && (
        <div>
          <span className={LABEL_CLASS}>Mission Categories</span>
          <div className="flex flex-wrap gap-2">
            {categoryOptions.map((cat) => {
              const isSelected = selectedCategoryIds.includes(cat.id)
              return (
                <button
                  key={cat.id}
                  type="button"
                  disabled={!canEdit}
                  onClick={() => toggleCategory(cat.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-hud uppercase tracking-wider border transition-all cursor-pointer disabled:opacity-60 ${
                    isSelected
                      ? 'bg-sky-100 border-sky-400 text-sky-800 dark:bg-[#00f0ff]/15 dark:border-[#00f0ff]/50 dark:text-[#00f0ff] font-bold'
                      : 'bg-white border-slate-300 text-slate-600 hover:border-sky-300 dark:bg-black/40 dark:border-white/10 dark:text-slate-400'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: cat.color || '#0284c7' }}
                  />
                  {cat.title}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Description */}
      <div>
        <label htmlFor="mission-edit-description" className={LABEL_CLASS}>
          Description
        </label>
        <textarea
          id="mission-edit-description"
          rows={3}
          disabled={!canEdit}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className={INPUT_CLASS}
          placeholder="What does this mission aim to achieve?"
        />
      </div>

      {/* Target Configuration */}
      <div className="p-4 rounded-xl bg-slate-50 dark:bg-black/35 border border-slate-200 dark:border-white/10 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="font-hud text-[10px] uppercase tracking-[1.5px] text-slate-800 dark:text-slate-200 font-bold">
            Target Configuration
          </span>
          <select
            aria-label="Target Mode"
            disabled={!canEdit}
            value={targetMode}
            onChange={(e) => setTargetMode(e.target.value as MissionTargetConfig['mode'])}
            className="px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-black/60 border border-slate-300 dark:border-white/15 text-slate-900 dark:text-slate-100 disabled:opacity-60"
          >
            {TARGET_MODES.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>

        {targetMode === 'total' && (
          <div>
            <label htmlFor="mission-edit-total-hours" className={LABEL_CLASS}>
              Total Target Hours
            </label>
            <input
              id="mission-edit-total-hours"
              type="number"
              min={0}
              step="0.5"
              disabled={!canEdit}
              value={totalTargetHours}
              onChange={(e) => setTotalTargetHours(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
        )}

        {targetMode === 'daily' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="mission-edit-daily-hours" className={LABEL_CLASS}>
                Daily Target Hours
              </label>
              <input
                id="mission-edit-daily-hours"
                type="number"
                min={0}
                step="0.25"
                disabled={!canEdit}
                value={dailyTargetHours}
                onChange={(e) => setDailyTargetHours(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="mission-edit-legacy-target" className={LABEL_CLASS}>
                Overall Target Hours Override
              </label>
              <input
                id="mission-edit-legacy-target"
                type="number"
                min={0}
                step="1"
                disabled={!canEdit}
                value={legacyTargetHours}
                onChange={(e) => setLegacyTargetHours(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>
        )}

        {targetMode === 'weekly' && (
          <div className="space-y-3">
            <div>
              <span className={LABEL_CLASS}>Weekly Active Days</span>
              <div className="grid grid-cols-7 gap-1.5">
                {WEEKDAYS.map((day) => {
                  const active = weeklyActiveDays.includes(day.value)
                  return (
                    <button
                      key={day.value}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => toggleWeekday(day.value)}
                      className={`py-1.5 rounded-lg text-[10px] font-hud uppercase border transition-all cursor-pointer disabled:opacity-60 ${
                        active
                          ? 'bg-emerald-100 border-emerald-400 text-emerald-800 dark:bg-emerald-500/20 dark:border-emerald-500/50 dark:text-emerald-300 font-bold'
                          : 'bg-white border-slate-300 text-slate-600 dark:bg-black/40 dark:border-white/10 dark:text-slate-400'
                      }`}
                    >
                      {day.label}
                    </button>
                  )
                })}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="mission-edit-hours-per-day" className={LABEL_CLASS}>
                  Hours / Active Day
                </label>
                <input
                  id="mission-edit-hours-per-day"
                  type="number"
                  min={0}
                  step="0.25"
                  disabled={!canEdit}
                  value={hoursPerActiveDay}
                  onChange={(e) => setHoursPerActiveDay(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="mission-edit-weekly-total" className={LABEL_CLASS}>
                  Weekly Total Hours
                </label>
                <input
                  id="mission-edit-weekly-total"
                  type="number"
                  min={0}
                  step="0.5"
                  disabled={!canEdit}
                  value={weeklyTotalTarget}
                  onChange={(e) => setWeeklyTotalTarget(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </div>
        )}

        {targetMode === 'time-slots' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className={LABEL_CLASS}>Scheduled Time Slots</span>
              {canEdit && (
                <button
                  type="button"
                  onClick={addSlot}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-hud uppercase bg-sky-100 text-sky-700 hover:bg-sky-200 dark:bg-[#00f0ff]/15 dark:text-[#00f0ff] dark:hover:bg-[#00f0ff]/25 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  Add Slot
                </button>
              )}
            </div>
            {timeSlots.length === 0 ? (
              <p className="font-data text-[10px] text-slate-500">No time slots added yet.</p>
            ) : (
              <div className="space-y-2">
                {timeSlots.map((slot, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-5 gap-2 p-2.5 rounded-lg bg-white dark:bg-black/40 border border-slate-200 dark:border-white/10 items-center"
                  >
                    <select
                      disabled={!canEdit}
                      value={slot.slotName}
                      onChange={(e) =>
                        updateSlot(idx, {
                          slotName: e.target.value as MissionTargetSlot['slotName'],
                        })
                      }
                      className={INPUT_CLASS}
                    >
                      {SLOT_NAME_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={slot.customSlotLabel || ''}
                      onChange={(e) => updateSlot(idx, { customSlotLabel: e.target.value })}
                      placeholder="Label"
                      className={INPUT_CLASS}
                    />
                    <input
                      type="number"
                      min={5}
                      disabled={!canEdit}
                      value={slot.targetMinutes}
                      onChange={(e) =>
                        updateSlot(idx, { targetMinutes: Number(e.target.value) || 30 })
                      }
                      placeholder="Minutes"
                      className={INPUT_CLASS}
                    />
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min={0}
                        max={23}
                        disabled={!canEdit}
                        value={slot.startHour ?? ''}
                        onChange={(e) =>
                          updateSlot(idx, { startHour: toNullableNumber(e.target.value) })
                        }
                        placeholder="Start h"
                        className={INPUT_CLASS}
                      />
                      <input
                        type="number"
                        min={1}
                        max={24}
                        disabled={!canEdit}
                        value={slot.endHour ?? ''}
                        onChange={(e) =>
                          updateSlot(idx, { endHour: toNullableNumber(e.target.value) })
                        }
                        placeholder="End h"
                        className={INPUT_CLASS}
                      />
                    </div>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => removeSlot(idx)}
                        aria-label={`Remove slot ${idx + 1}`}
                        className="justify-self-end p-1.5 rounded text-rose-600 hover:bg-rose-100 dark:text-rose-400 dark:hover:bg-rose-500/15 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {targetMode === 'custom' && (
          <div className="space-y-2">
            <label htmlFor="mission-edit-custom-target" className={LABEL_CLASS}>
              Custom Target Description
            </label>
            <textarea
              id="mission-edit-custom-target"
              rows={2}
              disabled={!canEdit}
              value={customTargetDescription}
              onChange={(e) => setCustomTargetDescription(e.target.value)}
              className={INPUT_CLASS}
              placeholder="Describe custom cadence or target criteria"
            />
          </div>
        )}
      </div>

      {/* Streak Data */}
      <div className="p-4 rounded-xl bg-slate-50 dark:bg-black/35 border border-slate-200 dark:border-white/10">
        <span className="font-hud text-[10px] uppercase tracking-[1.5px] text-slate-800 dark:text-slate-200 font-bold block mb-3">
          Streak & Consistency Counters
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label htmlFor="mission-edit-curr-streak" className={LABEL_CLASS}>
              Current Streak
            </label>
            <input
              id="mission-edit-curr-streak"
              type="number"
              min={0}
              disabled={!canEdit}
              value={currentStreak}
              onChange={(e) => setCurrentStreak(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="mission-edit-best-streak" className={LABEL_CLASS}>
              Record Streak
            </label>
            <input
              id="mission-edit-best-streak"
              type="number"
              min={0}
              disabled={!canEdit}
              value={longestStreak}
              onChange={(e) => setLongestStreak(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="mission-edit-followed" className={LABEL_CLASS}>
              Days Followed
            </label>
            <input
              id="mission-edit-followed"
              type="number"
              min={0}
              disabled={!canEdit}
              value={totalFollowed}
              onChange={(e) => setTotalFollowed(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="mission-edit-missed" className={LABEL_CLASS}>
              Days Missed
            </label>
            <input
              id="mission-edit-missed"
              type="number"
              min={0}
              disabled={!canEdit}
              value={totalMissed}
              onChange={(e) => setTotalMissed(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
        </div>
      </div>

      {/* Internal Notes */}
      <div>
        <label htmlFor="mission-edit-notes" className={LABEL_CLASS}>
          Internal Mission Notes
        </label>
        <textarea
          id="mission-edit-notes"
          rows={3}
          disabled={!canEdit}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className={INPUT_CLASS}
          placeholder="Private strategy notes for this mission"
        />
      </div>

      {/* Footer Buttons (Save & Cancel only — NO Delete) */}
      <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-200 dark:border-white/10">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="px-4 py-2 rounded-lg text-xs font-hud uppercase tracking-wider border border-slate-300 dark:border-white/15 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving || !canEdit}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-hud uppercase tracking-wider font-bold bg-sky-600 text-white hover:bg-sky-700 dark:bg-[#00f0ff]/20 dark:text-[#00f0ff] dark:border dark:border-[#00f0ff]/45 dark:hover:bg-[#00f0ff]/30 disabled:opacity-50 transition-colors cursor-pointer"
        >
          {saving ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Saving…
            </>
          ) : (
            <>
              <Save className="w-3.5 h-3.5" />
              {submitLabel}
            </>
          )}
        </button>
      </div>
    </form>
  )
}
