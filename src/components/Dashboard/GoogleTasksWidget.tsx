'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CornerDownRight,
  Edit3,
  FolderPlus,
  ListTodo,
  Loader2,
  MoreVertical,
  Plus,
  RefreshCw,
  Trash2,
  Calendar,
  ArrowUpFromLine,
  ArrowUp,
  X,
  Lock,
  WifiOff,
  AlertTriangle,
  CloudUpload,
} from 'lucide-react'
import { useAuthStore } from '@/stores/useAuthStore'
import { useOfflineStore } from '@/stores/useOfflineStore'
import {
  cacheGoogleTaskItemsOffline,
  cacheGoogleTaskListsOffline,
  loadOfflineGoogleTasksView,
  recordOfflineGoogleTaskToggle,
  syncOfflineGoogleTaskToggles,
} from '@/lib/googleTasksOffline'

export interface GoogleTaskListDTO {
  id: string
  title: string
  updated?: string
}

export interface GoogleTaskItemDTO {
  id: string
  title: string
  updated?: string
  parent?: string
  position?: string
  notes?: string
  status: 'needsAction' | 'completed'
  due?: string
  completed?: string
}

type ConnectionReason =
  | 'loading'
  | 'connected'
  | 'unauthenticated'
  | 'not_configured'
  | 'not_google_user'
  | 'missing_tasks_scope'
  | 'token_expired'
  | 'offline'
  | 'api_error'

interface GoogleTasksWidgetProps {
  onTaskCompleted?: (title: string) => void
}

function toInputDate(iso?: string): string {
  if (!iso) return ''
  const match = iso.match(/^(\d{4}-\d{2}-\d{2})/)
  return match ? match[1]! : ''
}

