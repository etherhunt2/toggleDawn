/**
 * Google Tasks Cache & Offline Tick/Untick Buffer (Redis + In-Memory Fallback)
 * ==============================================================================
 * Stores per-user Google Tasks snapshots (task lists & tasks) and queued
 * tick/untick mutations in Redis when REDIS_URL is configured, automatically
 * falling back to a process-wide in-memory Map when Redis is unavailable.
 */

import { getRedisClient } from './redis'
import type { GoogleTaskItem, GoogleTaskList } from './googleTasks'

export interface GoogleTasksSnapshot {
  userId: string
  lists: GoogleTaskList[]
  tasksByList: Record<string, GoogleTaskItem[]>
  updatedAt: string
}

export interface QueuedGoogleTaskToggle {
  userId: string
  listId: string
  taskId: string
  status: 'needsAction' | 'completed'
  title?: string
  operationAt: string
}

const SNAPSHOT_TTL_SECONDS = 60 * 60 * 24 * 7 // 7 days
const OPS_TTL_SECONDS = 60 * 60 * 24 * 7 // 7 days

interface InMemoryFallbackStore {
  snapshots: Map<string, GoogleTasksSnapshot>
  pendingToggles: Map<string, Map<string, QueuedGoogleTaskToggle>>
}

const globalForGTasksCache = globalThis as typeof globalThis & {
  __tdGoogleTasksMemoryStore?: InMemoryFallbackStore
}

function getMemoryStore(): InMemoryFallbackStore {
  if (!globalForGTasksCache.__tdGoogleTasksMemoryStore) {
    globalForGTasksCache.__tdGoogleTasksMemoryStore = {
      snapshots: new Map(),
      pendingToggles: new Map(),
    }
  }
  return globalForGTasksCache.__tdGoogleTasksMemoryStore
}

function snapshotKey(userId: string | number): string {
  return `gtasks:snapshot:${userId}`
}

function toggleOpsKey(userId: string | number): string {
  return `gtasks:toggles:${userId}`
}

function opFieldKey(listId: string, taskId: string): string {
  return `${listId}::${taskId}`
}

/**
 * Save task lists snapshot for a user into Redis / in-memory store.
 */
export async function saveGoogleTasksListsSnapshot(
  userId: string | number,
  lists: GoogleTaskList[],
): Promise<GoogleTasksSnapshot> {
  const existing = await getGoogleTasksSnapshot(userId)
  const next: GoogleTasksSnapshot = {
    userId: String(userId),
    lists,
    tasksByList: existing?.tasksByList ?? {},
    updatedAt: new Date().toISOString(),
  }
  return persistSnapshot(userId, next)
}

/**
 * Save tasks for a specific list into the user's Redis / in-memory snapshot.
 */
export async function saveGoogleTasksListItemsSnapshot(
  userId: string | number,
  listId: string,
  tasks: GoogleTaskItem[],
): Promise<GoogleTasksSnapshot> {
  const existing = await getGoogleTasksSnapshot(userId)
  const next: GoogleTasksSnapshot = {
    userId: String(userId),
    lists: existing?.lists ?? [],
    tasksByList: {
      ...(existing?.tasksByList ?? {}),
      [listId]: tasks,
    },
    updatedAt: new Date().toISOString(),
  }
  return persistSnapshot(userId, next)
}

/**
 * Save a full snapshot (lists + tasksByList) at once.
 */
export async function saveFullGoogleTasksSnapshot(
  userId: string | number,
  lists: GoogleTaskList[],
  tasksByList: Record<string, GoogleTaskItem[]>,
): Promise<GoogleTasksSnapshot> {
  const existing = await getGoogleTasksSnapshot(userId)
  const next: GoogleTasksSnapshot = {
    userId: String(userId),
    lists: lists.length > 0 ? lists : existing?.lists ?? [],
    tasksByList: {
      ...(existing?.tasksByList ?? {}),
      ...tasksByList,
    },
    updatedAt: new Date().toISOString(),
  }
  return persistSnapshot(userId, next)
}

async function persistSnapshot(
  userId: string | number,
  snapshot: GoogleTasksSnapshot,
): Promise<GoogleTasksSnapshot> {
  const mem = getMemoryStore()
  mem.snapshots.set(String(userId), snapshot)

  const redis = getRedisClient()
  if (redis) {
    try {
      await redis.set(snapshotKey(userId), JSON.stringify(snapshot), 'EX', SNAPSHOT_TTL_SECONDS)
    } catch {
      // In-memory store retains the snapshot cleanly
    }
  }
  return snapshot
}

/**
 * Read cached Google Tasks snapshot from Redis (fallback: in-memory Map).
 */
