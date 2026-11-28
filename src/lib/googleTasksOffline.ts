'use client'

import {
  deduplicateByRemoteId,
  offlineCacheFromServer,
  offlineDelete,
  offlineGetAll,
  offlineGetPendingForCollection,
  offlineMarkSynced,
  offlineUpdate,
  type OfflineRecord,
} from './offlineDB'

export interface CachedGoogleTaskList {
  id: string
  title: string
  updated?: string
}

export interface CachedGoogleTaskItem {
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

interface StoredGoogleTasksState {
  userId: string
  lists: CachedGoogleTaskList[]
  tasksByList: Record<string, CachedGoogleTaskItem[]>
  updatedAt: string
}

const STORAGE_PREFIX = 'td_gtasks_cache_v1_'

function storageKey(userId: string | number): string {
  return `${STORAGE_PREFIX}${String(userId)}`
}

function readLocalSnapshot(userId: string | number): StoredGoogleTasksState | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(storageKey(userId))
    if (!raw) return null
    const parsed = JSON.parse(raw) as StoredGoogleTasksState
    return parsed && parsed.userId === String(userId) ? parsed : null
  } catch {
    return null
  }
}

function writeLocalSnapshot(state: StoredGoogleTasksState): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(storageKey(state.userId), JSON.stringify(state))
  } catch {
    // Quota/private-mode non-fatal; IndexedDB & server Redis remain intact
  }
}

/**
 * Save task lists into local snapshot, IndexedDB, and (best-effort) Redis in-memory cache.
 */
export async function cacheGoogleTaskListsOffline(
  userId: string | number,
  lists: CachedGoogleTaskList[],
): Promise<void> {
  const uid = String(userId)
  const existing = readLocalSnapshot(uid)
  writeLocalSnapshot({
    userId: uid,
    lists,
    tasksByList: existing?.tasksByList ?? {},
    updatedAt: new Date().toISOString(),
  })

  try {
    if (lists.length > 0) {
      await offlineCacheFromServer(
        'google-task-lists',
        lists.map((l) => ({ ...l, _userId: uid })),
      )
    }
  } catch {
    // Non-fatal IDB error
  }
}

/**
 * Save tasks for a single list into local snapshot, IndexedDB, and (best-effort) Redis in-memory cache.
 */
export async function cacheGoogleTaskItemsOffline(
  userId: string | number,
  listId: string,
  tasks: CachedGoogleTaskItem[],
): Promise<void> {
  const uid = String(userId)
  const existing = readLocalSnapshot(uid)
  writeLocalSnapshot({
    userId: uid,
    lists: existing?.lists ?? [],
    tasksByList: {
      ...(existing?.tasksByList ?? {}),
      [listId]: tasks,
    },
    updatedAt: new Date().toISOString(),
  })

  try {
    if (tasks.length > 0) {
      await offlineCacheFromServer(
        'google-tasks',
        tasks.map((t) => ({
          ...t,
          id: `${uid}::${listId}::${t.id}`,
          taskId: t.id,
          listId,
          _userId: uid,
        })),
      )
    }
  } catch {
    // Non-fatal IDB error
  }
}

/**
 * Load cached Google Tasks snapshot + overlay any pending offline tick/untick status changes
 * (latest timestamp wins per task). Checks localStorage, IndexedDB, and Redis if reachable.
 */
