import { NextResponse, type NextRequest } from 'next/server'
import { getPayload, type Payload } from 'payload'
import configPromise from '@payload-config'
import { refreshGoogleAccessToken } from '@/lib/googleAuth'
import type { User } from '@/payload-types'

const GOOGLE_TASKS_API_BASE = 'https://tasks.googleapis.com/tasks/v1'
const TASKS_SCOPE = 'https://www.googleapis.com/auth/tasks'

export interface GoogleTaskList {
  id: string
  title: string
  updated?: string
  selfLink?: string
}

export interface GoogleTaskItem {
  id: string
  title: string
  updated?: string
  selfLink?: string
  parent?: string
  position?: string
  notes?: string
  status: 'needsAction' | 'completed'
  due?: string
  completed?: string
  deleted?: boolean
  hidden?: boolean
  links?: Array<{ type?: string; description?: string; link?: string }>
}

export type GoogleTasksFailureReason =
  | 'unauthenticated'
  | 'not_configured'
  | 'not_google_user'
  | 'missing_tasks_scope'
  | 'token_expired'
  | 'api_error'

export type GoogleTasksAuthResult =
  | { ok: true; accessToken: string; user: User }
  | { ok: false; reason: GoogleTasksFailureReason; message: string }

function hasTasksScope(scopeStr: string | null | undefined): boolean {
  if (!scopeStr) return false
  return scopeStr.split(/\s+/).some((s) => s === TASKS_SCOPE || s === `${TASKS_SCOPE}.readonly`)
}

function getOAuthCredentials() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim() || ''
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() || ''
  return {
    clientId,
    clientSecret,
    isConfigured: Boolean(clientId && clientSecret),
  }
}

/**
 * Resolves a valid Google Tasks OAuth access token for the current Payload user,
 * refreshing via stored `refreshToken` and persisting updated token state in PostgreSQL when needed.
 */
export async function getValidGoogleTasksAuth(
  payload: Payload,
  userId: number | string,
): Promise<GoogleTasksAuthResult> {
  const user = await payload.findByID({
    collection: 'users',
    id: userId,
    depth: 0,
    overrideAccess: true,
  })

  if (!user) {
    return {
      ok: false,
      reason: 'unauthenticated',
      message: 'Authenticated session not found.',
    }
  }

  if (user.authProvider !== 'google' && !user.googleId) {
    return {
      ok: false,
      reason: 'not_google_user',
      message: 'Sign in with your Google Account to access and manage Google Tasks.',
    }
  }

  const { clientId, clientSecret, isConfigured } = getOAuthCredentials()
  if (!isConfigured) {
    return {
      ok: false,
      reason: 'not_configured',
      message: 'Google OAuth credentials are not configured on the server.',
    }
  }

  const authData = user.authData
  if (!hasTasksScope(authData?.scope)) {
    return {
      ok: false,
      reason: 'missing_tasks_scope',
      message: 'Google Tasks permission has not been granted yet. Please re-authorize with Google.',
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
      message: 'Your Google session expired. Please sign in with Google again.',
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
      message: 'Could not refresh Google Tasks token. Please re-authenticate with Google.',
    }
  }
}

/**
 * Forces a token refresh if Google rejects the current token with HTTP 401.
 */
async function forceRefreshToken(
  payload: Payload,
  user: User,
): Promise<string | null> {
  const { clientId, clientSecret, isConfigured } = getOAuthCredentials()
  const refreshToken = user.authData?.refreshToken
  if (!isConfigured || !refreshToken) return null

  try {
    const refreshed = await refreshGoogleAccessToken({
      refreshToken,
      clientId,
      clientSecret,
    })
    const nextExpiresAt = refreshed.expires_in
      ? new Date(Date.now() + refreshed.expires_in * 1000).toISOString()
      : null

    await payload.update({
      collection: 'users',
      id: user.id,
      depth: 0,
      overrideAccess: true,
      data: {
        authData: {
          ...(user.authData ?? {}),
          accessToken: refreshed.access_token,
          refreshToken: refreshed.refresh_token || refreshToken,
          tokenType: refreshed.token_type || user.authData?.tokenType || 'Bearer',
          scope: refreshed.scope || user.authData?.scope,
          expiresAt: nextExpiresAt,
        },
      },
    })

    return refreshed.access_token
  } catch {
    return null
  }
}

