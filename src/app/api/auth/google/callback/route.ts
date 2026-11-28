import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import {
  OAUTH_COOKIES,
  exchangeGoogleCode,
  fetchGoogleUserInfo,
  getGoogleOAuthConfig,
  safeCompareStrings,
  sanitizeRedirectTarget,
  upsertGoogleUserAndCreateSession,
} from '@/lib/googleAuth'

function clearOAuthTempCookies(res: NextResponse) {
  res.cookies.delete(OAUTH_COOKIES.state)
  res.cookies.delete(OAUTH_COOKIES.verifier)
  res.cookies.delete(OAUTH_COOKIES.redirect)
}

function redirectWithError(origin: string, code: string) {
  const url = new URL('/login', origin)
  url.searchParams.set('error', code)
  const res = NextResponse.redirect(url, { status: 302 })
  clearOAuthTempCookies(res)
  return res
}

export async function GET(req: NextRequest) {
  const { clientId, clientSecret, origin, redirectUri, isConfigured } = getGoogleOAuthConfig(req)

  if (!isConfigured) {
    return redirectWithError(origin, 'google_not_configured')
  }

  const { searchParams } = req.nextUrl
  const oauthError = searchParams.get('error')
  if (oauthError) {
    return redirectWithError(
      origin,
      oauthError === 'access_denied' ? 'google_access_denied' : 'google_auth_failed',
    )
  }

  const code = searchParams.get('code')
  const state = searchParams.get('state')
  const cookieState = req.cookies.get(OAUTH_COOKIES.state)?.value
  const codeVerifier = req.cookies.get(OAUTH_COOKIES.verifier)?.value
  const redirectTarget = sanitizeRedirectTarget(req.cookies.get(OAUTH_COOKIES.redirect)?.value)

  if (!code || !state || !cookieState || !codeVerifier || !safeCompareStrings(state, cookieState)) {
    return redirectWithError(origin, 'google_state_mismatch')
  }

  try {
    const tokenData = await exchangeGoogleCode({
      code,
      codeVerifier,
      clientId,
      clientSecret,
      redirectUri,
    })

    if (!tokenData.access_token) {
      return redirectWithError(origin, 'google_token_exchange_failed')
    }

    const userInfo = await fetchGoogleUserInfo(tokenData.access_token)
    if (!userInfo.sub || !userInfo.email) {
      return redirectWithError(origin, 'google_profile_fetch_failed')
    }

    if (userInfo.email_verified === false) {
      return redirectWithError(origin, 'google_email_unverified')
    }

    const payload = await getPayload({ config: configPromise })
    const { token, cookieName, tokenExpiration } = await upsertGoogleUserAndCreateSession({
      payload,
      userInfo,
      tokenData,
    })

    const destination = new URL(redirectTarget, origin)
    const response = NextResponse.redirect(destination, { status: 302 })
    clearOAuthTempCookies(response)

    const isHttps = origin.startsWith('https://')
    response.cookies.set(cookieName, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isHttps,
      path: '/',
      maxAge: tokenExpiration,
    })

    return response
  } catch (err) {
    console.error('[Google OAuth Callback] Failed to authenticate operator:', err)
    return redirectWithError(origin, 'google_auth_failed')
  }
}
