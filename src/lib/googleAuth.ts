import crypto from 'crypto'
import type { NextRequest } from 'next/server'
import { getFieldsToSign, jwtSign, type Payload } from 'payload'
import type { User } from '@/payload-types'

export const GOOGLE_CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.events'

export const GOOGLE_OAUTH_SCOPES = [
  'openid',
  'email',
  'profile',
  'https://www.googleapis.com/auth/tasks',
] as const

export const OAUTH_COOKIES = {
  state: 'td_google_oauth_state',
  verifier: 'td_google_oauth_verifier',
  redirect: 'td_google_oauth_redirect',
} as const

export const OAUTH_TEMP_COOKIE_MAX_AGE = 60 * 10 // 10 minutes

export interface GoogleTokenResponse {
  access_token: string
  expires_in?: number
  refresh_token?: string
  scope?: string
  token_type?: string
  id_token?: string
}

export interface GoogleUserInfo {
  sub: string
  email?: string
  email_verified?: boolean
  name?: string
  given_name?: string
  family_name?: string
  picture?: string
  locale?: string
}

export function getRequestOrigin(req: NextRequest): string {
  const forwardedProto = req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim()
  const forwardedHost = req.headers.get('x-forwarded-host')?.split(',')[0]?.trim()
  if (forwardedHost) {
    return `${forwardedProto || 'https'}://${forwardedHost}`
  }
  return (
    req.nextUrl.origin ||
    process.env.NEXT_PUBLIC_SERVER_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : 'http://localhost:3000')
  )
}

export function getGoogleOAuthConfig(req: NextRequest) {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim() || ''
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() || ''
  const origin = getRequestOrigin(req)
  const redirectUri =
    process.env.GOOGLE_REDIRECT_URI?.trim() || `${origin}/api/auth/google/callback`

  return {
    clientId,
    clientSecret,
    origin,
    redirectUri,
    isConfigured: Boolean(clientId && clientSecret),
  }
}

export function generateOAuthState(): string {
  return crypto.randomBytes(32).toString('hex')
}

export function generateCodeVerifier(): string {
  return crypto.randomBytes(32).toString('base64url')
}

export function deriveCodeChallenge(verifier: string): string {
  return crypto.createHash('sha256').update(verifier).digest('base64url')
}

export function safeCompareStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8')
  const bufB = Buffer.from(b, 'utf8')
  if (bufA.length !== bufB.length) return false
  return crypto.timingSafeEqual(bufA, bufB)
}

export function sanitizeRedirectTarget(rawTarget: string | null | undefined): string {
  if (!rawTarget || typeof rawTarget !== 'string') return '/'
  if (!rawTarget.startsWith('/') || rawTarget.startsWith('//')) return '/'
  return rawTarget
}

export function buildGoogleAuthorizationUrl(params: {
  clientId: string
  redirectUri: string
  state: string
  codeChallenge: string
  extraScopes?: string[]
}): string {
  const scopes = Array.from(new Set([...GOOGLE_OAUTH_SCOPES, ...(params.extraScopes || [])]))
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  url.searchParams.set('client_id', params.clientId)
  url.searchParams.set('redirect_uri', params.redirectUri)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('scope', scopes.join(' '))
  url.searchParams.set('state', params.state)
  url.searchParams.set('code_challenge', params.codeChallenge)
  url.searchParams.set('code_challenge_method', 'S256')
  url.searchParams.set('access_type', 'offline')
  url.searchParams.set('include_granted_scopes', 'true')
  url.searchParams.set('prompt', 'select_account consent')
  return url.toString()
}

export async function refreshGoogleAccessToken(params: {
  refreshToken: string
  clientId: string
  clientSecret: string
}): Promise<GoogleTokenResponse> {
  const body = new URLSearchParams({
    refresh_token: params.refreshToken,
    client_id: params.clientId,
    client_secret: params.clientSecret,
    grant_type: 'refresh_token',
  })

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
    cache: 'no-store',
  })

  if (!res.ok) {
    const errText = await res.text().catch(() => '')
    throw new Error(`Google token refresh failed (${res.status}): ${errText}`)
  }

  return (await res.json()) as GoogleTokenResponse
}

