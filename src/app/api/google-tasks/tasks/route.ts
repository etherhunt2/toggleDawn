import { NextRequest, NextResponse } from 'next/server'
import {
  authenticateGoogleTasksRequest,
  buildGoogleTasksErrorResponse,
  googleTasksFetch,
  normalizeDueDateForGoogle,
  type GoogleTaskItem,
} from '@/lib/googleTasks'
import { saveGoogleTasksListItemsSnapshot } from '@/lib/googleTasksCache'

export async function GET(req: NextRequest) {
  try {
    const { payload, user } = await authenticateGoogleTasksRequest(req)
    if (!user) {
      return NextResponse.json(
        { connected: false, reason: 'unauthenticated', tasks: [] },
        { status: 401 },
      )
    }

    const listId = req.nextUrl.searchParams.get('listId')?.trim() || '@default'
    const qs = new URLSearchParams({
      maxResults: '100',
      showCompleted: 'true',
      showHidden: 'true',
      showDeleted: 'false',
    })

    const data = await googleTasksFetch<{ items?: GoogleTaskItem[] }>(
      payload,
      user.id,
      `/lists/${encodeURIComponent(listId)}/tasks?${qs.toString()}`,
    )

    const tasks = data?.items ?? []
    void saveGoogleTasksListItemsSnapshot(user.id, listId, tasks)

    return NextResponse.json({
      connected: true,
      tasks,
    })
  } catch (err) {
    return buildGoogleTasksErrorResponse(err)
  }
}

export async function POST(req: NextRequest) {
  try {
    const { payload, user } = await authenticateGoogleTasksRequest(req)
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = (await req.json().catch(() => ({}))) as {
      listId?: string
      title?: string
      notes?: string
      due?: string | null
      parent?: string
      previous?: string
    }

    const listId = body.listId?.trim() || '@default'
    const title = body.title?.trim()
    if (!title) {
      return NextResponse.json({ error: 'Task title is required' }, { status: 400 })
    }

    const qs = new URLSearchParams()
    if (body.parent) qs.set('parent', body.parent)
    if (body.previous) qs.set('previous', body.previous)
    const suffix = qs.toString() ? `?${qs.toString()}` : ''

    const taskPayload: Record<string, unknown> = { title }
    if (body.notes !== undefined && body.notes !== '') taskPayload.notes = body.notes
    const normalizedDue = normalizeDueDateForGoogle(body.due)
    if (normalizedDue) taskPayload.due = normalizedDue

    const task = await googleTasksFetch<GoogleTaskItem>(
      payload,
      user.id,
      `/lists/${encodeURIComponent(listId)}/tasks${suffix}`,
      {
        method: 'POST',
        body: JSON.stringify(taskPayload),
      },
    )

    return NextResponse.json({ success: true, task }, { status: 201 })
  } catch (err) {
    return buildGoogleTasksErrorResponse(err)
  }
}
