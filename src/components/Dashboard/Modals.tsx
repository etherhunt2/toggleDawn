'use client'

import React, { useState } from 'react'
import {
  X,
  Target,
  FilePlus,
  Repeat,
  Clock,
  Check,
  User,
  ShieldCheck,
  Timer,
  FlaskConical,
  ArrowLeft,
} from 'lucide-react'
import { TimeLogForm } from './TimeLogForm'
import { TestEntryForm } from './TestEntryForm'

export type DashboardModalType =
  | 'capture'
  | 'camera'
  | 'goal'
  | 'note'
  | 'habit'
  | 'time'
  | 'time-log'
  | 'test-entry'
  | 'profile'
  | null

interface RelationOption {
  id: number | string
  title: string
}

export interface ModalsProps {
  modalType: DashboardModalType
  onClose: () => void
  onSwitchModal?: (modal: DashboardModalType) => void
  userPreferences?: any
  onSaveItem?: (type: string, data: any) => void
  projects?: RelationOption[]
  missions?: RelationOption[]
}

export const DashboardModals: React.FC<ModalsProps> = ({
  modalType,
  onClose,
  onSwitchModal,
  userPreferences,
  onSaveItem,
  projects = [],
  missions = [],
}) => {
  const [noteTitle, setNoteTitle] = useState('')
  const [noteBody, setNoteBody] = useState('')
  const [goalTitle, setGoalTitle] = useState('')
  const [goalHours, setGoalHours] = useState('40')
  const [habitName, setHabitName] = useState('')
  const [timeCategory, setTimeCategory] = useState('Study')
  const [timeMinutes, setTimeMinutes] = useState('45')
  const [savedSuccess, setSavedSuccess] = useState(false)

  if (!modalType || modalType === 'camera') return null

  const isEmbeddedForm = modalType === 'time-log' || modalType === 'test-entry'

  const handleSave = (type: string, data: any) => {
    onSaveItem?.(type, data)
    setSavedSuccess(true)
    setTimeout(() => {
      setSavedSuccess(false)
      onClose()
    }, 1200)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 dark:bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
      <div
        className={`hud-card-3d corner-brackets relative w-full ${
          modalType === 'test-entry' ? 'max-w-2xl' : 'max-w-md'
        } max-h-[90vh] overflow-y-auto hud-scroll p-6 text-slate-900 dark:text-slate-100`}
      >
        {isEmbeddedForm ? (
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-200 dark:border-[#00f0ff]/10">
            <button
              type="button"
              onClick={() => onSwitchModal?.('capture')}
              className="inline-flex items-center gap-1.5 font-hud text-[9px] tracking-[2px] text-sky-700 hover:text-sky-900 dark:text-[#00f0ff]/70 dark:hover:text-[#00f0ff] uppercase transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Quick Capture
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 text-slate-500 hover:text-slate-900 hover:border-sky-400 dark:bg-[#00f0ff]/5 dark:border-[#00f0ff]/10 dark:text-[#00f0ff]/50 dark:hover:text-[#00f0ff] dark:hover:border-[#00f0ff]/30 flex items-center justify-center transition-all cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          /* Close Button */
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="absolute top-4 right-4 w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 text-slate-500 hover:text-slate-900 hover:border-sky-400 dark:bg-[#00f0ff]/5 dark:border-[#00f0ff]/10 dark:text-[#00f0ff]/50 dark:hover:text-[#00f0ff] dark:hover:border-[#00f0ff]/30 flex items-center justify-center transition-all z-10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        {/* Success Banner */}
        {savedSuccess && (
          <div className="absolute inset-x-0 top-0 bg-sky-100 border-b border-sky-300 text-sky-800 dark:bg-[#00f0ff]/10 dark:border-[#00f0ff]/20 dark:text-[#00f0ff] font-hud py-2 text-center text-[9px] tracking-[2px] uppercase flex items-center justify-center gap-1.5 z-20">
            <Check className="w-3.5 h-3.5" /> OPERATION SUCCESSFUL
          </div>
        )}

        {/* 1. Quick Capture Menu */}
        {modalType === 'capture' && (
          <div>
            <h3 className="font-hud text-sm tracking-wider text-sky-700 dark:text-[#00f0ff] text-glow-cyan uppercase mb-1 font-bold">Quick Capture</h3>
            <p className="font-body text-xs text-slate-600 dark:text-slate-400 mb-5">
              ADHD-friendly brain dump. Capture your idea instantly with zero friction.
            </p>

            <div className="grid grid-cols-2 gap-3 mb-4">
              {[
                { key: 'note' as const, icon: FilePlus, label: 'New Note', sub: 'Brain dump', color: 'emerald' },
                { key: 'time' as const, icon: Clock, label: 'Log Time', sub: 'Track focus', color: 'amber' },
                { key: 'goal' as const, icon: Target, label: 'Add Goal', sub: 'Set target', color: 'cyan' },
                { key: 'habit' as const, icon: Repeat, label: 'Add Habit', sub: 'Build streak', color: 'purple' },
                { key: 'time-log' as const, icon: Timer, label: 'Add Time Log', sub: 'OPS entry', color: 'orange' },
                { key: 'test-entry' as const, icon: FlaskConical, label: 'Add Test', sub: 'Test score', color: 'fuchsia' },
              ].map((item) => {
                const iconColors: Record<string, string> = {
                  emerald: 'text-emerald-700 bg-emerald-100 dark:text-emerald-400 dark:bg-emerald-500/10',
                  amber: 'text-amber-700 bg-amber-100 dark:text-amber-400 dark:bg-amber-500/10',
                  cyan: 'text-sky-700 bg-sky-100 dark:text-[#00f0ff] dark:bg-[#00f0ff]/10',
                  purple: 'text-purple-700 bg-purple-100 dark:text-purple-400 dark:bg-purple-500/10',
                  orange: 'text-orange-700 bg-orange-100 dark:text-orange-400 dark:bg-orange-500/10',
                  fuchsia: 'text-fuchsia-700 bg-fuchsia-100 dark:text-fuchsia-400 dark:bg-fuchsia-500/10',
                }
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => onSwitchModal?.(item.key)}
                    className="hud-card flex items-center gap-3 p-3.5 text-left transition-all group cursor-pointer"
                  >
                    <div className={`w-9 h-9 rounded-lg shrink-0 ${iconColors[item.color]} flex items-center justify-center group-hover:scale-110 transition-transform`}>
                      <item.icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <span className="font-hud text-[9px] tracking-wider block text-slate-900 dark:text-slate-200 uppercase truncate font-bold">{item.label}</span>
                      <span className="font-data text-[10px] text-slate-500 block truncate">{item.sub}</span>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* 1b. Add Time Log (TimeLogForm) */}
        {modalType === 'time-log' && (
          <TimeLogForm
            embedded
            onSubmitLog={(data) => handleSave('time-log', data)}
          />
        )}

        {/* 1c. Add Test Score (TestEntryForm) */}
        {modalType === 'test-entry' && (
          <TestEntryForm
            embedded
            projects={projects}
            missions={missions}
            onSubmitScore={(data) => handleSave('test-entry', data)}
          />
        )}

        {/* 3. Goal Modal */}
        {modalType === 'goal' && (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Target className="w-5 h-5 text-sky-600 dark:text-[#00f0ff]" />
              <h3 className="font-hud text-sm tracking-wider text-sky-700 dark:text-[#00f0ff] text-glow-cyan uppercase font-bold">New Objective</h3>
            </div>
            <p className="font-body text-xs text-slate-600 dark:text-slate-400 mb-4">
              Break down your major ambition into achievable target hours.
            </p>

            <div className="space-y-3 mb-5">
              <div>
                <label className="font-hud text-[8px] tracking-[2px] text-sky-700 dark:text-[#00f0ff]/50 uppercase block mb-1.5 font-semibold">Goal Title</label>
                <input
                  type="text"
                  value={goalTitle}
                  onChange={(e) => setGoalTitle(e.target.value)}
                  placeholder="e.g. Master Organic Chemistry Reactions"
                  className="hud-input w-full rounded-lg px-3 py-2.5 text-xs"
                />
              </div>
              <div>
                <label className="font-hud text-[8px] tracking-[2px] text-sky-700 dark:text-[#00f0ff]/50 uppercase block mb-1.5 font-semibold">Target Hours</label>
                <input
                  type="number"
                  value={goalHours}
                  onChange={(e) => setGoalHours(e.target.value)}
                  className="hud-input w-full rounded-lg px-3 py-2.5 text-xs"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleSave('goal', { title: goalTitle || 'New Study Goal', hours: goalHours })}
              className="hud-btn w-full py-2.5 rounded-lg text-[10px] tracking-wider cursor-pointer"
            >
              {'// LOCK OBJECTIVE //'}
            </button>
          </div>
        )}

        {/* 4. Note Modal */}
        {modalType === 'note' && (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <FilePlus className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <h3 className="font-hud text-sm tracking-wider text-emerald-700 dark:text-emerald-400 uppercase font-bold">File Briefing</h3>
            </div>
            <p className="font-body text-xs text-slate-600 dark:text-slate-400 mb-4">
              Add a quick note or chapter summary directly to your study silo.
            </p>

            <div className="space-y-3 mb-5">
              <input
                type="text"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="Note Title (e.g. Thermodynamics Laws)"
                className="hud-input w-full rounded-lg px-3 py-2.5 text-xs"
              />
              <textarea
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
                placeholder="Write your note, key equations, or key reminders..."
                rows={4}
                className="hud-input w-full rounded-lg p-3 text-xs resize-none"
              />
            </div>

            <button
              type="button"
              onClick={() => handleSave('note', { title: noteTitle || 'Quick ADHD Note', content: noteBody })}
              className="w-full py-2.5 rounded-lg font-hud text-[10px] tracking-wider bg-emerald-600/12 hover:bg-emerald-600/20 text-emerald-700 border border-emerald-600/35 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/30 transition-all cursor-pointer"
            >
              {'// FILE BRIEFING //'}
            </button>
          </div>
        )}

        {/* 5. Habit Modal */}
        {modalType === 'habit' && (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Repeat className="w-5 h-5 text-purple-600 dark:text-purple-400" />
              <h3 className="font-hud text-sm tracking-wider text-purple-700 dark:text-purple-400 uppercase font-bold">New Protocol</h3>
            </div>
            <p className="font-body text-xs text-slate-600 dark:text-slate-400 mb-4">
              Includes ToggleDawn&apos;s 1-day forgiveness buffer so missed days never reset your momentum.
            </p>

            <div className="space-y-3 mb-5">
              <div>
                <label className="font-hud text-[8px] tracking-[2px] text-purple-700 dark:text-purple-400/50 uppercase block mb-1.5 font-semibold">Protocol Name</label>
                <input
                  type="text"
                  value={habitName}
                  onChange={(e) => setHabitName(e.target.value)}
                  placeholder="e.g. 30 Mins Physics Problem Practice"
                  className="hud-input w-full rounded-lg px-3 py-2.5 text-xs"
                  style={{ borderColor: 'rgba(147, 51, 234, 0.28)' }}
                />
              </div>
              <div className="hud-card p-3 flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-400">
                <ShieldCheck className="w-5 h-5 text-purple-600 dark:text-purple-400 shrink-0" />
                <span className="font-body">ADHD forgiveness buffer active: 1 missed day allowed per streak.</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleSave('habit', { name: habitName || 'Daily Deep Study' })}
              className="w-full py-2.5 rounded-lg font-hud text-[10px] tracking-wider bg-purple-600/12 hover:bg-purple-600/20 text-purple-700 border border-purple-600/35 dark:bg-purple-500/10 dark:text-purple-400 dark:border-purple-500/30 transition-all cursor-pointer"
            >
              {'// ACTIVATE PROTOCOL //'}
            </button>
          </div>
        )}

        {/* 6. Time Log Modal */}
        {modalType === 'time' && (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              <h3 className="font-hud text-sm tracking-wider text-amber-700 dark:text-amber-400 text-glow-amber uppercase font-bold">Log Ops Time</h3>
            </div>
            <p className="font-body text-xs text-slate-600 dark:text-slate-400 mb-4">
              Record time spent studying, revising, or solving practice tests.
            </p>

            <div className="grid grid-cols-2 gap-3 mb-5">
              <div>
                <label className="font-hud text-[8px] tracking-[2px] text-amber-700 dark:text-amber-400/50 uppercase block mb-1.5 font-semibold">Category</label>
                <select
                  value={timeCategory}
                  onChange={(e) => setTimeCategory(e.target.value)}
                  className="hud-input w-full rounded-lg px-3 py-2.5 text-xs"
                >
                  <option value="Study">Study</option>
                  <option value="Revision">Revision</option>
                  <option value="Test Practice">Test Practice</option>
                  <option value="Reading">Reading</option>
                </select>
              </div>
              <div>
                <label className="font-hud text-[8px] tracking-[2px] text-amber-700 dark:text-amber-400/50 uppercase block mb-1.5 font-semibold">Minutes</label>
                <input
                  type="number"
                  value={timeMinutes}
                  onChange={(e) => setTimeMinutes(e.target.value)}
                  className="hud-input w-full rounded-lg px-3 py-2.5 text-xs"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleSave('time', { category: timeCategory, minutes: timeMinutes })}
              className="w-full py-2.5 rounded-lg font-hud text-[10px] tracking-wider bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 border border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/30 transition-all cursor-pointer"
            >
              {'// RECORD OPS LOG //'}
            </button>
          </div>
        )}

        {/* 7. Profile Modal */}
        {modalType === 'profile' && (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <User className="w-5 h-5 text-sky-600 dark:text-[#00f0ff]" />
              <h3 className="font-hud text-sm tracking-wider text-sky-700 dark:text-[#00f0ff] text-glow-cyan uppercase font-bold">Operator Profile</h3>
            </div>
            <p className="font-body text-xs text-slate-600 dark:text-slate-400 mb-4">
              Fine-tune your cognitive load settings.
            </p>

            <div className="space-y-3 text-xs text-slate-700 dark:text-slate-300 mb-5">
              <div className="hud-card p-3 flex justify-between items-center">
                <span className="font-body">Daily Target Goal:</span>
                <span className="font-data text-sky-700 dark:text-[#00f0ff] font-bold">
                  {userPreferences?.dailyGoalHours || 8} Hours
                </span>
              </div>
              <div className="hud-card p-3 flex justify-between items-center">
                <span className="font-body">Streak Forgiveness Buffer:</span>
                <span className="font-data text-sky-700 dark:text-[#00f0ff] font-bold">
                  {userPreferences?.streakForgivenessBuffer ?? 1} Days
                </span>
              </div>
              <div className="hud-card p-3 flex justify-between items-center">
                <span className="font-body">Notifications:</span>
                <span className="font-data text-emerald-700 dark:text-emerald-400 font-bold">Enabled</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="hud-btn w-full py-2.5 rounded-lg text-[10px] tracking-wider cursor-pointer"
            >
              {'// CLOSE DOSSIER //'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