export async function exchangeGoogleCode(params: {
  code: string
  codeVerifier: string
  clientId: string
  clientSecret: string
  redirectUri: string
}): Promise<GoogleTokenResponse> {
  const body = new URLSearchParams({
    code: params.code,
    client_id: params.clientId,
    client_secret: params.clientSecret,
    redirect_uri: params.redirectUri,
    grant_type: 'authorization_code',
    code_verifier: params.codeVerifier,
  })

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
    cache: 'no-store',
  })

  if (!res.ok) {
    const errText = await res.text().catch(() => '')
    throw new Error(`Google token exchange failed (${res.status}): ${errText}`)
  }

  return (await res.json()) as GoogleTokenResponse
}

export async function fetchGoogleUserInfo(accessToken: string): Promise<GoogleUserInfo> {
  const res = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
  })

  if (!res.ok) {
    const errText = await res.text().catch(() => '')
    throw new Error(`Google userinfo fetch failed (${res.status}): ${errText}`)
  }

  return (await res.json()) as GoogleUserInfo
}

/**
 * Best-effort download of the user's Google profile image into Payload's `media` collection.
 * Wrapped defensively so read-only serverless runtimes (e.g. Vercel) fall back seamlessly
 * to `profileImageUrl` stored directly on the `users` table.
 */
async function trySyncGoogleAvatarMedia(
  payload: Payload,
  params: { pictureUrl: string; googleSub: string; displayName: string },
): Promise<number | string | null> {
  try {
    const res = await fetch(params.pictureUrl, {
      signal: AbortSignal.timeout(4000),
      cache: 'no-store',
    })
    if (!res.ok) return null

    const contentType = res.headers.get('content-type')?.split(';')[0]?.trim() || 'image/jpeg'
    if (!contentType.startsWith('image/')) return null

    const arrayBuffer = await res.arrayBuffer()
    if (!arrayBuffer.byteLength || arrayBuffer.byteLength > 5 * 1024 * 1024) return null

    const extMap: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/jpg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
      'image/gif': 'gif',
    }
    const ext = extMap[contentType] || 'jpg'
    const safeSub = params.googleSub.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'user'

    const mediaDoc = await payload.create({
      collection: 'media',
      overrideAccess: true,
      data: {
        alt: `${params.displayName} Google profile avatar`,
      },
      file: {
        name: `google-avatar-${safeSub}-${Date.now()}.${ext}`,
        data: Buffer.from(arrayBuffer),
        mimetype: contentType,
        size: arrayBuffer.byteLength,
      },
    })

    return mediaDoc?.id ?? null
  } catch {
    // Expected on read-only serverless filesystems or transient CDN failures; profileImageUrl remains populated
    return null
  }
}

type StoredSession = NonNullable<User['sessions']>[number]

function pruneExpiredSessions(
  sessions: Array<{ id: string; createdAt?: string | Date | null; expiresAt: string | Date }> | null | undefined,
): StoredSession[] {
  if (!Array.isArray(sessions)) return []
  const now = new Date()
  const active: StoredSession[] = []
  for (const s of sessions) {
    if (!s?.id || !s?.expiresAt) continue
    const exp = s.expiresAt instanceof Date ? s.expiresAt : new Date(s.expiresAt)
    if (exp <= now) continue
    active.push({
      id: s.id,
      createdAt:
        s.createdAt instanceof Date ? s.createdAt.toISOString() : (s.createdAt ?? null),
      expiresAt: exp.toISOString(),
    })
  }
  return active
}

/**
 * Creates or updates the Payload `users` document with verified Google profile & auth data,
 * persists a Payload session row in `users_sessions`, and mints a compatible Payload JWT cookie.
 */