export async function loadOfflineGoogleTasksView(userId: string | number): Promise<{
  lists: CachedGoogleTaskList[]
  tasksByList: Record<string, CachedGoogleTaskItem[]>
  pendingCount: number
}> {
  const uid = String(userId)
  const snap = readLocalSnapshot(uid)
  let lists: CachedGoogleTaskList[] = snap?.lists ?? []
  const tasksByList: Record<string, CachedGoogleTaskItem[]> = { ...(snap?.tasksByList ?? {}) }

  // Hydrate from IndexedDB if localStorage snapshot was absent
  try {
    if (lists.length === 0) {
      const idbLists = await offlineGetAll('google-task-lists')
      lists = idbLists
        .filter((r) => String(r._userId || '') === uid && r.id && r.title)
        .map((r) => ({
          id: String(r.id),
          title: String(r.title),
          updated: typeof r.updated === 'string' ? r.updated : undefined,
        }))
    }

    if (Object.keys(tasksByList).length === 0) {
      const idbTasks = await offlineGetAll('google-tasks')
      for (const rec of idbTasks) {
        if (rec._syncStatus !== 'synced' || String(rec._userId || '') !== uid) continue
        const lid = String(rec.listId || '')
        const tid = String(rec.taskId || '')
        if (!lid || !tid) continue
        if (!tasksByList[lid]) tasksByList[lid] = []
        tasksByList[lid]!.push({
          id: tid,
          title: String(rec.title || ''),
          updated: typeof rec.updated === 'string' ? rec.updated : undefined,
          parent: typeof rec.parent === 'string' ? rec.parent : undefined,
          position: typeof rec.position === 'string' ? rec.position : undefined,
          notes: typeof rec.notes === 'string' ? rec.notes : undefined,
          status: rec.status === 'completed' ? 'completed' : 'needsAction',
          due: typeof rec.due === 'string' ? rec.due : undefined,
          completed: typeof rec.completed === 'string' ? rec.completed : undefined,
        })
      }
    }
  } catch {
    // Non-fatal
  }

  // Try pulling snapshot & queued toggles from server Redis in-memory store if localhost is reachable
  let serverPending: Array<{
    listId: string
    taskId: string
    status: 'needsAction' | 'completed'
    operationAt: string
  }> = []

  try {
    const res = await fetch('/api/google-tasks/offline-sync', {
      credentials: 'include',
      cache: 'no-store',
    })
    if (res.ok) {
      const data = await res.json()
      if (data?.snapshot) {
        if (lists.length === 0 && Array.isArray(data.snapshot.lists)) {
          lists = data.snapshot.lists
        }
        if (data.snapshot.tasksByList && typeof data.snapshot.tasksByList === 'object') {
          for (const [lid, items] of Object.entries(
            data.snapshot.tasksByList as Record<string, CachedGoogleTaskItem[]>,
          )) {
            if (!tasksByList[lid] && Array.isArray(items)) {
              tasksByList[lid] = items
            }
          }
        }
      }
      if (Array.isArray(data?.pendingToggles)) {
        serverPending = data.pendingToggles
      }
    }
  } catch {
    // Pure browser offline / PWA airplane mode
  }

  // Merge pending IndexedDB + server Redis tick/untick mutations (latest operationAt wins)
  const pendingRecords = await getPendingGoogleTaskRecords(uid)
  const latestMap = new Map<
    string,
    { listId: string; taskId: string; status: 'needsAction' | 'completed'; operationAt: string }
  >()

  for (const srv of serverPending) {
    const key = `${srv.listId}::${srv.taskId}`
    latestMap.set(key, srv)
  }

  for (const rec of pendingRecords) {
    const lid = String(rec.listId || '')
    const tid = String(rec.taskId || '')
    if (!lid || !tid) continue
    const key = `${lid}::${tid}`
    const opAt = String(rec._operationAt || rec._createdAt || '')
    const existing = latestMap.get(key)
    if (!existing || opAt >= existing.operationAt) {
      latestMap.set(key, {
        listId: lid,
        taskId: tid,
        status: rec.status === 'completed' ? 'completed' : 'needsAction',
        operationAt: opAt,
      })
    }
  }

  for (const toggle of latestMap.values()) {
    const items = tasksByList[toggle.listId]
    if (!items) continue
    tasksByList[toggle.listId] = items.map((t) =>
      t.id === toggle.taskId
        ? {
            ...t,
            status: toggle.status,
            completed: toggle.status === 'completed' ? toggle.operationAt : undefined,
          }
        : t,
    )
  }

  return {
    lists,
    tasksByList,
    pendingCount: latestMap.size,
  }
}

async function getPendingGoogleTaskRecords(uid: string): Promise<OfflineRecord[]> {
  try {
    const pending = await offlineGetPendingForCollection('google-tasks')
    const userScoped = pending.filter(
      (r) => String(r.userId || r._userId || '') === uid || !r.userId,
    )
    return deduplicateByRemoteId(userScoped)
  } catch {
    return []
  }
}