export class GoogleTasksApiError extends Error {
  status: number
  reason: GoogleTasksFailureReason

  constructor(message: string, status: number, reason: GoogleTasksFailureReason) {
    super(message)
    this.status = status
    this.reason = reason
  }
}

/**
 * Executes a typed request against Google Tasks REST API v1 with automatic 401 refresh retry.
 */
export async function googleTasksFetch<T>(
  payload: Payload,
  userId: number | string,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const auth = await getValidGoogleTasksAuth(payload, userId)
  if (!auth.ok) {
    throw new GoogleTasksApiError(auth.message, 401, auth.reason)
  }

  const doRequest = (token: string) =>
    fetch(`${GOOGLE_TASKS_API_BASE}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init.headers || {}),
      },
      cache: 'no-store',
    })

  let res = await doRequest(auth.accessToken)

  if (res.status === 401) {
    const freshToken = await forceRefreshToken(payload, auth.user)
    if (!freshToken) {
      throw new GoogleTasksApiError(
        'Google session expired. Please sign in with Google again.',
        401,
        'token_expired',
      )
    }
    res = await doRequest(freshToken)
  }

  if (!res.ok) {
    const errBody = await res.text().catch(() => '')
    const lower = errBody.toLowerCase()
    if (
      res.status === 403 &&
      (lower.includes('insufficient') || lower.includes('scope') || lower.includes('permission'))
    ) {
      throw new GoogleTasksApiError(
        'Google Tasks permission missing or revoked. Please authorize Google Tasks.',
        403,
        'missing_tasks_scope',
      )
    }

    let parsedMsg = `Google Tasks API error (${res.status})`
    try {
      const json = JSON.parse(errBody)
      if (json?.error?.message) parsedMsg = String(json.error.message)
    } catch {
      // Keep fallback message
    }
    throw new GoogleTasksApiError(parsedMsg, res.status, 'api_error')
  }

  // Some endpoints (DELETE, POST /clear) return 204 No Content
  if (res.status === 204) {
    return undefined as T
  }

  const text = await res.text()
  if (!text) return undefined as T
  return JSON.parse(text) as T
}

export function normalizeDueDateForGoogle(due: string | null | undefined): string | null | undefined {
  if (due === undefined) return undefined
  if (due === null || due === '') return null
  // Convert HTML date input YYYY-MM-DD into RFC 3339 date expected by Google Tasks API
  if (/^\d{4}-\d{2}-\d{2}$/.test(due)) {
    return `${due}T00:00:00.000Z`
  }
  const parsed = new Date(due)
  if (isNaN(parsed.getTime())) return undefined
  return parsed.toISOString()
}

export async function authenticateGoogleTasksRequest(req: NextRequest) {
  const payload = await getPayload({ config: configPromise })
  const { user } = await payload.auth({ headers: req.headers })
  return { payload, user }
}

export function buildGoogleTasksErrorResponse(err: unknown) {
  if (err instanceof GoogleTasksApiError) {
    const isAuthGate =
      err.reason === 'not_google_user' ||
      err.reason === 'missing_tasks_scope' ||
      err.reason === 'token_expired' ||
      err.reason === 'not_configured'

    if (isAuthGate) {
      return NextResponse.json(
        {
          connected: false,
          reason: err.reason,
          error: err.message,
        },
        { status: 200 },
      )
    }

    return NextResponse.json(
      {
        connected: true,
        reason: err.reason,
        error: err.message,
      },
      { status: err.status >= 400 ? err.status : 500 },
    )
  }

  return NextResponse.json(
    {
      connected: true,
      reason: 'api_error',
      error: err instanceof Error ? err.message : 'Google Tasks request failed',
    },
    { status: 500 },
  )
}
