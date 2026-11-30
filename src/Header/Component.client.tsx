'use client'

import React, { useEffect, useState, useRef } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { Header as HeaderType } from '@/payload-types'
import { useTheme } from '@/providers/Theme'
import { themeLocalStorageKey } from '@/providers/Theme/ThemeSelector/types'
import { useAuthStore } from '@/stores/useAuthStore'
import { useDashboardUIStore } from '@/stores/useDashboardUIStore'
import {
  LayoutDashboard,
  Layers,
  GitBranch,
  BookOpen,
  Search,
  SlidersHorizontal,
  LogOut,
  LogIn,
  ChevronDown,
  Sun,
  Moon,
  Monitor,
  ExternalLink,
  Inbox,
  Download,
  CloudUpload,
} from 'lucide-react'
import { useCapturedAssetsStore } from '@/stores/useCapturedAssetsStore'
import { triggerPWAInstall } from '@/components/PWA/PWAInstaller'
import { useOfflineStore } from '@/stores/useOfflineStore'

interface HeaderClientProps {
  data?: HeaderType
}

interface NavItem {
  label: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  badge?: string
}

const PRIMARY_NAV: NavItem[] = [
  {
    label: 'OPERATIONS',
    href: '/',
    icon: LayoutDashboard,
  },
]

