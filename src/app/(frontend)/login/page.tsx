'use client'

import React, { useState, useRef, useEffect } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { gsap } from 'gsap'
import { Shield, Eye, EyeOff, AlertTriangle, Loader2, Lock, Sun, Moon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import { useAuthStore, mapPayloadUser } from '@/stores/useAuthStore'
import { useTheme } from '@/providers/Theme'

const GOOGLE_OAUTH_ERROR_MESSAGES: Record<string, string> = {
  google_not_configured:
    'Google OAuth is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to your environment variables.',
  google_access_denied: 'Google sign-in was cancelled before authorization completed.',
  google_state_mismatch: 'Security state verification failed or expired. Please try logging in with Google again.',
  google_token_exchange_failed: 'Could not exchange Google authorization code for access tokens.',
  google_profile_fetch_failed: 'Could not retrieve your Google profile details (name/email).',
  google_email_unverified: 'Your Google account email must be verified before accessing ToggleDawn.',
  google_auth_failed: 'Google authentication failed. Please try again or use your access code.',
}

export default function LoginPage({ initialMode }: { initialMode?: 'login' | 'signup' } = {}) {
  const router = useRouter()
  const pathname = usePathname()
  const { login, signup, isLoading, error, clearError } = useAuthStore()
  const { theme, setTheme } = useTheme()
  const isLightMode = theme === 'light'

  // Mode: 'login' or 'signup'
  const [authMode, setAuthMode] = useState<'login' | 'signup'>(() => {
    if (initialMode) return initialMode
    if (pathname?.includes('signup')) return 'signup'
    return 'login'
  })
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [validationError, setValidationError] = useState<string | null>(null)
  const [isVerifying, setIsVerifying] = useState(true)
  const [isGoogleRedirecting, setIsGoogleRedirecting] = useState(false)

  const containerRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const logoRef = useRef<HTMLDivElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const gridRef = useRef<HTMLDivElement>(null)

  // Read any OAuth callback error code after hydration without triggering cascading effect renders
  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    const errCode = params.get('error')
    if (!errCode) return
    const id = window.requestAnimationFrame(() => {
      setValidationError(
        GOOGLE_OAUTH_ERROR_MESSAGES[errCode] ?? 'Authentication failed. Please try again.',
      )
    })
    return () => window.cancelAnimationFrame(id)
  }, [])

  // Verify server session on mount to prevent stale-session redirect loops
  useEffect(() => {
    let isMounted = true

    const verifyAuth = async () => {
      try {
        const res = await fetch('/api/users/me', { credentials: 'include' })
        if (res.ok) {
          const data = await res.json()
          if (data?.user) {
            useAuthStore.setState({
              user: mapPayloadUser(data.user),
              isAuthenticated: true,
            })
            if (isMounted) {
              window.location.href = '/'
            }
            return
          }
        }
      } catch {
        // Network or server error
      }

      // No active server session — clear any stale localStorage
      useAuthStore.setState({ user: null, token: null, isAuthenticated: false })
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem('toggle-dawn-auth')
      }
      if (isMounted) {
        setIsVerifying(false)
      }
    }

    verifyAuth()

    return () => {
      isMounted = false
    }
  }, [router])

  // GSAP entrance animation
  useEffect(() => {
    if (isVerifying) return

    const ctx = gsap.context(() => {
      // Grid background pulse
      if (gridRef.current) {
        gsap.fromTo(
          gridRef.current,
          { opacity: 0 },
          { opacity: 0.15, duration: 2, ease: 'power2.out' },
        )
      }

      // Logo shield entrance
      if (logoRef.current) {
        gsap.fromTo(
          logoRef.current,
          { scale: 0, rotateY: 180, opacity: 0 },
          { scale: 1, rotateY: 0, opacity: 1, duration: 1, ease: 'back.out(1.7)', delay: 0.3 },
        )
      }

      // Card slide up
      if (cardRef.current) {
        gsap.fromTo(
          cardRef.current,
          { y: 60, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.8, ease: 'power3.out', delay: 0.5 },
        )
      }

      // Form fields stagger
      if (formRef.current) {
        const fields = formRef.current.querySelectorAll('.form-field')
        gsap.fromTo(
          fields,
          { x: -30, opacity: 0 },
          { x: 0, opacity: 1, duration: 0.5, stagger: 0.1, ease: 'power2.out', delay: 0.7 },
        )
      }
    }, containerRef)

    return () => ctx.revert()
  }, [isVerifying])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    clearError()
    setValidationError(null)

    if (authMode === 'signup') {
      if (password.length < 6) {
        setValidationError('Access code must be at least 6 characters.')
        return
      }
      if (password !== confirmPassword) {
        setValidationError('Access codes do not match.')
        return
      }

      const success = await signup(email.trim(), password, name.trim() || undefined)
      if (success) {
        if (cardRef.current) {
          gsap.to(cardRef.current, {
            y: -40,
            opacity: 0,
            duration: 0.4,
            ease: 'power2.in',
            onComplete: () => {
              window.location.href = '/'
            },
          })
        } else {
          window.location.href = '/'
        }
      }
    } else {
      const success = await login(email.trim(), password)
      if (success) {
        if (cardRef.current) {
          gsap.to(cardRef.current, {
            y: -40,
            opacity: 0,
            duration: 0.4,
            ease: 'power2.in',
            onComplete: () => {
              window.location.href = '/'
            },
          })
        } else {
          window.location.href = '/'
        }
      }
    }
  }

  if (isVerifying) {
    return (
      <div className="min-h-screen flex items-center justify-center relative overflow-hidden bg-[#eef4fa] dark:bg-[#060e1a] text-slate-900 dark:text-[#e6f1ff] transition-colors">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-sky-600 dark:text-[#00ff9d]" />
          <p className="font-data text-xs tracking-widest uppercase text-slate-600 dark:text-slate-400">
            VERIFYING OPERATOR CREDENTIALS...
          </p>
        </div>
      </div>
    )
  }

  return (
    <div
      ref={containerRef}
      className="min-h-screen py-10 flex items-center justify-center relative overflow-hidden bg-[#eef4fa] dark:bg-[#060e1a] text-slate-900 dark:text-[#e6f1ff] transition-colors"
    >
      {/* Top-right Theme Toggle on Auth Page */}
      <button
        type="button"
        onClick={() => setTheme(isLightMode ? 'dark' : 'light')}
        aria-label={`Switch to ${isLightMode ? 'dark' : 'light'} mode`}
        className="fixed top-4 right-4 z-30 flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-data text-xs border border-sky-600/25 dark:border-[#00ff9d]/30 bg-white/90 dark:bg-[#0a101e]/90 text-slate-700 dark:text-slate-200 hover:border-sky-600 dark:hover:border-[#00f0ff] shadow-sm transition-all cursor-pointer"
      >
        {isLightMode ? (
          <>
            <Moon className="w-3.5 h-3.5 text-sky-700" />
            <span>Dark Mode</span>
          </>
        ) : (
          <>
            <Sun className="w-3.5 h-3.5 text-amber-300" />
            <span>Light Mode</span>
          </>
        )}
      </button>

      {/* Animated grid background */}
      <div
        ref={gridRef}
        className="absolute inset-0 pointer-events-none opacity-0"
        style={{
          backgroundImage: `
            linear-gradient(var(--td-chart-grid) 1px, transparent 1px),
            linear-gradient(90deg, var(--td-chart-grid) 1px, transparent 1px)
          `,
          backgroundSize: '40px 40px',
        }}
      />

      {/* Radial glow */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 40%, var(--td-glow-cyan) 0%, transparent 60%)',
          opacity: isLightMode ? 0.35 : 0.25,
        }}
      />

      {/* Scan line */}
      <div
        className="absolute top-0 left-0 right-0 h-[2px] pointer-events-none animate-scan-down opacity-40"
        style={{
          background:
            'linear-gradient(90deg, transparent, var(--td-cyan), transparent)',
        }}
      />

      <div ref={cardRef} className="w-full max-w-md px-4 relative z-10">
        <Card className="border border-sky-600/20 dark:border-[#00ff9d]/20 bg-white/95 dark:bg-[#0a101e]/95 backdrop-blur-xl shadow-xl shadow-slate-900/10 dark:shadow-[0_0_28px_rgba(0,255,157,0.06)]">
          <CardContent className="p-7 sm:p-8">
            {/* Logo / Shield */}
            <div className="flex flex-col items-center mb-6">
              <div
                ref={logoRef}
                className="w-14 h-14 rounded-2xl flex items-center justify-center mb-3 bg-gradient-to-br from-emerald-500/15 to-sky-500/10 dark:from-[#00ff9d]/20 dark:to-[#00ff9d]/5 border border-emerald-600/35 dark:border-[#00ff9d]/40 shadow-[0_0_20px_rgba(5,150,105,0.18)] dark:shadow-[0_0_20px_rgba(0,255,157,0.25)]"
              >
                <Shield className="w-7 h-7 text-emerald-700 dark:text-[#00ff9d]" />
              </div>
              <h1 className="font-hud text-xl sm:text-2xl tracking-widest text-slate-900 dark:text-white">
                TOGGLE DAWN
              </h1>
              <p className="font-data text-xs mt-1 text-slate-600 dark:text-slate-400 text-center">
                {authMode === 'login'
                  ? 'SECURE ACCESS — OPERATOR AUTHENTICATION'
                  : 'COMMISSIONING — NEW OPERATOR ENROLLMENT'}
              </p>
            </div>

            {/* Mode Switcher Tabs */}
            <div className="flex rounded-xl bg-slate-100 dark:bg-black/60 p-1 mb-6 border border-slate-200 dark:border-white/10 font-hud text-[10px] sm:text-[11px] gap-1">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login')
                  clearError()
                  setValidationError(null)
                }}
                className={`flex-1 py-2 px-2 text-center rounded-lg transition-all cursor-pointer whitespace-nowrap ${authMode === 'login'
                  ? 'bg-emerald-600/15 dark:bg-[#00ff9d]/20 text-emerald-800 dark:text-[#00ff9d] border border-emerald-600/40 dark:border-[#00ff9d]/40 shadow-sm font-bold'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
              >
                ACCESS // LOGIN
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('signup')
                  clearError()
                  setValidationError(null)
                }}
                className={`flex-1 py-2 px-2 text-center rounded-lg transition-all cursor-pointer whitespace-nowrap ${authMode === 'signup'
                  ? 'bg-sky-600/15 dark:bg-[#00f0ff]/20 text-sky-800 dark:text-[#00f0ff] border border-sky-600/40 dark:border-[#00f0ff]/40 shadow-sm font-bold'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
              >
                NEW // SIGN UP
              </button>
            </div>

            {/* Error display */}
            {(error || validationError) && (
              <div className="flex items-center gap-2 p-3 rounded-lg mb-5 text-sm font-data bg-rose-50 dark:bg-rose-500/10 border border-rose-300 dark:border-rose-500/30 text-rose-700 dark:text-rose-400">
                <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                <span>{validationError || error}</span>
              </div>
            )}

            {/* Form */}
            <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
              {/* Name field (Sign Up only) */}
              {authMode === 'signup' && (
                <div className="form-field space-y-1.5">
                  <Label
                    htmlFor="name"
                    className="font-data text-xs tracking-wider uppercase text-slate-700 dark:text-slate-300"
                  >
                    Operator Call-sign / Name
                  </Label>
                  <Input
                    id="name"
                    type="text"
                    placeholder="e.g. Alex Morgan"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    autoComplete="name"
                    className="h-10 font-data text-sm bg-slate-50 dark:bg-[#0a0a0f]/80 text-slate-900 dark:text-[#e6f1ff] border-slate-300 dark:border-[#00ff9d]/20 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-sky-600 dark:focus:border-[#00f0ff] focus:ring-1 focus:ring-sky-600 dark:focus:ring-[#00f0ff] transition-colors"
                  />
                </div>
              )}

              {/* Email field */}
              <div className="form-field space-y-1.5">
                <Label
                  htmlFor="email"
                  className="font-data text-xs tracking-wider uppercase text-slate-700 dark:text-slate-300"
                >
                  Operator ID (Email)
                </Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="agent@toggledawn.ops"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  className="h-10 font-data text-sm bg-slate-50 dark:bg-[#0a0a0f]/80 text-slate-900 dark:text-[#e6f1ff] border-slate-300 dark:border-[#00ff9d]/20 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-emerald-600 dark:focus:border-[#00ff9d] focus:ring-1 focus:ring-emerald-600 dark:focus:ring-[#00ff9d] transition-colors"
                />
              </div>

              {/* Password field */}
              <div className="form-field space-y-1.5">
                <Label
                  htmlFor="password"
                  className="font-data text-xs tracking-wider uppercase text-slate-700 dark:text-slate-300"
                >
                  Access Code (Password)
                </Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                    className="h-10 font-data text-sm pr-10 bg-slate-50 dark:bg-[#0a0a0f]/80 text-slate-900 dark:text-[#e6f1ff] border-slate-300 dark:border-[#00ff9d]/20 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-emerald-600 dark:focus:border-[#00ff9d] focus:ring-1 focus:ring-emerald-600 dark:focus:ring-[#00ff9d] transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition-colors cursor-pointer"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Confirm Password (Sign Up only) */}
              {authMode === 'signup' && (
                <div className="form-field space-y-1.5">
                  <Label
                    htmlFor="confirmPassword"
                    className="font-data text-xs tracking-wider uppercase text-slate-700 dark:text-slate-300"
                  >
                    Confirm Access Code
                  </Label>
                  <Input
                    id="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    autoComplete="new-password"
                    className="h-10 font-data text-sm bg-slate-50 dark:bg-[#0a0a0f]/80 text-slate-900 dark:text-[#e6f1ff] border-slate-300 dark:border-[#00ff9d]/20 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-sky-600 dark:focus:border-[#00f0ff] focus:ring-1 focus:ring-sky-600 dark:focus:ring-[#00f0ff] transition-colors"
                  />
                </div>
              )}

              {/* Role explanation banner in Sign Up mode */}
              {authMode === 'signup' && (
                <div className="p-3 rounded-xl bg-sky-50 dark:bg-blue-500/10 border border-sky-200 dark:border-blue-500/30 text-xs font-data text-slate-700 dark:text-blue-200/90 space-y-1">
                  <div className="flex items-center gap-1.5 text-sky-700 dark:text-blue-400 font-bold uppercase tracking-wider text-[10px]">
                    <Lock className="w-3.5 h-3.5" /> Normal Operator Access
                  </div>
                  <p className="text-[11px] leading-relaxed">
                    Public registration commissions a <strong>Normal User</strong> account with complete access to your personal study dashboard (<code className="px-1 py-0.5 rounded bg-white dark:bg-black/40 text-sky-800 dark:text-white font-semibold">/</code>), notes, flashcards, time logs, and drafts. Access to the <code className="px-1 py-0.5 rounded bg-white dark:bg-black/40 text-sky-800 dark:text-white font-semibold">/super-master</code> CMS panel requires administrator authorization.
                  </p>
                </div>
              )}

              {/* Submit Button */}
              <div className="form-field pt-2">
                <Button
                  type="submit"
                  disabled={isLoading || isGoogleRedirecting || !email || !password || (authMode === 'signup' && !confirmPassword)}
                  className={`w-full h-11 font-hud text-xs sm:text-sm tracking-widest uppercase transition-all duration-300 disabled:bg-slate-200 disabled:text-slate-500 disabled:border-slate-300 dark:disabled:opacity-40 cursor-pointer ${authMode === 'signup'
                    ? 'bg-sky-600 hover:bg-sky-700 text-white border border-sky-700 dark:bg-[#00f0ff]/18 dark:hover:bg-[#00f0ff]/28 dark:text-[#00f0ff] dark:border-[#00f0ff]/50'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white border border-emerald-700 dark:bg-[#00ff9d]/18 dark:hover:bg-[#00ff9d]/28 dark:text-[#00ff9d] dark:border-[#00ff9d]/45'
                    }`}
                >
                  {isLoading ? (
                    <span className="flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {authMode === 'signup' ? 'COMMISSIONING ACCOUNT...' : 'AUTHENTICATING...'}
                    </span>
                  ) : authMode === 'signup' ? (
                    'COMMISSION OPERATOR ACCOUNT'
                  ) : (
                    'INITIATE ACCESS'
                  )}
                </Button>
              </div>
            </form>

            {/* Google OAuth Divider & Button */}
            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200 dark:bg-white/10" />
              <span className="font-data text-[10px] tracking-[2px] text-slate-500 dark:text-slate-400 uppercase">
                OR FEDERATED AUTH
              </span>
              <div className="h-px flex-1 bg-slate-200 dark:bg-white/10" />
            </div>

            <Button
              type="button"
              variant="outline"
              disabled={isLoading || isGoogleRedirecting}
              onClick={() => {
                clearError()
                setValidationError(null)
                setIsGoogleRedirecting(true)
                window.location.assign('/api/auth/google?redirect=/')
              }}
              className="w-full h-11 font-hud text-xs sm:text-sm tracking-wider transition-all duration-300 flex items-center justify-center gap-3 disabled:opacity-40 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 shadow-sm dark:bg-gradient-to-br dark:from-slate-900/90 dark:to-slate-800/75 dark:hover:brightness-125 dark:text-slate-100 dark:border-[#00f0ff]/35 dark:shadow-[0_0_16px_rgba(0,240,255,0.1)] cursor-pointer"
            >
              {isGoogleRedirecting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-sky-600 dark:text-[#00f0ff]" />
                  <span>REDIRECTING TO GOOGLE...</span>
                </>
              ) : (
                <>
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.3 0 6.08-1.09 8.105-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.225 1.18-3.24 0-5.98-2.19-6.96-5.13H1.03v3.14C3.045 21.18 7.21 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.04 14.04A7.22 7.22 0 0 1 4.66 12c0-.71.13-1.4.38-2.04V6.82H1.03A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.03 5.18l4.01-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.075 1.19 15.295 0 12 0 7.21 0 3.045 2.82 1.03 6.82l4.01 3.14c.98-2.94 3.72-5.21 6.96-5.21Z"
                    />
                  </svg>
                  <span>Login With Google</span>
                </>
              )}
            </Button>

            {/* Demo & Admin credentials hint (in login mode) */}
            {authMode === 'login' ? (
              <div className="mt-6 p-3 rounded-lg text-center space-y-1.5 bg-emerald-50/75 dark:bg-[#00ff9d]/[0.04] border border-emerald-200 dark:border-[#00ff9d]/15">
                <p className="font-data text-[10px] uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  DEFAULT CREDENTIALS
                </p>
                <div className="font-data text-xs space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] bg-white dark:bg-black/40 p-1.5 rounded border border-slate-200 dark:border-white/5">
                    <span className="text-amber-700 dark:text-amber-300 font-bold">Admin (/super-master + /):</span>
                    <span className="font-mono text-slate-700 dark:text-slate-300">admin@toggledawn.com / password</span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] bg-white dark:bg-black/40 p-1.5 rounded border border-slate-200 dark:border-white/5">
                    <span className="text-emerald-700 dark:text-[#00ff9d] font-bold">Normal User (/):</span>
                    <span className="font-mono text-slate-700 dark:text-slate-300">demo-author@example.com / password</span>
                  </div>
                </div>
              </div>
            ) : null}

            {/* Toggle switch between modes at footer */}
            <div className="mt-5 text-center font-data text-xs text-slate-600 dark:text-slate-400">
              {authMode === 'login' ? (
                <p>
                  Need a new personal study console?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('signup')
                      clearError()
                      setValidationError(null)
                    }}
                    className="text-sky-700 dark:text-[#00f0ff] hover:underline font-bold cursor-pointer"
                  >
                    Register Normal User
                  </button>
                </p>
              ) : (
                <p>
                  Already have an operator account?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login')
                      clearError()
                      setValidationError(null)
                    }}
                    className="text-emerald-700 dark:text-[#00ff9d] hover:underline font-bold cursor-pointer"
                  >
                    Back to Login
                  </button>
                </p>
              )}
            </div>

            {/* Status bar */}
            <div className="mt-5 pt-3 border-t border-slate-200 dark:border-white/5 flex items-center justify-between font-data text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <span>SYS STATUS: OPERATIONAL</span>
              <span className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full animate-pulse bg-emerald-600 dark:bg-[#00ff9d]" />
                ROLE-BASED GUARD ACTIVE
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
