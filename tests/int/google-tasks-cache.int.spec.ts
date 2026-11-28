import { afterAll, describe, expect, it } from 'vitest'
import {
  clearQueuedGoogleTaskToggles,
  getGoogleTasksSnapshot,
  getQueuedGoogleTaskToggles,
  queueGoogleTaskToggle,
  saveGoogleTasksListItemsSnapshot,
  saveGoogleTasksListsSnapshot,
} from '@/lib/googleTasksCache'

const TEST_USER_ID = 'test-gtasks-offline-user'

describe('Google Tasks Redis/In-Memory Offline Cache', () => {
  afterAll(async () => {
    await clearQueuedGoogleTaskToggles(TEST_USER_ID, [
      { listId: 'list-1', taskId: 'task-1' },
      { listId: 'list-1', taskId: 'task-2' },
    ])
  })

  it('caches lists and tasks and resolves multiple offline tick/untick toggles by latest timestamp', async () => {
    await saveGoogleTasksListsSnapshot(TEST_USER_ID, [
      { id: 'list-1', title: 'Study Tasks' },
    ])
    await saveGoogleTasksListItemsSnapshot(TEST_USER_ID, 'list-1', [
      { id: 'task-1', title: 'Solve Physics PYQs', status: 'needsAction' },
      { id: 'task-2', title: 'Review Calculus Formulas', status: 'completed' },
    ])

    // Simulate offline tick -> untick -> tick progression with timestamps
    await queueGoogleTaskToggle({
      userId: TEST_USER_ID,
      listId: 'list-1',
      taskId: 'task-1',
      status: 'completed',
      title: 'Solve Physics PYQs',
      operationAt: '2026-11-28T10:00:00.000Z',
    })
    await queueGoogleTaskToggle({
      userId: TEST_USER_ID,
      listId: 'list-1',
      taskId: 'task-1',
      status: 'needsAction',
      title: 'Solve Physics PYQs',
      operationAt: '2026-11-28T10:05:00.000Z',
    })
    // Older stale event should NOT overwrite newer timestamp
    await queueGoogleTaskToggle({
      userId: TEST_USER_ID,
      listId: 'list-1',
      taskId: 'task-1',
      status: 'completed',
      title: 'Solve Physics PYQs',
      operationAt: '2026-11-28T10:02:00.000Z',
    })

    const queued = await getQueuedGoogleTaskToggles(TEST_USER_ID)
    expect(queued).toHaveLength(1)
    expect(queued[0]?.taskId).toBe('task-1')
    expect(queued[0]?.status).toBe('needsAction')
    expect(queued[0]?.operationAt).toBe('2026-11-28T10:05:00.000Z')

    const snap = await getGoogleTasksSnapshot(TEST_USER_ID)
    const task1 = snap?.tasksByList['list-1']?.find((t) => t.id === 'task-1')
    expect(task1?.status).toBe('needsAction')

    await clearQueuedGoogleTaskToggles(TEST_USER_ID, [{ listId: 'list-1', taskId: 'task-1' }])
    const afterClear = await getQueuedGoogleTaskToggles(TEST_USER_ID)
    expect(afterClear).toHaveLength(0)
  })
})
