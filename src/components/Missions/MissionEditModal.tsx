'use client'

import React from 'react'
import { X } from 'lucide-react'
import { MissionEditForm } from './MissionEditForm'
import type {
  MissionCategoryOption,
  MissionDetailRecord,
  MissionProjectOption,
  MissionTypeOption,
} from '@/lib/missionDetailServer'

interface MissionEditModalProps {
  mission: MissionDetailRecord
  canEdit: boolean
  projectOptions: MissionProjectOption[]
  missionTypeOptions: MissionTypeOption[]
  categoryOptions: MissionCategoryOption[]
  onClose: () => void
  onSaved: (updated: MissionDetailRecord) => void
}

/**
 * Modal wrapper around the shared MissionEditForm (used if inline quick modal editing is desired).
 */
export const MissionEditModal: React.FC<MissionEditModalProps> = ({
  mission,
  canEdit,
  projectOptions,
  missionTypeOptions,
  categoryOptions,
  onClose,
  onSaved,
}) => {
  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-6 bg-slate-950/60 dark:bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-mission-dialog-title"
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-[#0b1220] border border-slate-200 dark:border-[#00f0ff]/30 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-white/10 bg-slate-50/90 dark:bg-black/40">
          <div>
            <h2
              id="edit-mission-dialog-title"
              className="font-hud text-sm uppercase tracking-[2px] font-bold text-slate-900 dark:text-slate-100"
            >
              Edit Mission Telemetry
            </h2>
            <p className="font-data text-[10px] text-slate-500 dark:text-slate-400">
              Update mission metadata, status, targets, streaks, and notes
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close edit mission modal"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto hud-scroll p-5">
          <MissionEditForm
            mission={mission}
            canEdit={canEdit}
            projectOptions={projectOptions}
            missionTypeOptions={missionTypeOptions}
            categoryOptions={categoryOptions}
            onCancel={onClose}
            onSaved={onSaved}
          />
        </div>
      </div>
    </div>
  )
}
