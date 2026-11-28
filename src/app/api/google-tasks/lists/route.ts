import { NextRequest, NextResponse } from 'next/server'
import {
  authenticateGoogleTasksRequest,
  buildGoogleTasksErrorResponse,
  googleTasksFetch,
  type GoogleTaskList,
} from '@/lib/googleTasks'
import { saveGoogleTasksListsSnapshot } from '@/lib/googleTasksCache'

export async function GET(req: NextRequest) {
  try {
    const { payload, user } = await authenticateGoogleTasksRequest(req)
    if (!user) {
      return NextResponse.json(
        { connected: false, reason: 'unauthenticated', lists: [] },
        { status: 401 },
      )
    }

    const data = await googleTasksFetch<{ items?: GoogleTaskList[] }>(
      payload,
      user.id,
      '/users/@me/lists?maxResults=100',
    )

    const lists = data?.items ?? []
    void saveGoogleTasksListsSnapshot(user.id, lists)

    return NextResponse.json({
      connected: true,
      lists,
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

    const body = (await req.json().catch(() => ({}))) as { title?: string }
    const title = body.title?.trim()
    if (!title) {
      return NextResponse.json({ error: 'Task list title is required' }, { status: 400 })
    }

    const list = await googleTasksFetch<GoogleTaskList>(
      payload,
      user.id,
      '/users/@me/lists',
      {
        method: 'POST',
        body: JSON.stringify({ title }),
      },
    )

    return NextResponse.json({ success: true, list }, { status: 201 })
  } catch (err) {
    return buildGoogleTasksErrorResponse(err)
  }
}
