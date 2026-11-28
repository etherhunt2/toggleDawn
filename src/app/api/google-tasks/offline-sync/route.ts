import { NextRequest, NextResponse } from 'next/server'
import {
  authenticateGoogleTasksRequest,
  buildGoogleTasksErrorResponse,
  googleTasksFetch,
  type GoogleTaskItem,
  type GoogleTaskList,
} from '@/lib/googleTasks'
import {
  clearQueuedGoogleTaskToggles,
  getGoogleTasksSnapshot,
  getQueuedGoogleTaskToggles,
  queueGoogleTaskToggle,
  saveFullGoogleTasksSnapshot,
  saveGoogleTasksListItemsSnapshot,
  saveGoogleTasksListsSnapshot,
  type QueuedGoogleTaskToggle,
} from '@/lib/googleTasksCache'

/**
 * GET /api/google-tasks/offline-sync
 * Returns the cached Google Tasks snapshot + any pending tick/untick queue
 * stored in Redis / in-memory store for the authenticated Google user.
 */
export async function GET(req: NextRequest) {
  try {
    const { user } = await authenticateGoogleTasksRequest(req)
    if (!user) {
      return NextResponse.json({ connected: false, reason: 'unauthenticated' }, { status: 401 })
    }

    if (user.authProvider !== 'google' && !user.googleId) {
      return NextResponse.json({
        connected: false,
        reason: 'not_google_user',
        snapshot: null,
        pendingToggles: [],
      })
    }

    const [snapshot, pendingToggles] = await Promise.all([
      getGoogleTasksSnapshot(user.id),
      getQueuedGoogleTaskToggles(user.id),
    ])

    return NextResponse.json({
      connected: true,
      snapshot,
      pendingToggles,
    })
  } catch (err) {
    return buildGoogleTasksErrorResponse(err)
  }
}

/**
 * POST /api/google-tasks/offline-sync
 * Actions:
 *   - action: 'snapshot' -> persist viewed lists/tasks into Redis in-memory cache
 *   - action: 'toggle'   -> stage a tick/untick operation in Redis in-memory cache while offline
 *   - action: 'sync'     -> flush pending tick/untick operations (latest timestamp wins) to Google Tasks API
 *   - action: 'clear'    -> clear synced tick/untick items from Redis queue
 */
export async function POST(req: NextRequest) {
  try {
    const { payload, user } = await authenticateGoogleTasksRequest(req)
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    if (user.authProvider !== 'google' && !user.googleId) {
      return NextResponse.json(
        { connected: false, reason: 'not_google_user', error: 'Google account required' },
        { status: 200 },
      )
    }

    const body = (await req.json().catch(() => ({}))) as {
      action?: 'snapshot' | 'toggle' | 'sync' | 'clear'
      lists?: GoogleTaskList[]
      tasksByList?: Record<string, GoogleTaskItem[]>
      listId?: string
      tasks?: GoogleTaskItem[]
      taskId?: string
      status?: 'needsAction' | 'completed'
      title?: string
      operationAt?: string
      toggles?: Array<{
        listId: string
        taskId: string
        status: 'needsAction' | 'completed'
        title?: string
        operationAt?: string
      }>
      items?: Array<{ listId: string; taskId: string }>
    }

    const action = body.action || 'sync'

    if (action === 'snapshot') {
      if (Array.isArray(body.lists) && body.tasksByList && typeof body.tasksByList === 'object') {
        const snap = await saveFullGoogleTasksSnapshot(user.id, body.lists, body.tasksByList)
        return NextResponse.json({ success: true, snapshot: snap })
      }
      if (body.listId && Array.isArray(body.tasks)) {
        const snap = await saveGoogleTasksListItemsSnapshot(user.id, body.listId, body.tasks)
        return NextResponse.json({ success: true, snapshot: snap })
      }
      if (Array.isArray(body.lists)) {
        const snap = await saveGoogleTasksListsSnapshot(user.id, body.lists)
        return NextResponse.json({ success: true, snapshot: snap })
      }
      return NextResponse.json({ error: 'Invalid snapshot payload' }, { status: 400 })
    }

    if (action === 'toggle') {
      if (!body.listId || !body.taskId || (body.status !== 'completed' && body.status !== 'needsAction')) {
        return NextResponse.json(
          { error: 'listId, taskId, and valid status ("completed" | "needsAction") are required' },
          { status: 400 },
        )
      }
      const queued = await queueGoogleTaskToggle({
        userId: String(user.id),
        listId: body.listId,
        taskId: body.taskId,
        status: body.status,
        title: body.title,
        operationAt: body.operationAt,
      })
      return NextResponse.json({ success: true, queued })
    }

    if (action === 'clear') {
      const clearItems = Array.isArray(body.items) ? body.items : []
      await clearQueuedGoogleTaskToggles(user.id, clearItems)
      return NextResponse.json({ success: true, cleared: clearItems.length })
    }

    // action === 'sync': merge any client-provided toggles with Redis in-memory queue (latest timestamp wins)
    if (Array.isArray(body.toggles)) {
      for (const item of body.toggles) {
        if (
          item?.listId &&
          item?.taskId &&
          (item.status === 'completed' || item.status === 'needsAction')
        ) {
          await queueGoogleTaskToggle({
            userId: String(user.id),
            listId: item.listId,
            taskId: item.taskId,
            status: item.status,
            title: item.title,
            operationAt: item.operationAt,
          })
        }
      }
    }

    const pending = await getQueuedGoogleTaskToggles(user.id)
    if (pending.length === 0) {
      return NextResponse.json({
        success: true,
        syncedCount: 0,
        failedCount: 0,
        syncedItems: [],
        failures: [],
      })
    }

    const syncedItems: QueuedGoogleTaskToggle[] = []
    const failures: Array<{ listId: string; taskId: string; error: string }> = []

    for (const op of pending) {
      try {
        const patchBody: Record<string, unknown> = {
          id: op.taskId,
          status: op.status,
        }
        if (op.status === 'needsAction') {
          patchBody.completed = null
        }
        await googleTasksFetch<GoogleTaskItem>(
          payload,
          user.id,
          `/lists/${encodeURIComponent(op.listId)}/tasks/${encodeURIComponent(op.taskId)}`,
          {
            method: 'PATCH',
            body: JSON.stringify(patchBody),
          },
        )
        syncedItems.push(op)
      } catch (syncErr) {
        failures.push({
          listId: op.listId,
          taskId: op.taskId,
          error: syncErr instanceof Error ? syncErr.message : 'Failed to sync task status',
        })
      }
    }

    await clearQueuedGoogleTaskToggles(
      user.id,
      syncedItems.map((s) => ({ listId: s.listId, taskId: s.taskId })),
    )

    return NextResponse.json({
      success: failures.length === 0,
      syncedCount: syncedItems.length,
      failedCount: failures.length,
      syncedItems,
      failures,
    })
  } catch (err) {
    return buildGoogleTasksErrorResponse(err)
  }
}
