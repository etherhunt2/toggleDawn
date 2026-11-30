'use client'

import React from 'react'
import Link from 'next/link'
import { ArrowLeft, Check, Loader2, Pencil, X } from 'lucide-react'

export interface DetailBreadcrumbItem {
  label: string
  href?: string
}

interface DetailTopActionsBarProps {
  breadcrumbs: DetailBreadcrumbItem[]
  backHref: string
  backLabel: string
  canEdit: boolean
  isEditing: boolean
  isSaving: boolean
  editLabel: string
  onStartEdit: () => void
  onCancelEdit: () => void
  onSaveEdit: () => void
}

/**
 * Shared top navigation + Edit/Save/Cancel bar for Single Note and Single Flash Card pages.
 */
export const DetailTopActionsBar: React.FC<DetailTopActionsBarProps> = ({
  breadcrumbs,
  backHref,
  backLabel,
  canEdit,
  isEditing,
  isSaving,
  editLabel,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
}) => {
  return (
    <div className="mb-6 space-y-4">
      <nav aria-label="Breadcrumb" className="text-sm text-slate-600 dark:text-muted-foreground flex items-center flex-wrap gap-y-1">
        {breadcrumbs.map((crumb, index) => (
          <React.Fragment key={`${crumb.label}-${index}`}>
            {index > 0 && <span className="mx-2 text-slate-400 dark:text-muted-foreground/60">/</span>}
            {crumb.href ? (
              <Link
                href={crumb.href}
                className="hover:underline hover:text-sky-700 dark:hover:text-foreground transition-colors"
              >
                {crumb.label}
              </Link>
            ) : (
              <span className="font-medium text-slate-900 dark:text-foreground">{crumb.label}</span>
            )}
          </React.Fragment>
        ))}
      </nav>

      <div className="flex items-center justify-between gap-3 flex-wrap pb-4 border-b border-slate-200 dark:border-border">
        <Link
          href={backHref}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium border border-slate-200 dark:border-border bg-white dark:bg-card/80 text-slate-700 dark:text-foreground hover:bg-slate-50 dark:hover:bg-muted transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{backLabel}</span>
        </Link>

        {canEdit && (
          <div className="flex items-center gap-2">
            {!isEditing ? (
              <button
                key="edit-btn"
                type="button"
                onClick={onStartEdit}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-sky-600 text-white hover:bg-sky-700 dark:bg-primary dark:text-primary-foreground dark:hover:bg-primary/90 shadow-xs transition-colors cursor-pointer"
              >
                <Pencil className="w-4 h-4" />
                <span>{editLabel}</span>
              </button>
            ) : (
              <>
                <button
                  key="cancel-btn"
                  type="button"
                  onClick={onCancelEdit}
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium border border-slate-300 dark:border-border bg-white dark:bg-card text-slate-700 dark:text-foreground hover:bg-slate-50 dark:hover:bg-muted transition-colors cursor-pointer disabled:opacity-50"
                >
                  <X className="w-4 h-4" />
                  <span>Cancel</span>
                </button>
                <button
                  key="save-btn"
                  type="button"
                  onClick={onSaveEdit}
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400 shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isSaving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4" />
                  )}
                  <span>{isSaving ? 'Saving...' : 'Save Changes'}</span>
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