function getTodayYMD(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function getTomorrowYMD(): string {
  const d = new Date(Date.now() + 86_400_000)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function formatDueChip(
  iso?: string,
  todayYmd?: string,
): { label: string; isOverdue: boolean; isToday: boolean } | null {
  const ymd = toInputDate(iso)
  if (!ymd) return null
  const today = todayYmd || getTodayYMD()
  const tomorrow = getTomorrowYMD()
  if (ymd === today) return { label: 'Today', isOverdue: false, isToday: true }
  if (ymd === tomorrow) return { label: 'Tomorrow', isOverdue: false, isToday: false }
  const isOverdue = ymd < today
  const [y, m, d] = ymd.split('-').map(Number)
  const dateObj = new Date(y!, m! - 1, d!)
  const formatted = dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  return { label: formatted, isOverdue, isToday: false }
}

const GOOGLE_G_ICON = (
  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.3 0 6.08-1.09 8.105-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.225 1.18-3.24 0-5.98-2.19-6.96-5.13H1.03v3.14C3.045 21.18 7.21 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.04 14.04A7.22 7.22 0 0 1 4.66 12c0-.71.13-1.4.38-2.04V6.82H1.03A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.03 5.18l4.01-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.075 1.19 15.295 0 12 0 7.21 0 3.045 2.82 1.03 6.82l4.01 3.14c.98-2.94 3.72-5.21 6.96-5.21Z"
    />
  </svg>
)

export const GoogleTasksWidget: React.FC<GoogleTasksWidgetProps> = ({ onTaskCompleted }) => {
  const user = useAuthStore((s) => s.user)
  const userId = user?.id
  const userAuthProvider = user?.authProvider
  const isOnline = useOfflineStore((s) => s.isOnline)
  const refreshPendingCount = useOfflineStore((s) => s.refreshPendingCount)
  const isOfflineMode = !isOnline

  const [connectionState, setConnectionState] = useState<ConnectionReason>('loading')
  const [statusMessage, setStatusMessage] = useState<string>('')
  const [errorBanner, setErrorBanner] = useState<string | null>(null)
  const [syncNotice, setSyncNotice] = useState<string | null>(null)
  const [pendingTickCount, setPendingTickCount] = useState(0)

  const [lists, setLists] = useState<GoogleTaskListDTO[]>([])
  const [activeListId, setActiveListId] = useState<string>('')
  const activeListIdRef = useRef<string>('')
  const [tasks, setTasks] = useState<GoogleTaskItemDTO[]>([])
  const syncLockRef = useRef(false)

  useEffect(() => {
    activeListIdRef.current = activeListId
  }, [activeListId])

  const [loadingTasks, setLoadingTasks] = useState(false)
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({})

  // Sort & Completed accordion state
  const [sortBy, setSortBy] = useState<'order' | 'due'>('order')
  const [showCompleted, setShowCompleted] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  // Add Task state (Online only)
  const [isAddOpen, setIsAddOpen] = useState(false)
  const [addParentId, setAddParentId] = useState<string | null>(null)
  const [newTitle, setNewTitle] = useState('')
  const [newNotes, setNewNotes] = useState('')
  const [newDue, setNewDue] = useState('')
  const [creatingTask, setCreatingTask] = useState(false)

  // Edit Task inline state (Online only)
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editNotes, setEditNotes] = useState('')
  const [editDue, setEditDue] = useState('')
  const [savingEdit, setSavingEdit] = useState(false)

  // Task List CRUD dialogs inside widget (Online only)
  const [listActionMode, setListActionMode] = useState<'create' | 'rename' | 'delete' | null>(null)
  const [listTitleInput, setListTitleInput] = useState('')
  const [listSaving, setListSaving] = useState(false)

  // Close all Create / Edit / List CRUD panels automatically whenever switching offline
  useEffect(() => {
    if (!isOfflineMode) return
    const rafId = window.requestAnimationFrame(() => {
      setIsAddOpen(false)
      setAddParentId(null)
      setEditingTaskId(null)
      setListActionMode(null)
      setMenuOpen(false)
    })
    return () => window.cancelAnimationFrame(rafId)
  }, [isOfflineMode])

  // Stable today string hydrated on client
  const [todayYmd, setTodayYmd] = useState<string>('')
  useEffect(() => {
    const id = window.requestAnimationFrame(() => setTodayYmd(getTodayYMD()))
    return () => window.cancelAnimationFrame(id)
  }, [])

  const applyOfflineCacheView = useCallback(
    async (preferredListId?: string): Promise<boolean> => {
      if (!userId || userAuthProvider !== 'google') return false
      const offlineView = await loadOfflineGoogleTasksView(userId)
      setPendingTickCount(offlineView.pendingCount)

      const hasCachedLists = offlineView.lists.length > 0
      const cachedListIds = Object.keys(offlineView.tasksByList)
      if (!hasCachedLists && cachedListIds.length === 0) {
        return false
      }

      const resolvedLists =
        hasCachedLists
          ? offlineView.lists
          : cachedListIds.map((id) => ({ id, title: id === '@default' ? 'My Tasks' : 'Tasks' }))

      const targetList =
        preferredListId &&
          (resolvedLists.some((l) => l.id === preferredListId) ||
            Boolean(offlineView.tasksByList[preferredListId]))
          ? preferredListId
          : resolvedLists[0]?.id || cachedListIds[0] || '@default'

      setLists(resolvedLists)
      setActiveListId(targetList)
      setTasks(offlineView.tasksByList[targetList] ?? [])
      setConnectionState('connected')
      setStatusMessage('')
      return true
    },
    [userAuthProvider, userId],
  )

  const flushPendingTicks = useCallback(async () => {
    if (!userId || userAuthProvider !== 'google' || !isOnline) return 0
    if (syncLockRef.current) return 0
    syncLockRef.current = true
    try {
      const res = await syncOfflineGoogleTaskToggles(userId)
      await refreshPendingCount()
      setPendingTickCount(res.failedCount)
      if (res.syncedCount > 0) {
        setSyncNotice(`Synced ${res.syncedCount} offline task toggle${res.syncedCount > 1 ? 's' : ''} with Google`)
        window.setTimeout(() => setSyncNotice(null), 3500)
      }
      return res.syncedCount
    } finally {
      syncLockRef.current = false
    }
  }, [isOnline, refreshPendingCount, userAuthProvider, userId])

  const fetchTasksForList = useCallback(
    async (listId: string) => {
      if (!listId) return

      // Offline PWA mode -> strictly serve cached list tasks for View + Tick/Untick
      if (!isOnline) {
        setLoadingTasks(true)
        try {
          await applyOfflineCacheView(listId)
        } finally {
          setLoadingTasks(false)
        }
        return
      }

      setLoadingTasks(true)
      setErrorBanner(null)
      try {
        const res = await fetch(`/api/google-tasks/tasks?listId=${encodeURIComponent(listId)}`, {
          credentials: 'include',
          cache: 'no-store',
        })
        const data = await res.json().catch(() => ({}))
        if (data.connected === false) {
          setConnectionState((data.reason as ConnectionReason) || 'not_google_user')
          setStatusMessage(data.error || 'Google account connection required.')
          setTasks([])
          return
        }
        if (!res.ok) {
          throw new Error(data.error || 'Failed to load Google Tasks')
        }
        const fetchedTasks: GoogleTaskItemDTO[] = Array.isArray(data.tasks) ? data.tasks : []
        setTasks(fetchedTasks)
        if (userId) {
          void cacheGoogleTaskItemsOffline(userId, listId, fetchedTasks)
        }
      } catch (err) {
        // Fallback to cached view if connectivity dropped mid-request
        const showedCache = await applyOfflineCacheView(listId)
        if (!showedCache) {
          setErrorBanner(err instanceof Error ? err.message : 'Could not load tasks')
        }
      } finally {
        setLoadingTasks(false)
      }
    },
    [applyOfflineCacheView, isOnline, userId],
  )

  const loadListsAndTasks = useCallback(async () => {
    if (!isOnline) {
      const showedCache = await applyOfflineCacheView(activeListIdRef.current)
      if (!showedCache) {
        if (userId && userAuthProvider !== 'google') {
          setConnectionState('not_google_user')
          setStatusMessage('Sign in with your Google Account to access and manage Google Tasks.')
        } else {
          setConnectionState('offline')
          setStatusMessage(
            'Offline PWA mode — connect once while signed in with Google to cache your tasks for offline viewing and tick/untick.',
          )
        }
      }
      return
    }

    setConnectionState('loading')
    setErrorBanner(null)

    try {
      // Flush any offline tick/untick operations to Google FIRST before fetching fresh state
      await flushPendingTicks()

      const res = await fetch('/api/google-tasks/lists', {
        credentials: 'include',
        cache: 'no-store',
      })

      if (res.status === 401) {
        setConnectionState('unauthenticated')
        setStatusMessage('Please sign in with your Google Account to manage Google Tasks.')
        return
      }

      const data = await res.json().catch(() => ({}))
      if (data.connected === false) {
        setConnectionState((data.reason as ConnectionReason) || 'not_google_user')
        setStatusMessage(data.error || 'Login with a Google Account to access Google Tasks.')
        setLists([])
        setTasks([])
        return
      }

      if (!res.ok) {
        setConnectionState('api_error')
        setStatusMessage(data.error || 'Failed to connect to Google Tasks API.')
        return
      }

      const fetchedLists: GoogleTaskListDTO[] = Array.isArray(data.lists) ? data.lists : []
      setLists(fetchedLists)
      setConnectionState('connected')

      if (userId) {
        void cacheGoogleTaskListsOffline(userId, fetchedLists)
      }

      const currentList = activeListIdRef.current
      const nextListId =
        currentList && fetchedLists.some((l) => l.id === currentList)
          ? currentList
          : fetchedLists[0]?.id || '@default'

      setActiveListId(nextListId)
      await fetchTasksForList(nextListId)

      // Background-cache remaining task lists so offline view covers all lists seamlessly
      if (userId && fetchedLists.length > 1) {
        const uid = userId
        const remainingLists = fetchedLists.filter((l) => l.id !== nextListId).slice(0, 8)
        void Promise.allSettled(
          remainingLists.map(async (list) => {
            const listRes = await fetch(
              `/api/google-tasks/tasks?listId=${encodeURIComponent(list.id)}`,
              { credentials: 'include', cache: 'no-store' },
            )
            if (!listRes.ok) return
            const listData = await listRes.json().catch(() => ({}))
            if (Array.isArray(listData.tasks)) {
              await cacheGoogleTaskItemsOffline(uid, list.id, listData.tasks)
            }
          }),
        )
      }
    } catch (err) {
      const showedCache = await applyOfflineCacheView(activeListIdRef.current)
      if (!showedCache) {
        setConnectionState('api_error')
        setStatusMessage(err instanceof Error ? err.message : 'Unable to reach Google Tasks.')
      }
    }
  }, [applyOfflineCacheView, fetchTasksForList, flushPendingTicks, isOnline, userAuthProvider, userId])

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      void loadListsAndTasks()
    })
    return () => window.cancelAnimationFrame(rafId)
  }, [loadListsAndTasks])

  // Switch active task list (allowed online & offline in view form)
  const handleSelectList = (listId: string) => {
    setActiveListId(listId)
    setEditingTaskId(null)
    setIsAddOpen(false)
    setAddParentId(null)
    setMenuOpen(false)
    void fetchTasksForList(listId)
  }

  // Group active tasks into parent -> subtasks hierarchy, and collect completed tasks
  const { activeRootTasks, subtasksByParent, completedTasks, activeCount } = useMemo(() => {
    const active = tasks.filter((t) => t.status !== 'completed')
    const completed = tasks.filter((t) => t.status === 'completed')

    const byPosition = (a: GoogleTaskItemDTO, b: GoogleTaskItemDTO) => {
      if (sortBy === 'due') {
        const da = a.due ? new Date(a.due).getTime() : Number.MAX_SAFE_INTEGER
        const db = b.due ? new Date(b.due).getTime() : Number.MAX_SAFE_INTEGER
        if (da !== db) return da - db
      }
      return (a.position || '').localeCompare(b.position || '')
    }

    const activeIdSet = new Set(active.map((t) => t.id))
    const roots: GoogleTaskItemDTO[] = []
    const subs = new Map<string, GoogleTaskItemDTO[]>()

    for (const item of active) {
      if (item.parent && activeIdSet.has(item.parent)) {
        const arr = subs.get(item.parent) ?? []
        arr.push(item)
        subs.set(item.parent, arr)
      } else {
        roots.push(item)
      }
    }

    roots.sort(byPosition)
    for (const [, arr] of subs) {
      arr.sort(byPosition)
    }

    const sortedCompleted = [...completed].sort((a, b) => {
      const ca = a.completed ? new Date(a.completed).getTime() : 0
      const cb = b.completed ? new Date(b.completed).getTime() : 0
      return cb - ca
    })

    return {
      activeRootTasks: roots,
      subtasksByParent: subs,
      completedTasks: sortedCompleted,
      activeCount: active.length,
    }
  }, [sortBy, tasks])

  // Create Task or Subtask (Blocked while offline)
  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isOnline) return
    const title = newTitle.trim()
    if (!title || !activeListId || creatingTask) return

    setCreatingTask(true)
    setErrorBanner(null)
    try {
      const res = await fetch('/api/google-tasks/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          listId: activeListId,
          title,
          notes: newNotes.trim() || undefined,
          due: newDue || undefined,
          parent: addParentId || undefined,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || data.connected === false) {
        if (data.connected === false) {
          setConnectionState(data.reason || 'missing_tasks_scope')
          setStatusMessage(data.error || 'Re-authorization required.')
          return
        }
        throw new Error(data.error || 'Failed to create task')
      }

      if (data.task) {
        const nextTasks = [data.task as GoogleTaskItemDTO, ...tasks]
        setTasks(nextTasks)
        if (user?.id) void cacheGoogleTaskItemsOffline(user.id, activeListId, nextTasks)
      }
      setNewTitle('')
      setNewNotes('')
      setNewDue('')
      setAddParentId(null)
      setIsAddOpen(false)
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to create task')
    } finally {
      setCreatingTask(false)
    }
  }

  // Tick / Untick Task (Works both ONLINE and OFFLINE PWA via IndexedDB + Redis in-memory buffer)
  const handleToggleComplete = async (task: GoogleTaskItemDTO) => {
    if (!activeListId || busyIds[task.id]) return
    const nextStatus: 'completed' | 'needsAction' =
      task.status === 'completed' ? 'needsAction' : 'completed'

    // Optimistic update
    const prevTasks = tasks
    const nowIso = new Date().toISOString()
    const nextTasks = tasks.map((t) =>
      t.id === task.id
        ? {
          ...t,
          status: nextStatus,
          completed: nextStatus === 'completed' ? nowIso : undefined,
        }
        : t,
    )

    setBusyIds((m) => ({ ...m, [task.id]: true }))
    setErrorBanner(null)
    setTasks(nextTasks)

    const queueOfflineToggle = async () => {
      if (!user?.id) return
      await recordOfflineGoogleTaskToggle({
        userId: user.id,
        listId: activeListId,
        taskId: task.id,
        status: nextStatus,
        title: task.title,
      })
      const view = await loadOfflineGoogleTasksView(user.id)
      setPendingTickCount(view.pendingCount)
      await refreshPendingCount()
      if (nextStatus === 'completed') {
        onTaskCompleted?.(task.title)
      }
    }

    if (!isOnline) {
      try {
        await queueOfflineToggle()
      } finally {
        setBusyIds((m) => {
          const next = { ...m }
          delete next[task.id]
          return next
        })
      }
      return
    }

    try {
      const res = await fetch(`/api/google-tasks/tasks/${encodeURIComponent(task.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          listId: activeListId,
          status: nextStatus,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || data.connected === false) {
        setTasks(prevTasks)
        if (data.connected === false) {
          setConnectionState(data.reason || 'missing_tasks_scope')
          setStatusMessage(data.error || 'Authorization required.')
          return
        }
        throw new Error(data.error || 'Failed to update task status')
      }

      if (data.task) {
        const reconciled = nextTasks.map((t) =>
          t.id === task.id ? (data.task as GoogleTaskItemDTO) : t,
        )
        setTasks(reconciled)
        if (user?.id) void cacheGoogleTaskItemsOffline(user.id, activeListId, reconciled)
      }
      if (nextStatus === 'completed') {
        onTaskCompleted?.(task.title)
      }
    } catch (err) {
      // If connection dropped mid-PATCH, queue into offline Redis/IndexedDB store instead of losing toggle
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        await queueOfflineToggle()
      } else {
        setTasks(prevTasks)
        setErrorBanner(err instanceof Error ? err.message : 'Failed to update task')
      }
    } finally {
      setBusyIds((m) => {
        const next = { ...m }
        delete next[task.id]
        return next
      })
    }
  }

  // Begin editing a task (Blocked while offline)
  const startEditTask = (task: GoogleTaskItemDTO) => {
    if (!isOnline) return
    setEditingTaskId(task.id)
    setEditTitle(task.title)
    setEditNotes(task.notes || '')
    setEditDue(toInputDate(task.due))
  }

  // Save edited task (Blocked while offline)
  const handleSaveEdit = async (e: React.FormEvent, taskId: string) => {
    e.preventDefault()
    if (!isOnline) return
    const title = editTitle.trim()
    if (!title || !activeListId || savingEdit) return

    setSavingEdit(true)
    setErrorBanner(null)
    try {
      const res = await fetch(`/api/google-tasks/tasks/${encodeURIComponent(taskId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          listId: activeListId,
          title,
          notes: editNotes.trim(),
          due: editDue ? editDue : null,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || data.connected === false) {
        if (data.connected === false) {
          setConnectionState(data.reason || 'missing_tasks_scope')
          setStatusMessage(data.error || 'Authorization required.')
          return
        }
        throw new Error(data.error || 'Failed to save changes')
      }

      if (data.task) {
        const nextTasks = tasks.map((t) =>
          t.id === taskId ? (data.task as GoogleTaskItemDTO) : t,
        )
        setTasks(nextTasks)
        if (user?.id) void cacheGoogleTaskItemsOffline(user.id, activeListId, nextTasks)
      }
      setEditingTaskId(null)
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to update task')
    } finally {
      setSavingEdit(false)
    }
  }

  // Delete a single task (Blocked while offline)
  const handleDeleteTask = async (taskId: string) => {
    if (!isOnline || !activeListId || busyIds[taskId]) return
    const prevTasks = tasks
    setBusyIds((m) => ({ ...m, [taskId]: true }))
    setErrorBanner(null)
    const remaining = tasks.filter((t) => t.id !== taskId && t.parent !== taskId)
    setTasks(remaining)
    if (editingTaskId === taskId) setEditingTaskId(null)

    try {
      const res = await fetch(
        `/api/google-tasks/tasks/${encodeURIComponent(taskId)}?listId=${encodeURIComponent(activeListId)}`,
        {
          method: 'DELETE',
          credentials: 'include',
        },
      )
      const data = await res.json().catch(() => ({}))
      if (!res.ok || data.connected === false) {
        setTasks(prevTasks)
        throw new Error(data.error || 'Failed to delete task')
      }
      if (user?.id) void cacheGoogleTaskItemsOffline(user.id, activeListId, remaining)
    } catch (err) {
      setTasks(prevTasks)
      setErrorBanner(err instanceof Error ? err.message : 'Failed to delete task')
    } finally {
      setBusyIds((m) => {
        const next = { ...m }
        delete next[taskId]
        return next
      })
    }
  }

  // Move task (Blocked while offline)
  const handleMoveTask = async (taskId: string) => {
    if (!isOnline || !activeListId || busyIds[taskId]) return
    setBusyIds((m) => ({ ...m, [taskId]: true }))
    setErrorBanner(null)

    try {
      const res = await fetch(`/api/google-tasks/tasks/${encodeURIComponent(taskId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          listId: activeListId,
          move: true,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || data.connected === false) {
        throw new Error(data.error || 'Failed to reorder task')
      }
      await fetchTasksForList(activeListId)
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to move task')
    } finally {
      setBusyIds((m) => {
        const next = { ...m }
        delete next[taskId]
        return next
      })
    }
  }

  // Clear all completed tasks (Blocked while offline)
  const handleClearCompleted = async () => {
    if (!isOnline || !activeListId || completedTasks.length === 0) return
    setMenuOpen(false)
    setErrorBanner(null)
    const prevTasks = tasks
    const remaining = tasks.filter((t) => t.status !== 'completed')
    setTasks(remaining)

    try {
      const res = await fetch('/api/google-tasks/clear', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ listId: activeListId }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || data.connected === false) {
        setTasks(prevTasks)
        throw new Error(data.error || 'Failed to clear completed tasks')
      }
      if (user?.id) void cacheGoogleTaskItemsOffline(user.id, activeListId, remaining)
    } catch (err) {
      setTasks(prevTasks)
      setErrorBanner(err instanceof Error ? err.message : 'Failed to clear completed tasks')
    }
  }

  // Task List CRUD (Blocked while offline)
  const handleSubmitListAction = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isOnline || !listActionMode || listSaving) return
    setListSaving(true)
    setErrorBanner(null)

    try {
      if (listActionMode === 'create') {
        const title = listTitleInput.trim()
        if (!title) return
        const res = await fetch('/api/google-tasks/lists', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ title }),
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok || !data.list) throw new Error(data.error || 'Could not create list')
        const updatedLists = [...lists, data.list as GoogleTaskListDTO]
        setLists(updatedLists)
        setActiveListId(data.list.id)
        setTasks([])
        if (user?.id) void cacheGoogleTaskListsOffline(user.id, updatedLists)
      } else if (listActionMode === 'rename' && activeListId) {
        const title = listTitleInput.trim()
        if (!title) return
        const res = await fetch(`/api/google-tasks/lists/${encodeURIComponent(activeListId)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ title }),
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok || !data.list) throw new Error(data.error || 'Could not rename list')
        const updatedLists = lists.map((l) =>
          l.id === activeListId ? (data.list as GoogleTaskListDTO) : l,
        )
        setLists(updatedLists)
        if (user?.id) void cacheGoogleTaskListsOffline(user.id, updatedLists)
      } else if (listActionMode === 'delete' && activeListId) {
        const res = await fetch(`/api/google-tasks/lists/${encodeURIComponent(activeListId)}`, {
          method: 'DELETE',
          credentials: 'include',
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(data.error || 'Cannot delete default or protected list')
        const remaining = lists.filter((l) => l.id !== activeListId)
        setLists(remaining)
        if (user?.id) void cacheGoogleTaskListsOffline(user.id, remaining)
        const nextId = remaining[0]?.id || '@default'
        setActiveListId(nextId)
        await fetchTasksForList(nextId)
      }

      setListActionMode(null)
      setListTitleInput('')
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'List operation failed')
    } finally {
      setListSaving(false)
    }
  }

  const activeList = lists.find((l) => l.id === activeListId)

  const renderTaskRow = (task: GoogleTaskItemDTO, isSubtask = false) => {
    const isCompleted = task.status === 'completed'
    const isEditing = !isOfflineMode && editingTaskId === task.id
    const dueChip = formatDueChip(task.due, todayYmd)
    const isBusy = Boolean(busyIds[task.id])

    if (isEditing) {
      return (
        <form
          key={task.id}
          onSubmit={(e) => handleSaveEdit(e, task.id)}
          className={`rounded-lg bg-slate-50 dark:bg-black/50 border border-sky-500/40 dark:border-[#00f0ff]/35 p-2.5 space-y-2 w-full max-w-[360px] ${isSubtask ? 'ml-5' : ''
            }`}
        >
          <input
            type="text"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            placeholder="Task title"
            required
            className="hud-input w-full rounded px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
          />
          <textarea
            value={editNotes}
            onChange={(e) => setEditNotes(e.target.value)}
            placeholder="Add details / notes..."
            rows={2}
            className="hud-input w-full rounded px-2.5 py-1.5 text-[11px] resize-none text-slate-800 dark:text-slate-200"
          />
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              type="date"
              value={editDue}
              onChange={(e) => setEditDue(e.target.value)}
              className="hud-input rounded px-2 py-1 text-[10px] font-data"
            />
            <button
              type="button"
              onClick={() => setEditDue(todayYmd || getTodayYMD())}
              className="px-2 py-1 rounded text-[9px] font-data bg-sky-100 text-sky-800 border border-sky-300 hover:bg-sky-200 dark:bg-[#00f0ff]/10 dark:text-[#00f0ff] dark:border-[#00f0ff]/25 dark:hover:bg-[#00f0ff]/20 cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setEditDue(getTomorrowYMD())}
              className="px-2 py-1 rounded text-[9px] font-data bg-slate-200 text-slate-700 border border-slate-300 hover:bg-slate-300 dark:bg-white/5 dark:text-slate-300 dark:border-white/10 dark:hover:bg-white/10 cursor-pointer"
            >
              Tomorrow
            </button>
            {editDue && (
              <button
                type="button"
                onClick={() => setEditDue('')}
                className="px-1.5 py-1 rounded text-[9px] font-data text-rose-700 hover:bg-rose-100 dark:text-rose-400 dark:hover:bg-rose-500/10 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setEditingTaskId(null)}
              className="px-2.5 py-1 rounded text-[10px] font-hud text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingEdit || !editTitle.trim()}
              className="px-3 py-1 rounded text-[10px] font-hud bg-sky-600 text-white hover:bg-sky-700 border border-sky-700 dark:bg-[#00f0ff]/20 dark:text-[#00f0ff] dark:border-[#00f0ff]/40 dark:hover:bg-[#00f0ff]/30 disabled:opacity-40 cursor-pointer"
            >
              {savingEdit ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      )
    }

    return (
      <div
        key={task.id}
        className={`group flex items-start justify-between gap-3 px-2.5 py-2 rounded-lg border border-transparent hover:border-sky-300 hover:bg-sky-50/70 dark:hover:border-[#00f0ff]/20 dark:hover:bg-white/[0.03] transition-colors min-w-full w-max ${isSubtask ? 'pl-8' : ''
          }`}
      >
        <div className="flex items-start gap-2.5">
          {/* Circular checkbox: ALWAYS active (online & offline PWA tick/untick) */}
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void handleToggleComplete(task)}
            aria-label={isCompleted ? `Mark "${task.title}" incomplete` : `Mark "${task.title}" completed`}
            className={`mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-all cursor-pointer ${isCompleted
              ? 'bg-sky-600 border-sky-600 text-white dark:bg-[#00f0ff] dark:border-[#00f0ff] dark:text-slate-950'
              : 'border-slate-400 hover:border-sky-600 text-transparent hover:text-sky-600/70 dark:border-slate-500 dark:hover:border-[#00f0ff] dark:hover:text-[#00f0ff]/70'
              } ${isBusy ? 'opacity-50' : ''}`}
          >
            <Check className="w-2.5 h-2.5 stroke-[3]" />
          </button>

          {/* Task details: editable online, strictly view-only while offline */}
          {isOfflineMode ? (
            <div className="text-left select-text">
              <div className="flex items-center gap-2 whitespace-nowrap">
                {isSubtask && <CornerDownRight className="w-3 h-3 text-slate-500 shrink-0" />}
                <span
                  className={`font-body text-xs sm:text-[13px] ${isCompleted ? 'line-through text-slate-400 dark:text-slate-500' : 'text-slate-900 dark:text-slate-100 font-medium'
                    }`}
                >
                  {task.title}
                </span>
                {dueChip && !isCompleted && (
                  <span
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-data text-[9px] border shrink-0 ${dueChip.isOverdue
                      ? 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/35'
                      : dueChip.isToday
                        ? 'bg-sky-100 text-sky-800 border-sky-300 dark:bg-[#00f0ff]/15 dark:text-[#00f0ff] dark:border-[#00f0ff]/35'
                        : 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-white/5 dark:text-slate-300 dark:border-white/10'
                      }`}
                  >
                    <Calendar className="w-2.5 h-2.5" />
                    {dueChip.label}
                  </span>
                )}
              </div>

              {task.notes && (
                <p className="font-data text-[10px] text-slate-600 dark:text-slate-400 mt-0.5 whitespace-nowrap">
                  {task.notes}
                </p>
              )}
            </div>
          ) : (
            <div
              onClick={() => startEditTask(task)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  startEditTask(task)
                }
              }}
              className="cursor-pointer text-left"
            >
              <div className="flex items-center gap-2 whitespace-nowrap">
                {isSubtask && <CornerDownRight className="w-3 h-3 text-slate-500 shrink-0" />}
                <span
                  className={`font-body text-xs sm:text-[13px] ${isCompleted ? 'line-through text-slate-400 dark:text-slate-500' : 'text-slate-900 dark:text-slate-100 font-medium'
                    }`}
                >
                  {task.title}
                </span>
                {dueChip && !isCompleted && (
                  <span
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-data text-[9px] border shrink-0 ${dueChip.isOverdue
                      ? 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/35'
                      : dueChip.isToday
                        ? 'bg-sky-100 text-sky-800 border-sky-300 dark:bg-[#00f0ff]/15 dark:text-[#00f0ff] dark:border-[#00f0ff]/35'
                        : 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-white/5 dark:text-slate-300 dark:border-white/10'
                      }`}
                  >
                    <Calendar className="w-2.5 h-2.5" />
                    {dueChip.label}
                  </span>
                )}
              </div>

              {task.notes && (
                <p className="font-data text-[10px] text-slate-600 dark:text-slate-400 mt-0.5 whitespace-nowrap">
                  {task.notes}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Inline CRUD actions (ONLY available online — completely removed offline) */}
        {!isOfflineMode && (
          <div className="flex items-center gap-1 shrink-0 pl-2">
            {!isCompleted && !isSubtask && (
              <button
                type="button"
                title="Add subtask"
                onClick={() => {
                  setAddParentId(task.id)
                  setIsAddOpen(true)
                }}
                className="p-1 rounded text-slate-500 hover:text-sky-700 hover:bg-sky-100 dark:hover:text-[#00f0ff] dark:hover:bg-[#00f0ff]/10 transition-colors cursor-pointer"
              >
                <CornerDownRight className="w-3.5 h-3.5" />
              </button>
            )}
            {!isCompleted && !isSubtask && sortBy === 'order' && (
              <button
                type="button"
                title="Move to top"
                onClick={() => void handleMoveTask(task.id)}
                className="p-1 rounded text-slate-500 hover:text-amber-700 hover:bg-amber-100 dark:hover:text-amber-300 dark:hover:bg-amber-500/10 transition-colors cursor-pointer"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
            )}
            {!isCompleted && isSubtask && (
              <button
                type="button"
                title="Promote to top-level task"
                onClick={() => void handleMoveTask(task.id)}
                className="p-1 rounded text-slate-500 hover:text-amber-700 hover:bg-amber-100 dark:hover:text-amber-300 dark:hover:bg-amber-500/10 transition-colors cursor-pointer"
              >
                <ArrowUpFromLine className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              title="Edit task"
              onClick={() => startEditTask(task)}
              className="p-1 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-200 dark:hover:text-slate-200 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Delete task"
              onClick={() => void handleDeleteTask(task.id)}
              className="p-1 rounded text-slate-500 hover:text-rose-700 hover:bg-rose-100 dark:hover:text-rose-400 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="hud-card corner-brackets w-full max-w-full min-w-0 h-[480px] sm:h-[520px] flex flex-col overflow-hidden relative rounded-xl backdrop-blur-xl shadow-lg dark:shadow-[0_8px_32px_rgba(0,0,0,0.4)]">
      {/* ── Header Bar (Fixed Top) ── */}
      <div className="shrink-0 px-4 pt-3.5 pb-2.5 border-b border-slate-200 dark:border-[#00f0ff]/10">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-[#4285F4]/12 border border-[#4285F4]/35 flex items-center justify-center shrink-0">
              {GOOGLE_G_ICON}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="font-hud text-[11px] sm:text-xs tracking-[2px] text-sky-700 dark:text-[#00f0ff] text-glow-cyan uppercase truncate font-bold">
                  Google Tasks
                </h3>
                {connectionState === 'connected' && (
                  <span className="font-data text-[9px] px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 border border-sky-300 dark:bg-[#00f0ff]/10 dark:text-[#00f0ff] dark:border-[#00f0ff]/25 shrink-0 font-semibold">
                    {activeCount} ACTIVE
                  </span>
                )}
                {isOfflineMode && connectionState === 'connected' && (
                  <span className="font-data text-[9px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/35 shrink-0">
                    OFFLINE
                  </span>
                )}
              </div>
              <span className="font-data text-[9px] text-slate-600 dark:text-slate-500 block truncate">
                {connectionState === 'connected'
                  ? activeList?.title || 'My Tasks'
                  : 'Google Account Synced Workspace'}
              </span>
            </div>
          </div>

          {connectionState === 'connected' && (
            <div className="flex items-center gap-1 shrink-0 relative">
              {/* Create new list disabled/hidden offline */}
              {!isOfflineMode && (
                <button
                  type="button"
                  onClick={() => {
                    setListActionMode('create')
                    setListTitleInput('')
                    setMenuOpen(false)
                  }}
                  title="Create new task list"
                  className="p-1.5 rounded-lg text-slate-500 hover:text-sky-700 hover:bg-sky-100 dark:text-slate-400 dark:hover:text-[#00f0ff] dark:hover:bg-[#00f0ff]/10 transition-colors cursor-pointer"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                </button>
              )}
              {!isOfflineMode && (
                <button
                  type="button"
                  onClick={() => void fetchTasksForList(activeListId || '@default')}
                  disabled={loadingTasks}
                  title="Sync tasks with Google"
                  className="p-1.5 rounded-lg text-slate-500 hover:text-sky-700 hover:bg-sky-100 dark:text-slate-400 dark:hover:text-[#00f0ff] dark:hover:bg-[#00f0ff]/10 transition-colors disabled:opacity-40 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingTasks ? 'animate-spin' : ''}`} />
                </button>
              )}
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                title="List & Sort options"
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200 dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                <MoreVertical className="w-3.5 h-3.5" />
              </button>

              {menuOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-48 rounded-xl bg-white dark:bg-[#071122] border border-sky-600/25 dark:border-[#00f0ff]/30 shadow-2xl p-1.5 z-30 text-xs font-data">
                  <button
                    type="button"
                    onClick={() => {
                      setSortBy((s) => (s === 'order' ? 'due' : 'order'))
                      setMenuOpen(false)
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-slate-800 dark:text-slate-200 flex items-center justify-between cursor-pointer"
                  >
                    <span>Sort: {sortBy === 'order' ? 'My order' : 'Due date'}</span>
                  </button>
                  {!isOfflineMode && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setListActionMode('rename')
                          setListTitleInput(activeList?.title || '')
                          setMenuOpen(false)
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-slate-800 dark:text-slate-200 cursor-pointer"
                      >
                        Rename list
                      </button>
                      {lists.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            setListActionMode('delete')
                            setMenuOpen(false)
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-500/15 text-rose-700 dark:text-rose-300 cursor-pointer"
                        >
                          Delete list
                        </button>
                      )}
                      {completedTasks.length > 0 && (
                        <button
                          type="button"
                          onClick={() => void handleClearCompleted()}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-500/15 text-amber-700 dark:text-amber-300 border-t border-slate-200 dark:border-white/10 mt-1 pt-2 cursor-pointer"
                        >
                          Delete all completed ({completedTasks.length})
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Horizontal List Tabs Strip (scrollable on X without stretching widget; works in offline view) */}
        {connectionState === 'connected' && lists.length > 0 && (
          <div className="mt-2.5 flex items-center gap-1.5 overflow-x-scroll overflow-y-hidden hud-scroll pb-1">
            {lists.map((list) => {
              const selected = list.id === activeListId
              return (
                <button
                  key={list.id}
                  type="button"
                  onClick={() => handleSelectList(list.id)}
                  className={`px-2.5 py-1 rounded-md font-hud text-[9px] uppercase tracking-wider whitespace-nowrap shrink-0 border transition-all cursor-pointer ${selected
                    ? 'bg-sky-100 text-sky-800 border-sky-400 dark:bg-[#00f0ff]/15 dark:text-[#00f0ff] dark:border-[#00f0ff]/45 font-bold'
                    : 'bg-slate-100 text-slate-600 border-slate-200 hover:text-slate-900 hover:border-slate-300 dark:bg-black/30 dark:text-slate-400 dark:border-white/10 dark:hover:text-slate-200 dark:hover:border-white/25'
                    }`}
                >
                  {list.title}
                </button>
              )
            })}
          </div>
        )}

        {/* Inline Task List Action Prompt (Create / Rename / Delete List — Online only) */}
        {listActionMode && connectionState === 'connected' && !isOfflineMode && (
          <form
            onSubmit={handleSubmitListAction}
            className="mt-2 p-2.5 rounded-lg bg-slate-50 dark:bg-black/50 border border-sky-400/50 dark:border-[#00f0ff]/30 flex flex-wrap items-center gap-2"
          >
            {listActionMode === 'delete' ? (
              <span className="font-data text-[11px] text-rose-700 dark:text-rose-300 flex-1 font-medium">
                Delete list &ldquo;{activeList?.title}&rdquo;?
              </span>
            ) : (
              <input
                type="text"
                value={listTitleInput}
                onChange={(e) => setListTitleInput(e.target.value)}
                placeholder={listActionMode === 'create' ? 'New list name...' : 'List name...'}
                required
                className="hud-input flex-1 min-w-[140px] rounded px-2.5 py-1 text-xs"
              />
            )}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setListActionMode(null)}
                className="px-2 py-1 text-[10px] font-hud text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={listSaving}
                className={`px-2.5 py-1 rounded text-[10px] font-hud border cursor-pointer ${listActionMode === 'delete'
                  ? 'bg-rose-600 text-white border-rose-700 dark:bg-rose-500/20 dark:text-rose-300 dark:border-rose-500/40'
                  : 'bg-sky-600 text-white border-sky-700 dark:bg-[#00f0ff]/20 dark:text-[#00f0ff] dark:border-[#00f0ff]/40'
                  }`}
              >
                {listSaving
                  ? 'Working…'
                  : listActionMode === 'delete'
                    ? 'Confirm'
                    : listActionMode === 'rename'
                      ? 'Rename'
                      : 'Create'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* ── Content Area (Strictly Constrained Inside Fixed Height) ── */}
      {connectionState !== 'connected' ? (
        <div className="flex-1 min-h-0 overflow-x-scroll overflow-y-scroll hud-scroll p-5 flex flex-col items-center justify-center text-center">
          {connectionState === 'loading' ? (
            <div className="flex flex-col items-center gap-2.5">
              <Loader2 className="w-6 h-6 text-sky-600 dark:text-[#00f0ff] animate-spin" />
              <span className="font-data text-xs text-slate-600 dark:text-slate-400">
                Connecting to Google Tasks…
              </span>
            </div>
          ) : connectionState === 'offline' ? (
            <div className="max-w-xs space-y-3">
              <div className="w-11 h-11 rounded-2xl bg-amber-100 border border-amber-300 text-amber-700 dark:bg-amber-500/10 dark:border-amber-500/30 dark:text-amber-400 flex items-center justify-center mx-auto">
                <WifiOff className="w-5 h-5" />
              </div>
              <h4 className="font-hud text-xs tracking-wider text-amber-800 dark:text-amber-300 uppercase font-bold">
                Google Tasks Offline
              </h4>
              <p className="font-data text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                {statusMessage}
              </p>
            </div>
          ) : (
            <div className="max-w-xs space-y-3.5">
              <div className="w-12 h-12 rounded-2xl bg-[#4285F4]/10 border border-sky-500/30 dark:border-[#00f0ff]/30 flex items-center justify-center mx-auto relative">
                {GOOGLE_G_ICON}
                <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 absolute -bottom-1 -right-1 bg-white dark:bg-[#060f1e] rounded-full p-0.5 border border-slate-200 dark:border-transparent" />
              </div>
              <h4 className="font-hud text-xs tracking-wider text-slate-900 dark:text-white uppercase font-bold">
                {connectionState === 'missing_tasks_scope'
                  ? 'Google Tasks Permission Needed'
                  : connectionState === 'token_expired'
                    ? 'Reconnect Google Account'
                    : 'Google Account Required'}
              </h4>
              <p className="font-data text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                {statusMessage ||
                  'Only operators logged in with a Google Account can access and manage Google Tasks.'}
              </p>

              {connectionState === 'not_configured' ? (
                <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 dark:bg-amber-500/10 dark:border-amber-500/25 text-[10px] font-data dark:text-amber-200">
                  Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env to enable Google Tasks sync.
                </div>
              ) : (
                <div className="flex items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      const oauthUrl = new URL('/api/auth/google?redirect=/', window.location.origin)
                      window.location.assign(oauthUrl.href)
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg font-hud text-[10px] tracking-wider uppercase bg-white hover:bg-slate-50 text-slate-900 border border-slate-300 shadow-sm dark:bg-white/[0.08] dark:hover:bg-white/[0.14] dark:text-white dark:border-[#00f0ff]/40 dark:shadow-[0_0_16px_rgba(0,240,255,0.15)] transition-all cursor-pointer"
                  >
                    {GOOGLE_G_ICON}
                    <span>
                      {connectionState === 'missing_tasks_scope'
                        ? 'Authorize Google Tasks'
                        : 'Login With Google'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void loadListsAndTasks()}
                    className="p-2 rounded-lg border border-slate-300 text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:border-white/10 dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/5 cursor-pointer"
                    title="Retry connection"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Composer Bar (Online) OR Strict Offline View-Only + Tick/Untick Banner */}
          <div className="shrink-0 px-3 py-2 border-b border-slate-200 dark:border-white/5 bg-slate-50/80 dark:bg-black/20">
            {errorBanner && (
              <div className="mb-2 px-2.5 py-1.5 rounded-lg bg-rose-50 border border-rose-300 text-rose-800 dark:bg-rose-500/15 dark:border-rose-500/35 dark:text-rose-200 font-data text-[10px] flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate flex-1">{errorBanner}</span>
                <button type="button" onClick={() => setErrorBanner(null)} className="cursor-pointer">
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}

            {syncNotice && (
              <div className="mb-2 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-800 dark:bg-emerald-500/15 dark:border-emerald-500/35 dark:text-emerald-200 font-data text-[10px] flex items-center gap-1.5">
                <CloudUpload className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate flex-1">{syncNotice}</span>
              </div>
            )}

            {isOfflineMode ? (
              <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-amber-50 border border-amber-300 dark:bg-amber-500/10 dark:border-amber-500/25">
                <div className="flex items-center gap-2 min-w-0">
                  <WifiOff className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span className="font-data text-[10px] text-amber-900 dark:text-amber-200 truncate">
                    Offline View · Only tick/untick enabled (syncs on reconnect)
                  </span>
                </div>
                {pendingTickCount > 0 && (
                  <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-500/25 dark:text-amber-300 dark:border-amber-500/40 shrink-0">
                    {pendingTickCount} QUEUED
                  </span>
                )}
              </div>
            ) : !isAddOpen ? (
              <button
                type="button"
                onClick={() => {
                  setAddParentId(null)
                  setIsAddOpen(true)
                }}
                className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg text-left text-sky-700 hover:bg-sky-100/80 dark:text-[#00f0ff]/90 dark:hover:bg-[#00f0ff]/10 transition-colors cursor-pointer"
              >
                <span className="w-4 h-4 rounded-full border border-sky-600/70 dark:border-[#00f0ff]/60 flex items-center justify-center shrink-0">
                  <Plus className="w-3 h-3" />
                </span>
                <span className="font-body text-xs sm:text-[13px] font-medium">Add a task</span>
              </button>
            ) : (
              <form
                onSubmit={handleCreateTask}
                className="space-y-2 p-2 rounded-lg bg-white dark:bg-black/45 border border-sky-400/50 dark:border-[#00f0ff]/30 max-h-[155px] overflow-y-auto hud-scroll"
              >
                {addParentId && (
                  <div className="flex items-center justify-between text-[10px] font-data text-sky-700 dark:text-[#00f0ff]">
                    <span className="flex items-center gap-1">
                      <CornerDownRight className="w-3 h-3" />
                      Adding subtask under:{' '}
                      {tasks.find((t) => t.id === addParentId)?.title || 'Parent task'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setAddParentId(null)}
                      className="text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                )}
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Title"
                  required
                  autoFocus
                  className="hud-input w-full rounded px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="Details (optional)"
                  className="hud-input w-full rounded px-2.5 py-1 text-[11px]"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1">
                    <input
                      type="date"
                      value={newDue}
                      onChange={(e) => setNewDue(e.target.value)}
                      className="hud-input rounded px-2 py-1 text-[10px] font-data"
                    />
                    <button
                      type="button"
                      onClick={() => setNewDue(todayYmd || getTodayYMD())}
                      className="px-2 py-1 rounded text-[9px] font-data bg-sky-100 text-sky-800 border border-sky-300 dark:bg-[#00f0ff]/10 dark:text-[#00f0ff] dark:border-[#00f0ff]/25 cursor-pointer"
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewDue(getTomorrowYMD())}
                      className="px-2 py-1 rounded text-[9px] font-data bg-slate-200 text-slate-700 border border-slate-300 dark:bg-white/5 dark:text-slate-300 dark:border-white/10 cursor-pointer"
                    >
                      Tomorrow
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5 ml-auto">
                    <button
                      type="button"
                      onClick={() => {
                        setIsAddOpen(false)
                        setAddParentId(null)
                      }}
                      className="px-2 py-1 text-[10px] font-hud text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={creatingTask || !newTitle.trim()}
                      className="px-3 py-1 rounded text-[10px] font-hud bg-sky-600 text-white border border-sky-700 hover:bg-sky-700 dark:bg-[#00f0ff]/20 dark:text-[#00f0ff] dark:border-[#00f0ff]/45 dark:hover:bg-[#00f0ff]/30 disabled:opacity-40 cursor-pointer"
                    >
                      {creatingTask ? 'Adding…' : 'Add'}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>

          {/* Rigid X & Y Scrollable Task List Viewport */}
          <div className="flex-1 min-h-0 w-full overflow-x-scroll overflow-y-scroll hud-scroll p-2.5 space-y-1">
            {loadingTasks && tasks.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center gap-2 py-8">
                <Loader2 className="w-5 h-5 text-sky-600 dark:text-[#00f0ff] animate-spin" />
                <span className="font-data text-[11px] text-slate-600 dark:text-slate-400">Loading tasks…</span>
              </div>
            ) : activeRootTasks.length === 0 && completedTasks.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-8 px-4">
                <ListTodo className="w-8 h-8 text-slate-400 dark:text-slate-600 mb-2" />
                <p className="font-hud text-[10px] tracking-wider text-slate-600 dark:text-slate-400 uppercase font-semibold">
                  No tasks yet
                </p>
                <p className="font-data text-[10px] text-slate-500 mt-1">
                  {isOfflineMode
                    ? 'No cached tasks in this list for offline view.'
                    : 'Click "Add a task" above to add your first task to Google Tasks.'}
                </p>
              </div>
            ) : (
              <>
                {activeRootTasks.length === 0 && (
                  <div className="py-5 text-center">
                    <CheckCircle2 className="w-7 h-7 text-emerald-600 dark:text-[#00ff9d]/70 mx-auto mb-1.5" />
                    <p className="font-hud text-[10px] tracking-wider text-slate-600 dark:text-slate-400 uppercase font-semibold">
                      All tasks completed
                    </p>
                  </div>
                )}

                {activeRootTasks.map((root) => {
                  const children = subtasksByParent.get(root.id) || []
                  return (
                    <React.Fragment key={root.id}>
                      {renderTaskRow(root, false)}
                      {children.map((sub) => renderTaskRow(sub, true))}
                    </React.Fragment>
                  )
                })}

                {/* Completed Accordion Section (View & Untick allowed both online and offline) */}
                {completedTasks.length > 0 && (
                  <div className="mt-3 pt-2 border-t border-slate-200 dark:border-white/10 min-w-full w-max">
                    <button
                      type="button"
                      onClick={() => setShowCompleted((v) => !v)}
                      className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-white/[0.04] transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5 font-hud text-[10px] tracking-wider uppercase font-semibold">
                        {showCompleted ? (
                          <ChevronDown className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5" />
                        )}
                        Completed ({completedTasks.length})
                      </span>
                    </button>

                    {showCompleted && (
                      <div className="mt-1 space-y-1">
                        {completedTasks.map((doneTask) => renderTaskRow(doneTask, false))}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </>
      )}
    </div>
  )
}