export const HeaderClient: React.FC<HeaderClientProps> = () => {
  const pathname = usePathname()
  const { setTheme: setGlobalTheme } = useTheme()
  const { user, isAuthenticated, logout, checkAuth } = useAuthStore()
  const rawDraftCount = useCapturedAssetsStore((s) => s.getDraftCount())
  const { pendingCount: offlinePendingCount, isOnline } = useOfflineStore()

  const [mounted, setMounted] = useState(false)
  const [currentThemeValue, setCurrentThemeValue] = useState<string>('auto')
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null)

  const dropdownRef = useRef<HTMLDivElement>(null)

  const draftCount = mounted ? rawDraftCount : 0
  const avatarSrc =
    user?.profileImageUrl && user.profileImageUrl !== failedAvatarUrl ? user.profileImageUrl : null

  // Mount tracking to prevent hydration mismatch
  useEffect(() => {
    setMounted(true)
  }, [])

  // Verify auth on mount
  useEffect(() => {
    checkAuth()
  }, [checkAuth])

  // Sync theme preference from localStorage on mount
  useEffect(() => {
    const preference = window.localStorage.getItem(themeLocalStorageKey)
    setCurrentThemeValue(preference ?? 'auto')
  }, [])

  // Close menus on route change
  useEffect(() => {
    setDropdownOpen(false)
  }, [pathname])

  // Handle click outside & escape key
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false)
      }
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDropdownOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('touchstart', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('touchstart', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  const applyTheme = (mode: 'dark' | 'light' | 'auto') => {
    setCurrentThemeValue(mode)
    if (mode === 'auto') {
      setGlobalTheme(null)
    } else {
      setGlobalTheme(mode)
    }
  }

  const cycleTheme = () => {
    const order = ['dark', 'light', 'auto'] as const
    const currentIdx = order.indexOf(currentThemeValue as any)
    const next = order[(currentIdx + 1) % order.length]
    applyTheme(next)
  }

  const handleLogout = async () => {
    try {
      await fetch('/api/users/logout', {
        method: 'POST',
        credentials: 'include',
      })
    } catch {
      // Ignore network errors
    }
    await logout()
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem('toggle-dawn-auth')
      window.localStorage.removeItem('toggledawn_ops_timer_session')
      window.localStorage.removeItem('toggledawn_ops_timer_paused')
      window.location.href = '/login'
    }
  }

  const getInitials = () => {
    if (!user) return 'OP'
    if (user.name) {
      const parts = user.name.trim().split(/\s+/)
      if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
      return user.name.slice(0, 2).toUpperCase()
    }
    if (user.email) {
      return user.email.slice(0, 2).toUpperCase()
    }
    return 'OP'
  }

  const isAuth = mounted && isAuthenticated

  const isAdmin =
    mounted &&
    (user?.role === 'admin' ||
      user?.email === 'admin@toggledawn.com')

  const ThemeIcon =
    currentThemeValue === 'dark' ? Moon : currentThemeValue === 'light' ? Sun : Monitor

  // Completely hide Header Navbar & Spatial Dock on Login and Signup pages
  const isAuthPage =
    pathname === '/login' ||
    pathname === '/signup' ||
    pathname?.startsWith('/login') ||
    pathname?.startsWith('/signup')

  if (isAuthPage) {
    return null
  }

  return (
    <header className="sticky top-2 z-40 w-full px-2 sm:px-4 md:px-6 mb-3">
      <div className="max-w-7xl mx-auto relative">
        {/* ===== MAIN SPATIAL DOCK ===== */}
        <div className="relative flex items-center justify-between gap-2 md:gap-3 h-14 md:h-16 px-2.5 sm:px-4 md:px-6 rounded-2xl bg-white/90 dark:bg-[#060e1a]/85 backdrop-blur-2xl border border-sky-600/20 dark:border-[rgba(0,240,255,0.22)] shadow-[0_8px_28px_rgba(15,23,42,0.08),inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_8px_32px_rgba(0,0,0,0.6),0_0_20px_rgba(0,240,255,0.08),inset_0_1px_1px_rgba(255,255,255,0.15)] transition-all duration-300">

          {/* Spatial Corner Accent Bracket (Top-Left) */}
          <div className="absolute top-1 left-1 w-2 h-2 border-t border-l border-sky-600/45 dark:border-[#00f0ff]/50 rounded-tl pointer-events-none" />
          {/* Spatial Corner Accent Bracket (Bottom-Right) */}
          <div className="absolute bottom-1 right-1 w-2 h-2 border-b border-r border-sky-600/45 dark:border-[#00f0ff]/50 rounded-br pointer-events-none" />

          {/* ===== OPERATIONS LINK (REPLACES BRAND IDENTITY / LOGO) ===== */}
          <div className="flex items-center shrink-0">
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon
              const isActive =
                item.href === '/'
                  ? pathname === '/'
                  : pathname?.startsWith(item.href)

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={true}
                  onClick={() => {
                    if (item.href === '/') {
                      useDashboardUIStore.getState().setActiveModal(null)
                      useDashboardUIStore.getState().setActiveTab('home')
                    }
                  }}
                  className={`relative flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1.5 rounded-xl font-data text-[11px] sm:text-xs tracking-wider transition-all duration-200 group ${isActive
                    ? 'bg-sky-500/12 dark:bg-[rgba(0,240,255,0.15)] text-sky-700 dark:text-[#00f0ff] border border-sky-600/35 dark:border-[rgba(0,240,255,0.4)] shadow-sm dark:shadow-[0_0_14px_rgba(0,240,255,0.2)] font-bold'
                    : 'text-slate-600 hover:text-slate-950 hover:bg-slate-900/[0.05] dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/[0.06] border border-transparent'
                    }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 transition-colors ${isActive ? 'text-sky-700 dark:text-[#00f0ff]' : 'text-slate-500 group-hover:text-slate-950 dark:text-slate-400 dark:group-hover:text-white'
                      }`}
                  />
                  <span className="whitespace-nowrap">{item.label}</span>

                  {isActive && (
                    <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-3 h-0.5 rounded-full bg-sky-600 dark:bg-[#00f0ff] dark:shadow-[0_0_6px_#00f0ff]" />
                  )}
                </Link>
              )
            })}
          </div>

          {/* ===== CENTER: FULL-WIDTH CODEX SEARCH TRIGGER ===== */}
          {isAuth ? (
            <Link
              href="/search"
              aria-label="Search Codex"
              className="flex flex-1 min-w-0 items-center justify-between gap-2 bg-slate-100/90 hover:bg-slate-200/75 dark:bg-[#0b1322]/80 dark:hover:bg-[#101b30] border border-slate-300/80 hover:border-sky-600/45 dark:border-[rgba(0,240,255,0.15)] dark:hover:border-[rgba(0,240,255,0.4)] rounded-xl px-2.5 sm:px-3 py-1.5 transition-all duration-200 group"
            >
              <span className="flex items-center gap-2 min-w-0">
                <Search className="w-3.5 h-3.5 shrink-0 text-slate-500 group-hover:text-sky-700 dark:text-slate-400 dark:group-hover:text-[#00f0ff] transition-colors" />
                <span className="font-data text-[11px] sm:text-xs text-slate-600 group-hover:text-slate-900 dark:text-slate-400 dark:group-hover:text-slate-200 truncate">
                  Search Codex
                </span>
              </span>
              <kbd className="hidden sm:inline-flex shrink-0 font-mono text-[10px] text-slate-500 bg-white border border-slate-300 dark:bg-black/50 dark:border-white/10 rounded px-1.5 py-0.5">
                ⌘K
              </kbd>
            </Link>
          ) : (
            <div className="flex-1" />
          )}

          {/* ===== RIGHT CONTROLS: THEME & USER AVATAR ===== */}
          <div className="flex items-center gap-1.5 sm:gap-2 md:gap-3 shrink-0">

            {/* Spatial Theme Cycler */}
            <button
              type="button"
              onClick={cycleTheme}
              aria-label={`Theme: ${currentThemeValue}`}
              title={`Switch Theme (Current: ${currentThemeValue})`}
              className="flex items-center justify-center w-9 h-9 rounded-xl bg-slate-100 hover:bg-sky-50 border border-slate-200 hover:border-sky-500/40 text-slate-600 hover:text-sky-700 dark:bg-black/30 dark:hover:bg-white/[0.08] dark:border-white/5 dark:hover:border-[rgba(0,240,255,0.3)] dark:text-slate-400 dark:hover:text-[#00f0ff] transition-all duration-200 shadow-xs dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] cursor-pointer"
            >
              <ThemeIcon className="w-4 h-4 transition-transform hover:rotate-12" />
            </button>

            {/* Separator */}
            <div className="w-px h-6 bg-slate-200 dark:bg-[rgba(0,240,255,0.15)] mx-0.5" />

            {/* ===== USER AVATAR WITH SPATIAL DROPDOWN ===== */}
            {isAuth ? (
              <div ref={dropdownRef} className="relative">
                {/* Avatar Trigger Button */}
                <button
                  type="button"
                  onClick={() => setDropdownOpen((prev) => !prev)}
                  className={`flex items-center gap-2.5 p-1 rounded-xl transition-all duration-200 border cursor-pointer ${dropdownOpen
                    ? 'bg-sky-500/12 border-sky-600/45 shadow-sm dark:bg-[rgba(0,240,255,0.12)] dark:border-[#00f0ff]/50 dark:shadow-[0_0_15px_rgba(0,240,255,0.25)]'
                    : 'hover:bg-slate-100 border-transparent hover:border-slate-200 dark:hover:bg-white/[0.05] dark:hover:border-white/10'
                    }`}
                  aria-expanded={dropdownOpen}
                  aria-haspopup="true"
                >
                  {/* Glowing Spatial Avatar Ring */}
                  <div className="relative">
                    <div className="w-8 h-8 md:w-9 md:h-9 rounded-xl overflow-hidden bg-gradient-to-br from-sky-500/20 via-emerald-500/15 to-white dark:from-[#00f0ff]/25 dark:via-[#00ff9d]/15 dark:to-[#050b14] border border-sky-600/40 dark:border-[#00f0ff]/50 flex items-center justify-center font-hud text-xs font-bold text-sky-700 dark:text-[#00f0ff] shadow-xs dark:shadow-[0_0_10px_rgba(0,240,255,0.25)]">
                      {avatarSrc ? (
                        <img
                          src={avatarSrc}
                          alt={user?.name || 'Operator Avatar'}
                          referrerPolicy="no-referrer"
                          onError={() => setFailedAvatarUrl(avatarSrc)}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        getInitials()
                      )}
                    </div>
                    {/* Live Status Beacon */}
                    <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 dark:bg-[#00ff9d] border-2 border-white dark:border-[#060e1a] shadow-[0_0_6px_rgba(16,185,129,0.6)] dark:shadow-[0_0_6px_#00ff9d] animate-pulse" />
                  </div>

                  {/* Operator Info (Desktop) */}
                  <div className="hidden xl:flex flex-col text-left pr-1">
                    <span className="font-data text-xs font-semibold text-slate-800 dark:text-slate-200 tracking-wider truncate max-w-[110px]">
                      {user?.name || user?.email?.split('@')[0] || 'OPERATOR'}
                    </span>
                    <span className="font-hud text-[9px] text-sky-700 dark:text-[#00f0ff]/80 tracking-widest">
                      {isAdmin ? 'CLEARANCE L5' : 'OPERATOR L1'}
                    </span>
                  </div>

                  <ChevronDown
                    className={`w-3.5 h-3.5 text-slate-500 dark:text-slate-400 transition-transform duration-200 ${dropdownOpen ? 'rotate-180 text-sky-700 dark:text-[#00f0ff]' : ''
                      }`}
                  />
                </button>

                {/* ===== SPATIAL DROPDOWN MENU ===== */}
                {dropdownOpen && (
                  <div className="absolute right-0 top-full mt-3 w-80 max-w-[calc(100vw-1rem)] max-h-[calc(100dvh-5.5rem)] overflow-y-auto z-50 rounded-2xl bg-white/98 dark:bg-[#060e1d]/95 backdrop-blur-2xl border border-sky-600/20 dark:border-[rgba(0,240,255,0.25)] shadow-[0_20px_50px_rgba(15,23,42,0.18)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.9),0_0_30px_rgba(0,240,255,0.12),inset_0_1px_1px_rgba(255,255,255,0.12)] p-2.5 animate-in fade-in zoom-in-95 duration-150">

                    {/* Header: Operator Credentials Card */}
                    <div className="p-3 rounded-xl bg-gradient-to-br from-sky-50 to-slate-50 dark:from-[rgba(0,240,255,0.08)] dark:to-transparent border border-sky-200 dark:border-[rgba(0,240,255,0.15)] mb-2">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl overflow-hidden shrink-0 bg-gradient-to-br from-sky-500/15 to-emerald-500/15 dark:from-[#00f0ff]/20 dark:to-[#00ff9d]/20 border border-sky-500/35 dark:border-[#00f0ff]/40 flex items-center justify-center font-hud text-sm font-bold text-sky-700 dark:text-[#00f0ff]">
                          {avatarSrc ? (
                            <img
                              src={avatarSrc}
                              alt={user?.name || 'Operator Avatar'}
                              referrerPolicy="no-referrer"
                              onError={() => setFailedAvatarUrl(avatarSrc)}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            getInitials()
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-hud text-xs font-bold text-slate-900 dark:text-white tracking-wider truncate">
                            {user?.name || 'OPERATOR'}
                          </p>
                          <p className="font-data text-[11px] text-slate-600 dark:text-slate-400 truncate">
                            {user?.email}
                          </p>
                        </div>
                      </div>

                      <div className="mt-2.5 pt-2 border-t border-slate-200 dark:border-white/5 flex items-center justify-between gap-2 font-data text-[10px]">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded font-semibold tracking-wider ${isAdmin
                              ? 'bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30'
                              : 'bg-sky-100 text-sky-800 border border-sky-300 dark:bg-[#00f0ff]/15 dark:text-[#00f0ff] dark:border-[#00f0ff]/30'
                              }`}
                          >
                            {isAdmin ? 'ADMINISTRATOR' : 'FIELD OPERATOR'}
                          </span>
                          {user?.authProvider === 'google' && (
                            <span className="px-1.5 py-0.5 rounded bg-slate-200/80 text-slate-700 border border-slate-300 dark:bg-white/5 dark:text-slate-300 dark:border-white/10 font-mono text-[9px]">
                              GOOGLE
                            </span>
                          )}
                        </div>
                        <span className="text-emerald-700 dark:text-[#00ff9d] flex items-center gap-1 font-medium">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 dark:bg-[#00ff9d] shadow-[0_0_6px_rgba(5,150,105,0.5)] dark:shadow-[0_0_6px_#00ff9d] animate-pulse" />
                          ENCRYPTED SESSION
                        </span>
                      </div>
                    </div>

                    {/* Section: Mission Directives & Important Links */}
                    <div className="space-y-0.5">
                      <p className="px-2.5 py-1 font-data text-[9px] font-bold text-sky-700 dark:text-[#00f0ff]/70 tracking-widest uppercase">
                        COMMAND DIRECTIVES
                      </p>

                      {/* Payload CMS Admin Panel (Exclusive to Administrators) */}
                      {isAdmin && (
                        <a
                          href="/super-master"
                          className="flex items-center justify-between px-2.5 py-2 rounded-xl text-slate-700 hover:text-slate-950 hover:bg-sky-50 dark:text-slate-300 dark:hover:text-white dark:hover:bg-[rgba(0,240,255,0.1)] border border-transparent hover:border-sky-200 dark:hover:border-[rgba(0,240,255,0.25)] transition-all group"
                        >
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-lg bg-amber-100 border border-amber-300 text-amber-700 dark:bg-amber-500/10 dark:border-amber-500/30 dark:text-amber-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                              <SlidersHorizontal className="w-3.5 h-3.5" />
                            </div>
                            <div>
                              <p className="font-hud text-xs font-bold text-slate-800 group-hover:text-amber-700 dark:text-slate-200 dark:group-hover:text-amber-300 transition-colors">
                                PAYLOAD CMS CORE
                              </p>
                              <p className="font-data text-[10px] text-slate-500 dark:text-slate-400">
                                Database & CMS Admin Panel
                              </p>
                            </div>
                          </div>
                          <span className="flex items-center gap-1 font-mono text-[9px] bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40 rounded px-1.5 py-0.5">
                            PANEL <ExternalLink className="w-2.5 h-2.5" />
                          </span>
                        </a>
                      )}

                      {/* Operations Dashboard */}
                      <Link
                        href="/"
                        prefetch={true}
                        className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-slate-700 hover:text-slate-950 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/[0.05] border border-transparent hover:border-slate-200 dark:hover:border-white/10 transition-all group"
                      >
                        <div className="w-7 h-7 rounded-lg bg-sky-100 border border-sky-300 text-sky-700 dark:bg-[#00f0ff]/10 dark:border-[#00f0ff]/30 dark:text-[#00f0ff] flex items-center justify-center group-hover:scale-105 transition-transform">
                          <LayoutDashboard className="w-3.5 h-3.5" />
                        </div>
                        <div>
                          <p className="font-hud text-xs font-semibold text-slate-800 group-hover:text-sky-700 dark:text-slate-200 dark:group-hover:text-[#00f0ff] transition-colors">
                            OPERATIONS CENTER
                          </p>
                          <p className="font-data text-[10px] text-slate-500 dark:text-slate-400">
                            Home study dashboard & telemetry
                          </p>
                        </div>
                      </Link>

                      {/* Flash Cards */}
                      <Link
                        href="/flash-cards"
                        prefetch={true}
                        className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-slate-700 hover:text-slate-950 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/[0.05] border border-transparent hover:border-slate-200 dark:hover:border-white/10 transition-all group"
                      >
                        <div className="w-7 h-7 rounded-lg bg-emerald-100 border border-emerald-300 text-emerald-700 dark:bg-[#00ff9d]/10 dark:border-[#00ff9d]/30 dark:text-[#00ff9d] flex items-center justify-center group-hover:scale-105 transition-transform">
                          <Layers className="w-3.5 h-3.5" />
                        </div>
                        <div>
                          <p className="font-hud text-xs font-semibold text-slate-800 group-hover:text-emerald-700 dark:text-slate-200 dark:group-hover:text-[#00ff9d] transition-colors">
                            TACTICAL FLASH CARDS
                          </p>
                          <p className="font-data text-[10px] text-slate-500 dark:text-slate-400">
                            Spaced repetition drills
                          </p>
                        </div>
                      </Link>

                      {/* Tactical Planners */}
                      <Link
                        href="/planners"
                        prefetch={true}
                        className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-slate-700 hover:text-slate-950 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/[0.05] border border-transparent hover:border-slate-200 dark:hover:border-white/10 transition-all group"
                      >
                        <div className="w-7 h-7 rounded-lg bg-purple-100 border border-purple-300 text-purple-700 dark:bg-purple-500/10 dark:border-purple-500/30 dark:text-purple-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                          <GitBranch className="w-3.5 h-3.5" />
                        </div>
                        <div>
                          <p className="font-hud text-xs font-semibold text-slate-800 group-hover:text-purple-700 dark:text-slate-200 dark:group-hover:text-purple-300 transition-colors">
                            TACTICAL PLANNERS
                          </p>
                          <p className="font-data text-[10px] text-slate-500 dark:text-slate-400">
                            Flow charts, maps & strategy boards
                          </p>
                        </div>
                      </Link>

                      {/* Manuals & Books */}
                      <Link
                        href="/books"
                        prefetch={true}
                        className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-slate-700 hover:text-slate-950 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/[0.05] border border-transparent hover:border-slate-200 dark:hover:border-white/10 transition-all group"
                      >
                        <div className="w-7 h-7 rounded-lg bg-indigo-100 border border-indigo-300 text-indigo-700 dark:bg-indigo-500/10 dark:border-indigo-500/30 dark:text-indigo-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                          <BookOpen className="w-3.5 h-3.5" />
                        </div>
                        <div>
                          <p className="font-hud text-xs font-semibold text-slate-800 group-hover:text-indigo-700 dark:text-slate-200 dark:group-hover:text-indigo-300 transition-colors">
                            FIELD MANUALS & BOOKS
                          </p>
                          <p className="font-data text-[10px] text-slate-500 dark:text-slate-400">
                            Coursebooks & chapters
                          </p>
                        </div>
                      </Link>

                      {/* Codex Search */}
                      <Link
                        href="/search"
                        prefetch={true}
                        className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-slate-700 hover:text-slate-950 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/[0.05] border border-transparent hover:border-slate-200 dark:hover:border-white/10 transition-all group"
                      >
                        <div className="w-7 h-7 rounded-lg bg-cyan-100 border border-cyan-300 text-cyan-700 dark:bg-cyan-500/10 dark:border-cyan-500/30 dark:text-cyan-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                          <Search className="w-3.5 h-3.5" />
                        </div>
                        <div>
                          <p className="font-hud text-xs font-semibold text-slate-800 group-hover:text-cyan-700 dark:text-slate-200 dark:group-hover:text-cyan-300 transition-colors">
                            GLOBAL CODEX SEARCH
                          </p>
                          <p className="font-data text-[10px] text-slate-500 dark:text-slate-400">
                            Query formulas, notes & scores
                          </p>
                        </div>
                      </Link>

                      {/* Drafts & Captured Vault */}
                      <Link
                        href="/drafts"
                        prefetch={true}
                        className="flex items-center justify-between px-2.5 py-2 rounded-xl text-slate-700 hover:text-slate-950 hover:bg-amber-50 dark:text-slate-300 dark:hover:text-white dark:hover:bg-[rgba(245,158,11,0.08)] border border-transparent hover:border-amber-300 dark:hover:border-amber-500/30 transition-all group"
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-lg bg-amber-100 border border-amber-300 text-amber-700 dark:bg-amber-500/10 dark:border-amber-500/30 dark:text-amber-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                            <Inbox className="w-3.5 h-3.5" />
                          </div>
                          <div>
                            <p className="font-hud text-xs font-semibold text-slate-800 group-hover:text-amber-700 dark:text-slate-200 dark:group-hover:text-amber-300 transition-colors">
                              DRAFTS & ASSET VAULT
                            </p>
                            <p className="font-data text-[10px] text-slate-500 dark:text-slate-400">
                              Manage quick-saved & raw captures
                            </p>
                          </div>
                        </div>
                        {draftCount > 0 && (
                          <span className="font-mono text-[9px] bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40 rounded px-1.5 py-0.5 animate-pulse">
                            {draftCount} DRAFT
                          </span>
                        )}
                      </Link>

                      {/* Media & Files Vault (Backblaze B2) */}
                      <Link
                        href="/media"
                        prefetch={true}
                        className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-slate-700 hover:text-slate-950 hover:bg-sky-50 dark:text-slate-300 dark:hover:text-white dark:hover:bg-[rgba(0,240,255,0.08)] border border-transparent hover:border-sky-300 dark:hover:border-[rgba(0,240,255,0.3)] transition-all group"
                      >
                        <div className="w-7 h-7 rounded-lg bg-sky-100 border border-sky-300 text-sky-700 dark:bg-[#00f0ff]/10 dark:border-[#00f0ff]/30 dark:text-[#00f0ff] flex items-center justify-center group-hover:scale-105 transition-transform">
                          <CloudUpload className="w-3.5 h-3.5" />
                        </div>
                        <div>
                          <p className="font-hud text-xs font-semibold text-slate-800 group-hover:text-sky-700 dark:text-slate-200 dark:group-hover:text-[#00f0ff] transition-colors">
                            MEDIA & FILES VAULT
                          </p>
                          <p className="font-data text-[10px] text-slate-500 dark:text-slate-400">
                            Backblaze B2 signed-URL uploads
                          </p>
                        </div>
                      </Link>

                      {/* Install Application Directive (PWA) */}
                      <button
                        type="button"
                        onClick={() => {
                          setDropdownOpen(false)
                          triggerPWAInstall()
                        }}
                        className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-slate-700 hover:text-slate-950 hover:bg-sky-50 dark:text-slate-300 dark:hover:text-white dark:hover:bg-[rgba(0,240,255,0.08)] border border-transparent hover:border-sky-200 dark:hover:border-[rgba(0,240,255,0.25)] transition-all group text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-lg bg-sky-100 border border-sky-300 text-sky-700 dark:bg-[#00f0ff]/10 dark:border-[#00f0ff]/30 dark:text-[#00f0ff] flex items-center justify-center group-hover:scale-105 transition-transform">
                            <Download className="w-3.5 h-3.5" />
                          </div>
                          <div>
                            <p className="font-hud text-xs font-semibold text-slate-800 group-hover:text-sky-700 dark:text-slate-200 dark:group-hover:text-[#00f0ff] transition-colors">
                              INSTALL APPLICATION
                            </p>
                            <p className="font-data text-[10px] text-slate-500 dark:text-slate-400">
                              Standalone PWA & offline mode
                            </p>
                          </div>
                        </div>
                        <span className="font-mono text-[9px] bg-sky-100 text-sky-800 border border-sky-300 dark:bg-[#00f0ff]/15 dark:text-[#00f0ff] dark:border-[#00f0ff]/30 rounded px-1.5 py-0.5">
                          PWA
                        </span>
                      </button>

                      {/* Data Sync — Offline Queue Management */}
                      <Link
                        href="/sync"
                        prefetch={true}
                        className="flex items-center justify-between px-2.5 py-2 rounded-xl text-slate-700 hover:text-slate-950 hover:bg-amber-50 dark:text-slate-300 dark:hover:text-white dark:hover:bg-[rgba(245,158,11,0.08)] border border-transparent hover:border-amber-300 dark:hover:border-amber-500/30 transition-all group"
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-lg bg-amber-100 border border-amber-300 text-amber-700 dark:bg-amber-500/10 dark:border-amber-500/30 dark:text-amber-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                            <CloudUpload className="w-3.5 h-3.5" />
                          </div>
                          <div>
                            <p className="font-hud text-xs font-semibold text-slate-800 group-hover:text-amber-700 dark:text-slate-200 dark:group-hover:text-amber-300 transition-colors">
                              DATA SYNC
                            </p>
                            <p className="font-data text-[10px] text-slate-500 dark:text-slate-400">
                              {!isOnline ? 'Offline — data queued locally' : offlinePendingCount > 0 ? `${offlinePendingCount} records pending` : 'All data synced with Neon'}
                            </p>
                          </div>
                        </div>
                        {offlinePendingCount > 0 ? (
                          <span className="font-mono text-[9px] bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40 rounded px-1.5 py-0.5 animate-pulse">
                            {offlinePendingCount}
                          </span>
                        ) : !isOnline ? (
                          <span className="font-mono text-[9px] bg-rose-100 text-rose-700 border border-rose-300 dark:bg-red-500/20 dark:text-red-400 dark:border-red-500/30 rounded px-1.5 py-0.5">
                            OFFLINE
                          </span>
                        ) : (
                          <span className="font-mono text-[9px] bg-emerald-100 text-emerald-800 border border-emerald-300 dark:bg-[#00ff9d]/15 dark:text-[#00ff9d] dark:border-[#00ff9d]/30 rounded px-1.5 py-0.5">
                            SYNCED
                          </span>
                        )}
                      </Link>
                    </div>

                    {/* Section: Spatial Theme Selector */}
                    <div className="mt-2 pt-2 border-t border-slate-200 dark:border-white/5 px-2">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-data text-[9px] font-bold text-slate-500 dark:text-slate-400 tracking-wider uppercase">
                          THEME DISPLAY
                        </span>
                        <span className="font-mono text-[9px] text-sky-700 dark:text-[#00f0ff] uppercase font-semibold">
                          {currentThemeValue}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1 bg-slate-100 dark:bg-black/40 p-1 rounded-xl border border-slate-200 dark:border-white/5">
                        <button
                          type="button"
                          onClick={() => applyTheme('dark')}
                          className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg font-data text-[11px] transition-all cursor-pointer ${currentThemeValue === 'dark'
                            ? 'bg-white text-sky-700 border border-sky-500/40 shadow-xs dark:bg-[rgba(0,240,255,0.2)] dark:text-[#00f0ff] dark:border-[rgba(0,240,255,0.4)] font-bold'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                            }`}
                        >
                          <Moon className="w-3 h-3" />
                          <span>Dark</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => applyTheme('light')}
                          className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg font-data text-[11px] transition-all cursor-pointer ${currentThemeValue === 'light'
                            ? 'bg-white text-sky-700 border border-sky-500/40 shadow-xs dark:bg-[rgba(0,240,255,0.2)] dark:text-[#00f0ff] dark:border-[rgba(0,240,255,0.4)] font-bold'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                            }`}
                        >
                          <Sun className="w-3 h-3" />
                          <span>Light</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => applyTheme('auto')}
                          className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg font-data text-[11px] transition-all cursor-pointer ${currentThemeValue === 'auto'
                            ? 'bg-white text-sky-700 border border-sky-500/40 shadow-xs dark:bg-[rgba(0,240,255,0.2)] dark:text-[#00f0ff] dark:border-[rgba(0,240,255,0.4)] font-bold'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                            }`}
                        >
                          <Monitor className="w-3 h-3" />
                          <span>Auto</span>
                        </button>
                      </div>
                    </div>

                    {/* Section: Logout Action */}
                    <div className="mt-2 pt-2 border-t border-slate-200 dark:border-white/5">
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center justify-center gap-2 py-2 rounded-xl font-hud text-xs tracking-wider uppercase text-rose-700 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200 hover:border-rose-300 dark:text-red-400 dark:hover:text-red-300 dark:bg-red-500/10 dark:hover:bg-red-500/20 dark:border-red-500/20 dark:hover:border-red-500/40 transition-all duration-200 group cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
                        <span>TERMINATE SESSION</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* When Not Authenticated — Show Spatial Login Button */
              <Link
                href="/login"
                className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl font-hud text-xs font-bold tracking-wider text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-300 hover:border-sky-500 dark:text-[#00f0ff] dark:bg-[rgba(0,240,255,0.1)] dark:hover:bg-[rgba(0,240,255,0.2)] dark:border-[rgba(0,240,255,0.4)] dark:hover:border-[#00f0ff] shadow-xs dark:shadow-[0_0_12px_rgba(0,240,255,0.2)] transition-all duration-200"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">OPERATOR</span>
                <span>LOGIN</span>
              </Link>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}
