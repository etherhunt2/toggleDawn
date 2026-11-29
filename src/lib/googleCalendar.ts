import type { Payload } from 'payload'
import { refreshGoogleAccessToken, GOOGLE_CALENDAR_SCOPE } from '@/lib/googleAuth'
import type { User } from '@/payload-types'

const GOOGLE_CALENDAR_API_BASE = 'https://www.googleapis.com/calendar/v3'

export interface GoogleCalendarEventDTO {
  id: string
  summary: string
  description?: string
  start: { dateTime?: string; date?: string }
  end: { dateTime?: string; date?: string }
  htmlLink?: string
  location?: string
  source?: 'google' | 'local'
}

export type CalendarAuthStatus =
  | { ok: true; accessToken: string; user: User }
  | {
      ok: false
      reason: 'unauthenticated' | 'not_google_user' | 'missing_calendar_scope' | 'token_expired' | 'not_configured'
      message: string
    }

export function hasGoogleCalendarScope(scopeStr: string | null | undefined): boolean {
  if (!scopeStr) return false
  const scopes = scopeStr.split(/\s+/)
  return scopes.some(
    (s) =>
      s === GOOGLE_CALENDAR_SCOPE ||
      s === 'https://www.googleapis.com/auth/calendar' ||
      s === 'https://www.googleapis.com/auth/calendar.readonly' ||
      s === 'https://www.googleapis.com/auth/calendar.events.readonly',
  )
}

export async function getValidGoogleCalendarAuth(
  payload: Payload,
  userId: number | string,
): Promise<CalendarAuthStatus> {
  const user = await payload.findByID({
    collection: 'users',
    id: userId,
    depth: 0,
    overrideAccess: true,
  })

  if (!user) {
    return { ok: false, reason: 'unauthenticated', message: 'User session not found.' }
  }

  if (user.authProvider !== 'google' && !user.googleId) {
    return {
      ok: false,
      reason: 'not_google_user',
      message: 'Connect your Google account to sync Google Calendar.',
    }
  }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim() || ''
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() || ''
  if (!clientId || !clientSecret) {
    return { ok: false, reason: 'not_configured', message: 'Google OAuth is not configured.' }
  }

  const authData = user.authData
  if (!hasGoogleCalendarScope(authData?.scope)) {
    return {
      ok: false,
      reason: 'missing_calendar_scope',
      message: 'Grant Google Calendar access to load your live calendar events.',
    }
  }

  const expiresAtMs = authData?.expiresAt ? new Date(authData.expiresAt).getTime() : 0
  const needsRefresh =
    !authData?.accessToken || (expiresAtMs > 0 && Date.now() >= expiresAtMs - 60_000)

  if (!needsRefresh && authData?.accessToken) {
    return { ok: true, accessToken: authData.accessToken, user }
  }

  if (!authData?.refreshToken) {
    return {
      ok: false,
      reason: 'token_expired',
      message: 'Google session expired. Re-connect Google to refresh.',
    }
  }

  try {
    const refreshed = await refreshGoogleAccessToken({
      refreshToken: authData.refreshToken,
      clientId,
      clientSecret,
    })

    const nextExpiresAt = refreshed.expires_in
      ? new Date(Date.now() + refreshed.expires_in * 1000).toISOString()
      : null

    const updatedUser = await payload.update({
      collection: 'users',
      id: user.id,
      depth: 0,
      overrideAccess: true,
      data: {
        authData: {
          ...authData,
          accessToken: refreshed.access_token,
          refreshToken: refreshed.refresh_token || authData.refreshToken,
          tokenType: refreshed.token_type || authData.tokenType || 'Bearer',
          scope: refreshed.scope || authData.scope,
          expiresAt: nextExpiresAt,
        },
      },
    })

    return { ok: true, accessToken: refreshed.access_token, user: updatedUser }
  } catch {
    return {
      ok: false,
      reason: 'token_expired',
      message: 'Could not refresh Google Calendar token.',
    }
  }
}

export async function fetchGoogleCalendarEvents(
  accessToken: string,
  timeMinIso: string,
  timeMaxIso: string,
): Promise<GoogleCalendarEventDTO[]> {
  const url = new URL(`${GOOGLE_CALENDAR_API_BASE}/calendars/primary/events`)
  url.searchParams.set('singleEvents', 'true')
  url.searchParams.set('orderBy', 'startTime')
  url.searchParams.set('timeMin', timeMinIso)
  url.searchParams.set('timeMax', timeMaxIso)
  url.searchParams.set('maxResults', '50')

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
  })

  if (!res.ok) {
    const errText = await res.text().catch(() => '')
    throw new Error(`Google Calendar API error (${res.status}): ${errText}`)
  }

  const data = (await res.json()) as { items?: any[] }
  return (data.items || []).map((item) => ({
    id: String(item.id),
    summary: String(item.summary || 'Untitled Event'),
    description: item.description ? String(item.description) : undefined,
    start: item.start || {},
    end: item.end || {},
    htmlLink: item.htmlLink ? String(item.htmlLink) : undefined,
    location: item.location ? String(item.location) : undefined,
    source: 'google' as const,
  }))
}

export async function createGoogleCalendarEvent(
  accessToken: string,
  params: { summary: string; description?: string; date: string; startTime?: string; endTime?: string },
): Promise<GoogleCalendarEventDTO> {
  const start = params.startTime
    ? { dateTime: new Date(`${params.date}T${params.startTime}:00`).toISOString() }
    : { date: params.date }

  const end = params.endTime
    ? { dateTime: new Date(`${params.date}T${params.endTime}:00`).toISOString() }
    : params.startTime
      ? { dateTime: new Date(new Date(`${params.date}T${params.startTime}:00`).getTime() + 3600000).toISOString() }
      : { date: params.date }

  const res = await fetch(`${GOOGLE_CALENDAR_API_BASE}/calendars/primary/events`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      summary: params.summary,
      description: params.description,
      start,
      end,
    }),
    cache: 'no-store',
  })

  if (!res.ok) {
    const errText = await res.text().catch(() => '')
    throw new Error(`Failed to create event (${res.status}): ${errText}`)
  }

  const item = await res.json()
  return {
    id: String(item.id),
    summary: String(item.summary || params.summary),
    description: item.description,
    start: item.start || start,
    end: item.end || end,
    htmlLink: item.htmlLink,
    source: 'google',
  }
}