export async function getGoogleTasksSnapshot(
  userId: string | number,
): Promise<GoogleTasksSnapshot | null> {
  const redis = getRedisClient()
  if (redis) {
    try {
      const raw = await redis.get(snapshotKey(userId))
      if (raw) {
        const parsed = JSON.parse(raw) as GoogleTasksSnapshot
        getMemoryStore().snapshots.set(String(userId), parsed)
        return parsed
      }
    } catch {
      // Fall back to process memory
    }
  }

  return getMemoryStore().snapshots.get(String(userId)) ?? null
}

/**
 * Queue a tick/untick operation in Redis in-memory hash (latest timestamp wins per task).
 * Also updates the cached snapshot's status in place so offline views reflect the toggle.
 */
export async function queueGoogleTaskToggle(
  entry: Omit<QueuedGoogleTaskToggle, 'operationAt'> & { operationAt?: string },
): Promise<QueuedGoogleTaskToggle> {
  const uid = String(entry.userId)
  const field = opFieldKey(entry.listId, entry.taskId)
  const opAt = entry.operationAt || new Date().toISOString()

  const mem = getMemoryStore()
  if (!mem.pendingToggles.has(uid)) {
    mem.pendingToggles.set(uid, new Map())
  }
  const userOps = mem.pendingToggles.get(uid)!
  const existingMem = userOps.get(field)

  const finalOp: QueuedGoogleTaskToggle =
    existingMem && existingMem.operationAt > opAt
      ? existingMem
      : {
          userId: uid,
          listId: entry.listId,
          taskId: entry.taskId,
          status: entry.status,
          title: entry.title,
          operationAt: opAt,
        }

  userOps.set(field, finalOp)

  // Reflect toggle inside cached snapshot tasks as well
  const snap = await getGoogleTasksSnapshot(uid)
  if (snap && Array.isArray(snap.tasksByList[entry.listId])) {
    snap.tasksByList[entry.listId] = snap.tasksByList[entry.listId]!.map((t) =>
      t.id === entry.taskId
        ? {
            ...t,
            status: finalOp.status,
            completed: finalOp.status === 'completed' ? finalOp.operationAt : undefined,
          }
        : t,
    )
    await persistSnapshot(uid, snap)
  }

  const redis = getRedisClient()
  if (redis) {
    try {
      const key = toggleOpsKey(uid)
      const existingRaw = await redis.hget(key, field)
      if (existingRaw) {
        const parsed = JSON.parse(existingRaw) as QueuedGoogleTaskToggle
        if (parsed.operationAt > opAt) {
          return parsed
        }
      }
      await redis.hset(key, field, JSON.stringify(finalOp))
      await redis.expire(key, OPS_TTL_SECONDS)
    } catch {
      // In-memory store retains finalOp cleanly
    }
  }

  return finalOp
}

/**
 * Retrieve all pending tick/untick operations for a user.
 */
export async function getQueuedGoogleTaskToggles(
  userId: string | number,
): Promise<QueuedGoogleTaskToggle[]> {
  const uid = String(userId)
  const merged = new Map<string, QueuedGoogleTaskToggle>()

  const memOps = getMemoryStore().pendingToggles.get(uid)
  if (memOps) {
    for (const [k, v] of memOps.entries()) {
      merged.set(k, v)
    }
  }

  const redis = getRedisClient()
  if (redis) {
    try {
      const rawMap = await redis.hgetall(toggleOpsKey(uid))
      for (const [field, jsonStr] of Object.entries(rawMap)) {
        const op = JSON.parse(jsonStr) as QueuedGoogleTaskToggle
        const cur = merged.get(field)
        if (!cur || op.operationAt > cur.operationAt) {
          merged.set(field, op)
        }
      }
    } catch {
      // Use in-memory entries
    }
  }

  return Array.from(merged.values()).sort((a, b) => a.operationAt.localeCompare(b.operationAt))
}

/**
 * Remove a list of successfully synced tick/untick entries from Redis + in-memory cache.
 */
export async function clearQueuedGoogleTaskToggles(
  userId: string | number,
  items: Array<{ listId: string; taskId: string }>,
): Promise<void> {
  if (items.length === 0) return
  const uid = String(userId)
  const fields = items.map((i) => opFieldKey(i.listId, i.taskId))

  const memOps = getMemoryStore().pendingToggles.get(uid)
  if (memOps) {
    for (const f of fields) {
      memOps.delete(f)
    }
  }

  const redis = getRedisClient()
  if (redis) {
    try {
      await redis.hdel(toggleOpsKey(uid), ...fields)
    } catch {
      // Silent
    }
  }
}
