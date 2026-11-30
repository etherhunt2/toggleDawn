'use client'

import React, { useEffect, useMemo, useState } from 'react'
import {
  Check,
  FlaskConical,
  ListChecks,
  Plus,
  RefreshCw,
  Send,
  Tag,
  X,
} from 'lucide-react'
import { useTestScoreStore } from '@/stores/useTestScoreStore'

interface RelationOption {
  id: number | string
  title: string
}

interface TestEntryFormProps {
  onManageTests?: () => void
  onSubmitScore?: (data: Record<string, unknown>) => void
  embedded?: boolean
  projects?: RelationOption[]
  missions?: RelationOption[]
}

const slugifyTitle = (value: string): string =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

const formatTwoDecimals = (value: number): string => {
  const rounded = Math.round(value * 100) / 100
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2).replace(/0$/, '')
}

export const TestEntryForm: React.FC<TestEntryFormProps> = ({
  onManageTests,
  onSubmitScore,
  embedded = false,
  projects = [],
  missions = [],
}) => {
  const exams = useTestScoreStore((s) => s.exams)
  const categories = useTestScoreStore((s) => s.categories)
  const fetchExams = useTestScoreStore((s) => s.fetchExams)
  const fetchCategories = useTestScoreStore((s) => s.fetchCategories)
  const createExam = useTestScoreStore((s) => s.createExam)
  const createCategory = useTestScoreStore((s) => s.createCategory)
  const createScore = useTestScoreStore((s) => s.createScore)

  // Core Identity
  const [title, setTitle] = useState('')
  const [slug, setSlug] = useState('')
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false)

  // Duration & Date
  const [totalDuration, setTotalDuration] = useState('')
  const [examDate, setExamDate] = useState(() => new Date().toISOString().split('T')[0])

  // Relational Fields (Exam FK, Category Checkboxes, Mission FK, Project FK)
  const [selectedExamId, setSelectedExamId] = useState<string>('')
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<number[]>([])
  const [selectedMissionId, setSelectedMissionId] = useState<string>('')
  const [selectedProjectId, setSelectedProjectId] = useState<string>('')

  // Inline Exam & Category creation helpers
  const [isCreatingExam, setIsCreatingExam] = useState(false)
  const [newExamTitle, setNewExamTitle] = useState('')
  const [isCreatingCategory, setIsCreatingCategory] = useState(false)
  const [newCategoryTitle, setNewCategoryTitle] = useState('')

  // Score & Ranking Metrics
  const [rank, setRank] = useState('')
  const [fullMarks, setFullMarks] = useState('')
  const [scoreObtained, setScoreObtained] = useState('')
  const [percentile, setPercentile] = useState('')

  // Question & Accuracy Telemetry
  const [totalQuestions, setTotalQuestions] = useState('')
  const [attemptedQuestions, setAttemptedQuestions] = useState('')
  const [wrongQuestions, setWrongQuestions] = useState('')
  const [accuracyOverride, setAccuracyOverride] = useState<string | null>(null)

  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  // Hydrate Exams & Categories cleanly after mount
  useEffect(() => {
    const timerId = window.setTimeout(() => {
      void fetchExams()
      void fetchCategories()
    }, 0)
    return () => window.clearTimeout(timerId)
  }, [fetchExams, fetchCategories])

  // Auto-calculate accuracy rate unless operator overrides it manually
  const computedAccuracy = useMemo(() => {
    const attempted = Number(attemptedQuestions)
    const wrong = Number(wrongQuestions)
    if (!attemptedQuestions || attempted <= 0 || wrongQuestions === '' || Number.isNaN(wrong)) {
      return ''
    }
    const clampedWrong = Math.max(0, Math.min(wrong, attempted))
    const correct = attempted - clampedWrong
    return formatTwoDecimals((correct / attempted) * 100)
  }, [attemptedQuestions, wrongQuestions])

  const displayedAccuracy = accuracyOverride !== null ? accuracyOverride : computedAccuracy

  // Auto-calculated percentage for visual score bar preview
  const computedPercentage = useMemo(() => {
    if (scoreObtained === '' || !fullMarks) return null
    const fm = Number(fullMarks)
    const sc = Number(scoreObtained)
    if (!Number.isFinite(fm) || fm <= 0 || !Number.isFinite(sc)) return null
    return Math.round((sc / fm) * 10000) / 100
  }, [scoreObtained, fullMarks])

  const correctCount = useMemo(() => {
    const attempted = Number(attemptedQuestions)
    const wrong = Number(wrongQuestions)
    if (attemptedQuestions === '' || wrongQuestions === '' || Number.isNaN(attempted) || Number.isNaN(wrong)) {
      return null
    }
    return Math.max(0, attempted - wrong)
  }, [attemptedQuestions, wrongQuestions])

  const handleTitleChange = (nextTitle: string) => {
    setTitle(nextTitle)
    if (!slugManuallyEdited) {
      setSlug(slugifyTitle(nextTitle))
    }
  }

  const handleSlugChange = (nextSlug: string) => {
    setSlugManuallyEdited(true)
    setSlug(nextSlug.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, ''))
  }

  const handleExamChange = (examVal: string) => {
    setSelectedExamId(examVal)
    const matched = exams.find((ex) => String(ex.id) === examVal)
    if (matched) {
      if (!totalDuration && matched.defaultDuration) {
        setTotalDuration(String(matched.defaultDuration))
      }
      if (!fullMarks && matched.defaultFullMarks) {
        setFullMarks(String(matched.defaultFullMarks))
      }
    }
  }

  const toggleCategory = (catId: number) => {
    setSelectedCategoryIds((prev) =>
      prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId],
    )
  }

  const handleInlineCreateExam = async () => {
    if (!newExamTitle.trim()) return
    const created = await createExam({
      title: newExamTitle.trim(),
      defaultDuration: totalDuration ? Number(totalDuration) : undefined,
      defaultFullMarks: fullMarks ? Number(fullMarks) : undefined,
    })
    if (created) {
      setSelectedExamId(String(created.id))
      setNewExamTitle('')
      setIsCreatingExam(false)
    }
  }

  const handleInlineCreateCategory = async () => {
    if (!newCategoryTitle.trim()) return
    const created = await createCategory(newCategoryTitle.trim())
    if (created) {
      setSelectedCategoryIds((prev) => (prev.includes(created.id) ? prev : [...prev, created.id]))
      setNewCategoryTitle('')
      setIsCreatingCategory(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)

    const trimmedTitle = title.trim()
    if (!trimmedTitle) {
      setFormError('Title is required.')
      return
    }
    if (scoreObtained === '' || fullMarks === '') {
      setFormError('Score and Full Marks are required.')
      return
    }

    const numFullMarks = Number(fullMarks)
    const numScore = Number(scoreObtained)
    if (!Number.isFinite(numFullMarks) || numFullMarks <= 0) {
      setFormError('Full Marks must be greater than 0.')
      return
    }

    const numTotalQ = totalQuestions ? Number(totalQuestions) : undefined
    const numAttemptedQ = attemptedQuestions !== '' ? Number(attemptedQuestions) : undefined
    const numWrongQ = wrongQuestions !== '' ? Number(wrongQuestions) : undefined

    if (numTotalQ !== undefined && numAttemptedQ !== undefined && numAttemptedQ > numTotalQ) {
      setFormError('Attempted Questions cannot exceed Total Questions.')
      return
    }
    if (numAttemptedQ !== undefined && numWrongQ !== undefined && numWrongQ > numAttemptedQ) {
      setFormError('Number of Wrong Questions cannot exceed Attempted Questions.')
      return
    }

    const numPercentile = percentile !== '' ? Number(percentile) : undefined
    if (numPercentile !== undefined && (numPercentile < 0 || numPercentile > 100)) {
      setFormError('Percentile must be between 0 and 100.')
      return
    }

    const numAccuracy = displayedAccuracy !== '' ? Number(displayedAccuracy) : undefined
    if (numAccuracy !== undefined && (numAccuracy < 0 || numAccuracy > 100)) {
      setFormError('Accuracy Rate must be between 0 and 100.')
      return
    }

    const matchedExam = selectedExamId
      ? exams.find((ex) => String(ex.id) === selectedExamId)
      : undefined
    const firstSelectedCategory = selectedCategoryIds.length
      ? categories.find((c) => c.id === selectedCategoryIds[0])
      : undefined

    const cleanSlug = slugifyTitle(slug || trimmedTitle) || `test-${Date.now()}`

    const payload = {
      title: trimmedTitle,
      slug: cleanSlug,
      exam: matchedExam ? matchedExam.id : selectedExamId ? Number(selectedExamId) : undefined,
      examName: matchedExam?.title || trimmedTitle,
      subject: firstSelectedCategory?.title || matchedExam?.title || 'General',
      categories: selectedCategoryIds.length > 0 ? selectedCategoryIds : undefined,
      totalDuration: totalDuration ? Number(totalDuration) : undefined,
      rank: rank ? Math.trunc(Number(rank)) : undefined,
      totalScore: numFullMarks,
      scoreObtained: numScore,
      totalQuestions: numTotalQ,
      attemptedQuestions: numAttemptedQ,
      wrongQuestions: numWrongQ,
      accuracyRate: numAccuracy,
      percentile: numPercentile,
      examDate: examDate || new Date().toISOString().split('T')[0],
      mission: selectedMissionId ? Number(selectedMissionId) : undefined,
      project: selectedProjectId ? Number(selectedProjectId) : undefined,
    }

    setSubmitting(true)
    const created = await createScore(payload)
    setSubmitting(false)

    if (!created) {
      setFormError(useTestScoreStore.getState().error || 'Failed to save test entry.')
      return
    }

    onSubmitScore?.(created as unknown as Record<string, unknown>)
    setSuccess(true)

    // Reset form fields cleanly
    setTitle('')
    setSlug('')
    setSlugManuallyEdited(false)
    setTotalDuration('')
    setRank('')
    setFullMarks('')
    setScoreObtained('')
    setTotalQuestions('')
    setAttemptedQuestions('')
    setWrongQuestions('')
    setAccuracyOverride(null)
    setPercentile('')
    setSelectedCategoryIds([])
    setTimeout(() => setSuccess(false), 2000)
  }

  return (
    <div className={embedded ? 'space-y-4' : 'hud-card corner-brackets p-4 sm:p-5 space-y-4'}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FlaskConical className="w-4 h-4 text-purple-600 dark:text-purple-400" />
          <h3 className="font-hud text-[10px] sm:text-xs tracking-[2px] text-purple-700 dark:text-purple-400 uppercase font-bold">
            New Test Data Entry
          </h3>
        </div>
        <span
          className="stamp-classified"
          style={{
            position: 'static',
            color: 'rgba(126,34,206,0.55)',
            borderColor: 'rgba(126,34,206,0.28)',
          }}
        >
          TELEMETRY
        </span>
      </div>

      {formError && (
        <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-300 text-rose-800 dark:bg-red-500/15 dark:border-red-500/40 dark:text-red-300 font-data text-xs">
          {formError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3.5">
        {/* Title & Slug */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="font-hud text-[8px] tracking-[1.5px] text-purple-700/80 dark:text-purple-300/70 uppercase block mb-1 font-semibold">
              Title *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="e.g. JEE Main Full Mock #4"
              className="hud-input w-full rounded-lg px-3 py-2 text-xs"
              required
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-hud text-[8px] tracking-[1.5px] text-purple-700/80 dark:text-purple-300/70 uppercase font-semibold">
                Slug *
              </label>
              {slugManuallyEdited && (
                <button
                  type="button"
                  onClick={() => {
                    setSlugManuallyEdited(false)
                    setSlug(slugifyTitle(title))
                  }}
                  className="inline-flex items-center gap-1 font-mono text-[9px] text-sky-700 hover:text-sky-900 dark:text-[#00f0ff]/70 dark:hover:text-[#00f0ff] cursor-pointer"
                  title="Auto-generate slug from Title"
                >
                  <RefreshCw className="w-2.5 h-2.5" />
                  Auto
                </button>
              )}
            </div>
            <input
              type="text"
              value={slug}
              onChange={(e) => handleSlugChange(e.target.value)}
              placeholder="jee-main-full-mock-4"
              className="hud-input w-full rounded-lg px-3 py-2 text-xs font-mono text-slate-800 dark:text-slate-300"
              required
            />
          </div>
        </div>

        {/* Select Exam (Relational FK) & Total Test Duration & Exam Date */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-1">
            <div className="flex items-center justify-between mb-1">
              <label className="font-hud text-[8px] tracking-[1.5px] text-purple-700/80 dark:text-purple-300/70 uppercase font-semibold">
                Select Exam
              </label>
              <button
                type="button"
                onClick={() => setIsCreatingExam((v) => !v)}
                className="inline-flex items-center gap-0.5 font-mono text-[9px] text-sky-700 hover:text-sky-900 dark:text-[#00f0ff]/80 dark:hover:text-[#00f0ff] cursor-pointer"
              >
                {isCreatingExam ? <X className="w-2.5 h-2.5" /> : <Plus className="w-2.5 h-2.5" />}
                {isCreatingExam ? 'Cancel' : 'New'}
              </button>
            </div>
            {isCreatingExam ? (
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newExamTitle}
                  onChange={(e) => setNewExamTitle(e.target.value)}
                  placeholder="Exam name..."
                  className="hud-input flex-1 min-w-0 rounded-lg px-2.5 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() => void handleInlineCreateExam()}
                  className="px-2.5 rounded-lg bg-sky-100 border border-sky-300 text-sky-800 dark:bg-[#00f0ff]/15 dark:border-[#00f0ff]/40 dark:text-[#00f0ff] text-[10px] font-hud cursor-pointer"
                >
                  Add
                </button>
              </div>
            ) : (
              <select
                value={selectedExamId}
                onChange={(e) => handleExamChange(e.target.value)}
                className="hud-input w-full rounded-lg px-2.5 py-2 text-xs"
              >
                <option value="">-- Select Exam --</option>
                {exams.map((ex) => (
                  <option key={ex.id} value={String(ex.id)}>
                    {ex.title}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="font-hud text-[8px] tracking-[1.5px] text-purple-700/80 dark:text-purple-300/70 uppercase block mb-1 font-semibold">
              Total Duration (mins)
            </label>
            <input
              type="number"
              value={totalDuration}
              onChange={(e) => setTotalDuration(e.target.value)}
              placeholder="180"
              min="1"
              step="any"
              className="hud-input w-full rounded-lg px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="font-hud text-[8px] tracking-[1.5px] text-purple-700/80 dark:text-purple-300/70 uppercase block mb-1 font-semibold">
              Test Date
            </label>
            <input
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="hud-input w-full rounded-lg px-3 py-2 text-xs"
            />
          </div>
        </div>

        {/* Category Checkboxes */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="font-hud text-[8px] tracking-[1.5px] text-purple-700/80 dark:text-purple-300/70 uppercase flex items-center gap-1.5 font-semibold">
              <Tag className="w-3 h-3 text-purple-600 dark:text-purple-400" />
              Categories
            </label>
            <button
              type="button"
              onClick={() => setIsCreatingCategory((v) => !v)}
              className="inline-flex items-center gap-0.5 font-mono text-[9px] text-sky-700 hover:text-sky-900 dark:text-[#00f0ff]/80 dark:hover:text-[#00f0ff] cursor-pointer"
            >
              {isCreatingCategory ? <X className="w-2.5 h-2.5" /> : <Plus className="w-2.5 h-2.5" />}
              {isCreatingCategory ? 'Cancel' : 'Add Category'}
            </button>
          </div>

          {isCreatingCategory && (
            <div className="flex gap-1.5 mb-2">
              <input
                type="text"
                value={newCategoryTitle}
                onChange={(e) => setNewCategoryTitle(e.target.value)}
                placeholder="New category label..."
                className="hud-input flex-1 min-w-0 rounded-lg px-2.5 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => void handleInlineCreateCategory()}
                className="px-3 rounded-lg bg-purple-100 border border-purple-300 text-purple-800 dark:bg-purple-500/20 dark:border-purple-500/40 dark:text-purple-300 text-[10px] font-hud cursor-pointer"
              >
                Save
              </button>
            </div>
          )}

          {categories.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => {
                const checked = selectedCategoryIds.includes(cat.id)
                return (
                  <label
                    key={cat.id}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-data cursor-pointer transition-all select-none ${
                      checked
                        ? 'bg-purple-100 border-purple-400 text-purple-900 dark:bg-purple-500/20 dark:border-purple-400/60 dark:text-white shadow-xs'
                        : 'bg-slate-100 border-slate-300 text-slate-700 hover:border-purple-400/60 dark:bg-black/30 dark:border-white/10 dark:text-slate-400 dark:hover:border-purple-400/30 dark:hover:text-slate-200'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCategory(cat.id)}
                      className="sr-only"
                    />
                    <span
                      className={`w-3.5 h-3.5 rounded flex items-center justify-center border transition-colors ${
                        checked
                          ? 'bg-purple-600 border-purple-600 text-white dark:bg-purple-500 dark:border-purple-400'
                          : 'border-slate-400 bg-white dark:border-slate-600 dark:bg-black/40'
                      }`}
                    >
                      {checked && <Check className="w-2.5 h-2.5" />}
                    </span>
                    <span>{cat.title}</span>
                  </label>
                )
              })}
            </div>
          ) : (
            <p className="font-data text-[10px] text-slate-500 italic">
              No exam categories found — click &quot;+ Add Category&quot; to create one.
            </p>
          )}
        </div>

        {/* Marks, Rank & Percentile */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="font-hud text-[8px] tracking-[1.5px] text-purple-700/80 dark:text-purple-300/70 uppercase block mb-1 font-semibold">
              Score *
            </label>
            <input
              type="number"
              value={scoreObtained}
              onChange={(e) => setScoreObtained(e.target.value)}
              placeholder="214.5"
              step="any"
              className="hud-input w-full rounded-lg px-3 py-2 text-xs"
              required
            />
          </div>

          <div>
            <label className="font-hud text-[8px] tracking-[1.5px] text-purple-700/80 dark:text-purple-300/70 uppercase block mb-1 font-semibold">
              Full Marks *
            </label>
            <input
              type="number"
              value={fullMarks}
              onChange={(e) => setFullMarks(e.target.value)}
              placeholder="300"
              min="1"
              step="any"
              className="hud-input w-full rounded-lg px-3 py-2 text-xs"
              required
            />
          </div>

          <div>
            <label className="font-hud text-[8px] tracking-[1.5px] text-purple-700/80 dark:text-purple-300/70 uppercase block mb-1 font-semibold">
              Percentile
            </label>
            <input
              type="number"
              value={percentile}
              onChange={(e) => setPercentile(e.target.value)}
              placeholder="98.45"
              min="0"
              max="100"
              step="any"
              className="hud-input w-full rounded-lg px-3 py-2 text-xs text-sky-700 dark:text-[#00f0ff] font-semibold"
            />
          </div>

          <div>
            <label className="font-hud text-[8px] tracking-[1.5px] text-purple-700/80 dark:text-purple-300/70 uppercase block mb-1 font-semibold">
              Rank
            </label>
            <input
              type="number"
              value={rank}
              onChange={(e) => setRank(e.target.value)}
              placeholder="412"
              min="1"
              className="hud-input w-full rounded-lg px-3 py-2 text-xs"
            />
          </div>
        </div>

        {/* Question Telemetry: Total, Attempted, Wrong, Accuracy Rate */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="font-hud text-[8px] tracking-[1.5px] text-purple-700/80 dark:text-purple-300/70 uppercase block mb-1 font-semibold">
              Total Qs
            </label>
            <input
              type="number"
              value={totalQuestions}
              onChange={(e) => setTotalQuestions(e.target.value)}
              placeholder="90"
              min="1"
              className="hud-input w-full rounded-lg px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="font-hud text-[8px] tracking-[1.5px] text-purple-700/80 dark:text-purple-300/70 uppercase block mb-1 font-semibold">
              Attempted Qs
            </label>
            <input
              type="number"
              value={attemptedQuestions}
              onChange={(e) => setAttemptedQuestions(e.target.value)}
              placeholder="76"
              min="0"
              className="hud-input w-full rounded-lg px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="font-hud text-[8px] tracking-[1.5px] text-purple-700/80 dark:text-purple-300/70 uppercase block mb-1 font-semibold">
              Wrong Qs
            </label>
            <input
              type="number"
              value={wrongQuestions}
              onChange={(e) => setWrongQuestions(e.target.value)}
              placeholder="11"
              min="0"
              className="hud-input w-full rounded-lg px-3 py-2 text-xs"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-hud text-[8px] tracking-[1.5px] text-purple-700/80 dark:text-purple-300/70 uppercase font-semibold">
                Accuracy %
              </label>
              {accuracyOverride !== null && computedAccuracy !== '' && (
                <button
                  type="button"
                  onClick={() => setAccuracyOverride(null)}
                  className="font-mono text-[9px] text-sky-700 hover:text-sky-900 dark:text-[#00f0ff]/80 dark:hover:text-[#00f0ff] cursor-pointer"
                >
                  Auto
                </button>
              )}
            </div>
            <input
              type="number"
              value={displayedAccuracy}
              onChange={(e) => setAccuracyOverride(e.target.value)}
              placeholder="85.53"
              min="0"
              max="100"
              step="any"
              className="hud-input w-full rounded-lg px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300 font-semibold"
            />
          </div>
        </div>

        {/* Relational DB References (Optional Project / Mission Foreign Keys) */}
        {(projects.length > 0 || missions.length > 0) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {projects.length > 0 && (
              <div>
                <label className="font-hud text-[8px] tracking-[1.5px] text-slate-600 dark:text-slate-400 uppercase block mb-1 font-semibold">
                  Link Project (FK)
                </label>
                <select
                  value={selectedProjectId}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  className="hud-input w-full rounded-lg px-2.5 py-2 text-xs"
                >
                  <option value="">-- Optional Project --</option>
                  {projects.map((p) => (
                    <option key={p.id} value={String(p.id)}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {missions.length > 0 && (
              <div>
                <label className="font-hud text-[8px] tracking-[1.5px] text-slate-600 dark:text-slate-400 uppercase block mb-1 font-semibold">
                  Link Mission (FK)
                </label>
                <select
                  value={selectedMissionId}
                  onChange={(e) => setSelectedMissionId(e.target.value)}
                  className="hud-input w-full rounded-lg px-2.5 py-2 text-xs"
                >
                  <option value="">-- Optional Mission --</option>
                  {missions.map((m) => (
                    <option key={m.id} value={String(m.id)}>
                      {m.title}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        {/* Live Telemetry Preview Bar */}
        {(computedPercentage !== null || correctCount !== null || percentile !== '') && (
          <div className="p-2.5 rounded-xl bg-purple-50 dark:bg-black/40 border border-purple-200 dark:border-purple-500/20 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 font-data text-[11px] text-slate-700 dark:text-slate-300">
              {computedPercentage !== null && (
                <span>
                  Score %: <strong className="text-purple-700 dark:text-purple-300">{computedPercentage}%</strong>
                </span>
              )}
              {correctCount !== null && (
                <span>
                  Correct: <strong className="text-emerald-700 dark:text-emerald-300">{correctCount}</strong>
                </span>
              )}
              {displayedAccuracy !== '' && (
                <span>
                  Accuracy: <strong className="text-amber-700 dark:text-amber-300">{displayedAccuracy}%</strong>
                </span>
              )}
              {percentile !== '' && (
                <span>
                  Percentile: <strong className="text-sky-700 dark:text-[#00f0ff]">{percentile}%ile</strong>
                </span>
              )}
            </div>
            {(percentile !== '' || computedPercentage !== null) && (
              <div className="h-1.5 rounded-full bg-slate-200 dark:bg-white/5 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.max(0, Number(percentile !== '' ? percentile : computedPercentage ?? 0)),
                    )}%`,
                    background: 'linear-gradient(90deg, #9333ea, #0284c7)',
                  }}
                />
              </div>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-2.5 rounded-lg font-hud text-[10px] tracking-wider flex items-center justify-center gap-2 bg-purple-600/12 hover:bg-purple-600/20 text-purple-700 border border-purple-600/35 dark:bg-purple-500/10 dark:text-[#c084fc] dark:border-purple-500/40 transition-all cursor-pointer"
        >
          <Send className="w-3 h-3" />
          {success ? '// TEST RECORDED //' : submitting ? '// TRANSMITTING... //' : '// SUBMIT TEST ENTRY //'}
        </button>
      </form>

      <button
        type="button"
        onClick={onManageTests ?? (() => window.open('/super-master/collections/test-scores', '_blank'))}
        className="hud-btn w-full py-2 rounded-lg text-[9px] tracking-wider flex items-center justify-center gap-2 cursor-pointer"
      >
        <ListChecks className="w-3 h-3" />
        MANAGE ALL TESTS
      </button>
    </div>
  )
}
