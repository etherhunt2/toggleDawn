import { NextRequest, NextResponse } from 'next/server'
import {
  authenticateGoogleTasksRequest,
  buildGoogleTasksErrorResponse,
  googleTasksFetch,
  type GoogleTaskList,
} from '@/lib/googleTasks'

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ listId: string }> },
) {
  try {
    const { payload, user } = await authenticateGoogleTasksRequest(req)
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { listId } = await context.params
    const body = (await req.json().catch(() => ({}))) as { title?: string }
    const title = body.title?.trim()
    if (!title) {
      return NextResponse.json({ error: 'Task list title is required' }, { status: 400 })
    }

    const list = await googleTasksFetch<GoogleTaskList>(
      payload,
      user.id,
      `/users/@me/lists/${encodeURIComponent(listId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ id: listId, title }),
      },
    )

    return NextResponse.json({ success: true, list })
  } catch (err) {
    return buildGoogleTasksErrorResponse(err)
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ listId: string }> },
) {
  try {
    const { payload, user } = await authenticateGoogleTasksRequest(req)
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { listId } = await context.params
    await googleTasksFetch<void>(
      payload,
      user.id,
      `/users/@me/lists/${encodeURIComponent(listId)}`,
      { method: 'DELETE' },
    )

    return NextResponse.json({ success: true })
  } catch (err) {
    return buildGoogleTasksErrorResponse(err)
  }
}
