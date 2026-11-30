'use client'

/**
 * NetworkStatusBadge
 * ==================
 * Cyberpunk HUD indicator showing:
 *   - Online/Offline status
 *   - Pending write-queue depth (writes buffered in Redis)
 *   - Sync in-progress spinner
 *
 * Displays only when there's something notable to show (offline, or pending > 0).
 */

import { useEffect, useState } from 'react'
import { useNetworkStatus } from '@/hooks/useNetworkStatus'

export function NetworkStatusBadge() {
  const [mounted, setMounted] = useState(false)
  const { isOnline, isSyncing, pendingWrites, triggerSync } = useNetworkStatus()

  useEffect(() => {
    setMounted(true)
  }, [])

  // If not mounted yet or fully online and nothing pending, stay hidden
  if (!mounted || (isOnline && pendingWrites === 0 && !isSyncing)) return null

  return (
    <div
      className={`fixed bottom-4 right-4 z-50 flex items-center gap-2 px-3 py-2 rounded border text-xs font-data uppercase tracking-widest transition-all shadow-md ${!isOnline
        ? 'bg-rose-50 border-rose-400 text-rose-800 dark:bg-black dark:border-red-500 dark:text-red-400'
        : pendingWrites > 0
          ? 'bg-amber-50 border-amber-400 text-amber-800 dark:bg-black dark:border-amber-500 dark:text-amber-400'
          : 'bg-sky-50 border-sky-400 text-sky-800 dark:bg-black dark:border-cyan-500 dark:text-cyan-400'
        }`}
    >
      {/* Status dot */}
      <span
        className={`w-2 h-2 rounded-full ${!isOnline
          ? 'bg-red-500 animate-pulse'
          : isSyncing
            ? 'bg-sky-500 dark:bg-cyan-400 animate-ping'
            : 'bg-amber-500 animate-pulse'
          }`}
      />

      {/* Label */}
      {!isOnline && <span>Offline — writes queued</span>}
      {isOnline && isSyncing && <span>Syncing…</span>}
      {isOnline && !isSyncing && pendingWrites > 0 && (
        <span>{pendingWrites} pending sync</span>
      )}

      {/* Manual sync button */}
      {isOnline && !isSyncing && pendingWrites > 0 && (
        <button
          onClick={() => void triggerSync()}
          className="ml-1 border border-sky-500 px-1.5 py-0.5 rounded text-sky-700 hover:border-sky-700 hover:text-sky-900 dark:border-cyan-700 dark:text-cyan-400 dark:hover:border-cyan-400 dark:hover:text-cyan-200 transition-colors cursor-pointer"
        >
          Sync now
        </button>
      )}
    </div>
  )
}
