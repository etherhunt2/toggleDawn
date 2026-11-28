import { NextRequest, NextResponse } from 'next/server'
import {
  authenticateGoogleTasksRequest,
  buildGoogleTasksErrorResponse,
  googleTasksFetch,
  normalizeDueDateForGoogle,
  type GoogleTaskItem,
} from '@/lib/googleTasks'

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ taskId: string }> },
) {
  try {
    const { payload, user } = await authenticateGoogleTasksRequest(req)
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { taskId } = await context.params
    const body = (await req.json().catch(() => ({}))) as {
      listId?: string
      title?: string
      notes?: string | null
      due?: string | null
      status?: 'needsAction' | 'completed'
      move?: boolean
      parent?: string | null
      previous?: string | null
    }

    const listId = body.listId?.trim() || '@default'

    if (body.move) {
      const qs = new URLSearchParams()
      if (body.parent) qs.set('parent', body.parent)
      if (body.previous) qs.set('previous', body.previous)
      const suffix = qs.toString() ? `?${qs.toString()}` : ''

      const moved = await googleTasksFetch<GoogleTaskItem>(
        payload,
        user.id,
        `/lists/${encodeURIComponent(listId)}/tasks/${encodeURIComponent(taskId)}/move${suffix}`,
        { method: 'POST' },
      )
      return NextResponse.json({ success: true, task: moved })
    }

    const patchBody: Record<string, unknown> = { id: taskId }
    if (body.title !== undefined) patchBody.title = body.title.trim()
    if (body.notes !== undefined) patchBody.notes = body.notes ?? ''
    if (body.due !== undefined) {
      patchBody.due = normalizeDueDateForGoogle(body.due)
    }
    if (body.status !== undefined) {
      patchBody.status = body.status
      if (body.status === 'needsAction') {
        patchBody.completed = null
      }
    }

    const task = await googleTasksFetch<GoogleTaskItem>(
      payload,
      user.id,
      `/lists/${encodeURIComponent(listId)}/tasks/${encodeURIComponent(taskId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(patchBody),
      },
    )

    return NextResponse.json({ success: true, task })
  } catch (err) {
    return buildGoogleTasksErrorResponse(err)
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ taskId: string }> },
) {
  try {
    const { payload, user } = await authenticateGoogleTasksRequest(req)
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { taskId } = await context.params
    const listId = req.nextUrl.searchParams.get('listId')?.trim() || '@default'

    await googleTasksFetch<void>(
      payload,
      user.id,
      `/lists/${encodeURIComponent(listId)}/tasks/${encodeURIComponent(taskId)}`,
      { method: 'DELETE' },
    )

    return NextResponse.json({ success: true })
  } catch (err) {
    return buildGoogleTasksErrorResponse(err)
  }
}
