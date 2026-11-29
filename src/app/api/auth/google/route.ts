import { NextRequest, NextResponse } from 'next/server'
import {
  GOOGLE_CALENDAR_SCOPE,
  OAUTH_COOKIES,
  OAUTH_TEMP_COOKIE_MAX_AGE,
  buildGoogleAuthorizationUrl,
  deriveCodeChallenge,
  generateCodeVerifier,
  generateOAuthState,
  getGoogleOAuthConfig,
  sanitizeRedirectTarget,
} from '@/lib/googleAuth'

export async function GET(req: NextRequest) {
  const { clientId, origin, redirectUri, isConfigured } = getGoogleOAuthConfig(req)

  if (!isConfigured) {
    const errUrl = new URL('/login', origin)
    errUrl.searchParams.set('error', 'google_not_configured')
    return NextResponse.redirect(errUrl, { status: 302 })
  }

  const state = generateOAuthState()
  const codeVerifier = generateCodeVerifier()
  const codeChallenge = deriveCodeChallenge(codeVerifier)
  const redirectAfterLogin = sanitizeRedirectTarget(req.nextUrl.searchParams.get('redirect'))
  const includeCalendar = req.nextUrl.searchParams.get('calendar') === '1'

  const authUrl = buildGoogleAuthorizationUrl({
    clientId,
    redirectUri,
    state,
    codeChallenge,
    extraScopes: includeCalendar ? [GOOGLE_CALENDAR_SCOPE] : undefined,
  })

  const isHttps = origin.startsWith('https://')
  const response = NextResponse.redirect(authUrl, { status: 302 })

  const cookieOptions = {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: isHttps,
    path: '/',
    maxAge: OAUTH_TEMP_COOKIE_MAX_AGE,
  }

  response.cookies.set(OAUTH_COOKIES.state, state, cookieOptions)
  response.cookies.set(OAUTH_COOKIES.verifier, codeVerifier, cookieOptions)
  response.cookies.set(OAUTH_COOKIES.redirect, redirectAfterLogin, cookieOptions)

  return response
}
