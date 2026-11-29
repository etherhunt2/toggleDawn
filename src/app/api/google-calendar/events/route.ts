import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import {
  createGoogleCalendarEvent,
  fetchGoogleCalendarEvents,
  getValidGoogleCalendarAuth,
  type GoogleCalendarEventDTO,
} from '@/lib/googleCalendar'

export async function GET(req: NextRequest) {
  try {
    const payload = await getPayload({ config: configPromise })
    const { user } = await payload.auth({ headers: req.headers })

    if (!user) {
      return NextResponse.json({ connected: false, events: [], localEvents: [] }, { status: 401 })
    }

    const dateParam = req.nextUrl.searchParams.get('date')
    const baseDate = dateParam ? new Date(dateParam) : new Date()
    const timeMin = new Date(baseDate.getFullYear(), baseDate.getMonth(), 1).toISOString()
    const timeMax = new Date(baseDate.getFullYear(), baseDate.getMonth() + 1, 7, 23, 59, 59).toISOString()

    // Always load ToggleDawn local schedule events for the user as reliable baseline
    const schedulesRes = await payload.find({
      collection: 'schedules',
      where: { owner: { equals: user.id } },
      limit: 100,
      sort: 'date',
      depth: 0,
    })

    const localEvents: GoogleCalendarEventDTO[] = (schedulesRes.docs || []).map((s: any) => {
      const ymd = typeof s.date === 'string' ? s.date.slice(0, 10) : new Date().toISOString().slice(0, 10)
      return {
        id: `local-${s.id}`,
        summary: s.title,
        description: s.description || undefined,
        start: s.startTime ? { dateTime: `${ymd}T${s.startTime}:00` } : { date: ymd },
        end: s.endTime ? { dateTime: `${ymd}T${s.endTime}:00` } : { date: ymd },
        source: 'local',
      }
    })

    const auth = await getValidGoogleCalendarAuth(payload, user.id)
    if (!auth.ok) {
      return NextResponse.json({
        connected: false,
        reason: auth.reason,
        message: auth.message,
        events: [],
        localEvents,
      })
    }

    const googleEvents = await fetchGoogleCalendarEvents(auth.accessToken, timeMin, timeMax)
    return NextResponse.json({
      connected: true,
      events: googleEvents,
      localEvents,
    })
  } catch (err) {
    return NextResponse.json(
      {
        connected: false,
        reason: 'api_error',
        error: err instanceof Error ? err.message : 'Failed to fetch calendar events',
        events: [],
        localEvents: [],
      },
      { status: 500 },
    )
  }
}

export async function POST(req: NextRequest) {
  try {
    const payload = await getPayload({ config: configPromise })
    const { user } = await payload.auth({ headers: req.headers })
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = (await req.json().catch(() => ({}))) as {
      summary?: string
      description?: string
      date?: string
      startTime?: string
      endTime?: string
    }

    const summary = body.summary?.trim()
    const date = body.date?.trim()
    if (!summary || !date) {
      return NextResponse.json({ error: 'Event title and date are required' }, { status: 400 })
    }

    const auth = await getValidGoogleCalendarAuth(payload, user.id)
    if (!auth.ok) {
      return NextResponse.json(
        { connected: false, reason: auth.reason, error: auth.message },
        { status: 400 },
      )
    }

    const event = await createGoogleCalendarEvent(auth.accessToken, {
      summary,
      description: body.description,
      date,
      startTime: body.startTime,
      endTime: body.endTime,
    })

    return NextResponse.json({ success: true, event }, { status: 201 })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create event' },
      { status: 500 },
    )
  }
}
