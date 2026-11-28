import { NextRequest, NextResponse } from 'next/server'
import {
  authenticateGoogleTasksRequest,
  buildGoogleTasksErrorResponse,
  googleTasksFetch,
} from '@/lib/googleTasks'

export async function POST(req: NextRequest) {
  try {
    const { payload, user } = await authenticateGoogleTasksRequest(req)
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = (await req.json().catch(() => ({}))) as { listId?: string }
    const listId = body.listId?.trim() || '@default'

    await googleTasksFetch<void>(
      payload,
      user.id,
      `/lists/${encodeURIComponent(listId)}/clear`,
      { method: 'POST' },
    )

    return NextResponse.json({ success: true })
  } catch (err) {
    return buildGoogleTasksErrorResponse(err)
  }
}