/**
 * Queue ONLY tick/untick status toggle while offline in PWA:
 *   1. Updates local view snapshot
 *   2. Saves timestamped mutation in IndexedDB ('google-tasks')
 *   3. Mirrors mutation in Redis in-memory buffer via /api/google-tasks/offline-sync (if local server reachable)
 */
export async function recordOfflineGoogleTaskToggle(params: {
  userId: string | number
  listId: string
  taskId: string
  status: 'needsAction' | 'completed'
  title?: string
}): Promise<void> {
  const uid = String(params.userId)
  const operationAt = new Date().toISOString()

  // 1. Update local snapshot
  const existing = readLocalSnapshot(uid)
  if (existing && Array.isArray(existing.tasksByList[params.listId])) {
    existing.tasksByList[params.listId] = existing.tasksByList[params.listId]!.map((t) =>
      t.id === params.taskId
        ? {
            ...t,
            status: params.status,
            completed: params.status === 'completed' ? operationAt : undefined,
          }
        : t,
    )
    existing.updatedAt = operationAt
    writeLocalSnapshot(existing)
  }

  // 2. Persist in IndexedDB pending sync queue (coalesce older pending toggle for same task so latest wins)
  const targetKey = `${params.listId}::${params.taskId}`
  try {
    const existingPending = await offlineGetPendingForCollection('google-tasks')
    for (const oldRec of existingPending) {
      if (oldRec._targetRemoteId === targetKey && oldRec._localId !== undefined) {
        await offlineDelete('google-tasks', oldRec._localId)
      }
    }
    await offlineUpdate('google-tasks', targetKey, {
      userId: uid,
      listId: params.listId,
      taskId: params.taskId,
      status: params.status,
      title: params.title || '',
    })
  } catch {
    // Non-fatal
  }

  // 3. Stage in Redis / server in-memory cache (succeeds even when internet is down if local PWA server is up)
  try {
    await fetch('/api/google-tasks/offline-sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        action: 'toggle',
        listId: params.listId,
        taskId: params.taskId,
        status: params.status,
        title: params.title,
        operationAt,
      }),
    })
  } catch {
    // Pure browser offline; IndexedDB retains the toggle cleanly
  }
}

/**
 * Flush all pending offline tick/untick mutations (from IndexedDB + Redis in-memory store)
 * to Google Tasks API once back online, keeping only the latest timestamp per task.
 */
export async function syncOfflineGoogleTaskToggles(userId: string | number): Promise<{
  syncedCount: number
  failedCount: number
}> {
  const uid = String(userId)
  let rawPending: OfflineRecord[] = []
  try {
    const allPending = await offlineGetPendingForCollection('google-tasks')
    rawPending = allPending.filter(
      (r) => String(r.userId || r._userId || '') === uid || !r.userId,
    )
  } catch {
    rawPending = []
  }

  const deduped = deduplicateByRemoteId(rawPending)
  const toggles = deduped
    .filter((r) => r.listId && r.taskId)
    .map((r) => ({
      listId: String(r.listId),
      taskId: String(r.taskId),
      status: (r.status === 'completed' ? 'completed' : 'needsAction') as
        | 'completed'
        | 'needsAction',
      title: typeof r.title === 'string' ? r.title : undefined,
      operationAt: String(r._operationAt || r._createdAt || new Date().toISOString()),
    }))

  const res = await fetch('/api/google-tasks/offline-sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({
      action: 'sync',
      toggles,
    }),
  })

  if (!res.ok) {
    return { syncedCount: 0, failedCount: toggles.length }
  }

  const data = (await res.json().catch(() => ({}))) as {
    syncedCount?: number
    failedCount?: number
    syncedItems?: Array<{ listId: string; taskId: string }>
  }

  const syncedSet = new Set(
    (data.syncedItems || []).map((i) => `${i.listId}::${i.taskId}`),
  )

  // Mark ALL local raw pending records whose (listId, taskId) was synced as 'synced'
  for (const rec of rawPending) {
    const key = `${String(rec.listId)}::${String(rec.taskId)}`
    if (syncedSet.has(key) && rec._localId !== undefined) {
      await offlineMarkSynced('google-tasks', rec._localId, key)
    }
  }

  return {
    syncedCount: data.syncedCount ?? 0,
    failedCount: data.failedCount ?? 0,
  }
}