export async function upsertGoogleUserAndCreateSession(params: {
  payload: Payload
  userInfo: GoogleUserInfo
  tokenData: GoogleTokenResponse
}) {
  const { payload, userInfo, tokenData } = params
  const normalizedEmail = userInfo.email!.toLowerCase().trim()
  const displayName =
    userInfo.name?.trim() ||
    [userInfo.given_name, userInfo.family_name].filter(Boolean).join(' ').trim() ||
    normalizedEmail.split('@')[0]

  // Look up existing user by googleId first, then fall back to verified email match
  const byGoogleId = await payload.find({
    collection: 'users',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    pagination: false,
    where: {
      googleId: { equals: userInfo.sub },
    },
  })

  let existingUser = byGoogleId.docs[0] ?? null

  if (!existingUser) {
    const byEmail = await payload.find({
      collection: 'users',
      depth: 0,
      limit: 1,
      overrideAccess: true,
      pagination: false,
      where: {
        email: { equals: normalizedEmail },
      },
    })
    existingUser = byEmail.docs[0] ?? null
  }

  // Upload Google avatar to Media collection only on first link or when avatar URL changes
  let uploadedMediaId: number | null = null
  const existingProfileUrl = existingUser?.profileImageUrl
  const existingProfileMediaId =
    typeof existingUser?.profileImage === 'object' && existingUser?.profileImage !== null
      ? existingUser.profileImage.id
      : existingUser?.profileImage

  if (
    userInfo.picture &&
    (!existingProfileMediaId || existingProfileUrl !== userInfo.picture)
  ) {
    const syncedId = await trySyncGoogleAvatarMedia(payload, {
      pictureUrl: userInfo.picture,
      googleSub: userInfo.sub,
      displayName,
    })
    uploadedMediaId = typeof syncedId === 'number' ? syncedId : null
  }

  const nowIso = new Date().toISOString()
  const tokenExpiresAt = tokenData.expires_in
    ? new Date(Date.now() + tokenData.expires_in * 1000).toISOString()
    : null

  const existingAuthData = existingUser?.authData

  const googleFields = {
    name: displayName,
    givenName: userInfo.given_name ?? existingUser?.givenName ?? null,
    familyName: userInfo.family_name ?? existingUser?.familyName ?? null,
    profileImageUrl: userInfo.picture ?? existingProfileUrl ?? null,
    ...(uploadedMediaId ? { profileImage: uploadedMediaId } : {}),
    locale: userInfo.locale ?? existingUser?.locale ?? null,
    emailVerified: Boolean(userInfo.email_verified),
    authProvider: 'google' as const,
    googleId: userInfo.sub,
    lastLoginAt: nowIso,
    authData: {
      provider: 'google',
      providerAccountId: userInfo.sub,
      tokenType: tokenData.token_type || 'Bearer',
      scope: tokenData.scope || GOOGLE_OAUTH_SCOPES.join(' '),
      accessToken: tokenData.access_token || null,
      refreshToken: tokenData.refresh_token || existingAuthData?.refreshToken || null,
      expiresAt: tokenExpiresAt,
      rawProfile: userInfo as unknown as Record<string, unknown>,
    },
  }

  let userDoc: User
  if (existingUser) {
    userDoc = await payload.update({
      collection: 'users',
      id: existingUser.id,
      depth: 0,
      overrideAccess: true,
      data: {
        ...googleFields,
        // Preserve existing role on linked accounts
        role: existingUser.role || 'user',
      },
    })
  } else {
    const isBootstrapAdmin = normalizedEmail === 'admin@toggledawn.com'
    userDoc = await payload.create({
      collection: 'users',
      depth: 0,
      overrideAccess: true,
      data: {
        email: normalizedEmail,
        // Unguessable random credential satisfies Payload's local auth strategy schema cleanly
        password: crypto.randomBytes(32).toString('hex'),
        role: isBootstrapAdmin ? 'admin' : 'user',
        ...googleFields,
      },
    })
  }

  // Create Payload session entry matching Payload 3.91 JWTAuthentication requirements
  const collectionConfig = payload.collections['users']!.config
  const tokenExpiration = collectionConfig.auth.tokenExpiration || 60 * 60 * 24 * 7

  let sid: string | undefined
  if (collectionConfig.auth.useSessions) {
    sid = crypto.randomUUID()
    const now = new Date()
    const expiresAt = new Date(now.getTime() + tokenExpiration * 1000)
    const nextSessions = [
      ...pruneExpiredSessions(userDoc.sessions),
      {
        id: sid,
        createdAt: now.toISOString(),
        expiresAt: expiresAt.toISOString(),
      },
    ]

    userDoc.sessions = nextSessions
    await payload.db.updateOne({
      id: userDoc.id,
      collection: collectionConfig.slug,
      data: {
        ...userDoc,
        sessions: nextSessions,
        updatedAt: null,
      },
      returning: false,
    })
  }

  const fieldsToSign = getFieldsToSign({
    collectionConfig,
    email: userDoc.email,
    sid,
    user: userDoc,
  })

  const { token, exp } = await jwtSign({
    fieldsToSign,
    secret: payload.secret,
    tokenExpiration,
  })

  const cookiePrefix = payload.config.cookiePrefix || 'payload'

  return {
    user: userDoc,
    token,
    exp,
    tokenExpiration,
    cookieName: `${cookiePrefix}-token`,
  }
}
