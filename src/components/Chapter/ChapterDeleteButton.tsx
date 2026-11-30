'use client'

import React, { useState } from 'react'
import { Loader2, Trash2 } from 'lucide-react'

interface ChapterDeleteButtonProps {
  endpoint: string
  itemLabel: string
  itemType: 'note' | 'flash card'
  onDeleted: () => void
}

/**
 * Reusable delete button for Note and Flash Card items on the Chapter page.
 * Sends an authenticated DELETE request to Payload's REST API after confirmation.
 */
export const ChapterDeleteButton: React.FC<ChapterDeleteButtonProps> = ({
  endpoint,
  itemLabel,
  itemType,
  onDeleted,
}) => {
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleDelete = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()
    event.stopPropagation()

    if (isDeleting) return

    const confirmed = window.confirm(
      `Delete ${itemType} "${itemLabel}"? This action cannot be undone.`,
    )
    if (!confirmed) return

    setIsDeleting(true)
    setError(null)

    try {
      const response = await fetch(endpoint, {
        method: 'DELETE',
        credentials: 'include',
      })

      if (!response.ok) {
        const body = await response.json().catch(() => null)
        const message =
          body?.errors?.[0]?.message || body?.message || `Failed to delete ${itemType}`
        throw new Error(message)
      }

      onDeleted()
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to delete ${itemType}`)
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="flex flex-col items-end gap-1 shrink-0">
      <button
        type="button"
        onClick={handleDelete}
        disabled={isDeleting}
        aria-label={`Delete ${itemType} ${itemLabel}`}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/50 hover:border-red-300 dark:hover:border-red-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isDeleting ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <Trash2 className="w-3.5 h-3.5" />
        )}
        <span>{isDeleting ? 'Deleting...' : 'Delete'}</span>
      </button>
      {error && (
        <span role="alert" className="text-[11px] text-red-600 dark:text-red-400">
          {error}
        </span>
      )}
    </div>
  )
}
