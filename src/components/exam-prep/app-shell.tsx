'use client'

import * as React from 'react'
import Link from 'next/link'
import { useTheme } from 'next-themes'
import { useAppStore } from '@/lib/store'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  LayoutDashboard,
  FolderTree,
  Search,
  Timer,
  Layers,
  BookOpen,
  RotateCcw,
  BarChart3,
  Settings as SettingsIcon,
  Sun,
  Moon,
  Monitor,
  MoreHorizontal,
  Sparkles,
  Upload,
  Menu,
} from 'lucide-react'
import type { ViewName } from '@/lib/types'
import { cn } from '@/lib/utils'

const NAV_ITEMS: { view: ViewName; label: string; icon: React.ElementType; mobileShow?: boolean }[] = [
  { view: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { view: 'browse', label: 'Browse', icon: FolderTree },
  { view: 'practice', label: 'Practice', icon: Layers, mobileShow: false },
  { view: 'exam', label: 'Exam', icon: Timer },
  { view: 'flashcards', label: 'Flashcards', icon: BookOpen, mobileShow: false },
]

const MORE_ITEMS: { view: ViewName; label: string; icon: React.ElementType }[] = [
  { view: 'search', label: 'Search', icon: Search },
  { view: 'flashcards', label: 'Flashcards', icon: BookOpen },
  { view: 'glossary', label: 'Glossary', icon: BookOpen },
  { view: 'revision', label: 'Revision', icon: RotateCcw },
  { view: 'analytics', label: 'Analytics', icon: BarChart3 },
  { view: 'session-builder', label: 'Custom Session', icon: Layers },
  { view: 'settings', label: 'Settings', icon: SettingsIcon },
]

export function AppShell({ children }: { children: React.ReactNode }) {
  const view = useAppStore((s) => s.view)
  const setView = useAppStore((s) => s.setView)
  const setBrowse = useAppStore((s) => s.setBrowse)
  const questions = useAppStore((s) => s.questions)
  const bookmarks = useAppStore((s) => s.bookmarks)
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false)

  const handleNav = (v: ViewName) => {
    if (v === 'browse') setBrowse(null, null, null)
    setView(v)
    setMobileMenuOpen(false)
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* ===== Header ===== */}
      <header className="sticky top-0 z-40 border-b bg-card/80 backdrop-blur-md safe-top">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center gap-3">
          {/* Logo */}
          <button
            onClick={() => handleNav('dashboard')}
            className="flex items-center gap-2 group flex-shrink-0"
            aria-label="Go to dashboard"
          >
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
              <Sparkles className="w-5 h-5 text-primary-foreground" />
            </div>
            <span className="font-bold text-base sm:text-lg tracking-tight hidden sm:inline">
              ExamPrep
            </span>
          </button>

          {/* Desktop nav */}
          <nav className="hidden md:flex items-center gap-1 ml-4" aria-label="Main navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              const active = view === item.view
              return (
                <Button
                  key={item.view}
                  variant={active ? 'default' : 'ghost'}
                  size="sm"
                  onClick={() => handleNav(item.view)}
                  className={cn(
                    'gap-1.5',
                    active && 'shadow-sm'
                  )}
                  aria-current={active ? 'page' : undefined}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </Button>
              )
            })}
          </nav>

          {/* Search box (desktop) */}
          <div className="hidden lg:flex flex-1 max-w-xs ml-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleNav('search')}
              className="w-full justify-start text-muted-foreground gap-2"
            >
              <Search className="w-4 h-4" />
              <span className="text-sm">Search questions...</span>
            </Button>
          </div>

          {/* Right side: bookmarks count + theme toggle + more menu */}
          <div className="flex items-center gap-1 ml-auto">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleNav('search')}
              className="md:hidden"
              aria-label="Search"
            >
              <Search className="w-5 h-5" />
            </Button>

            <ThemeToggle />

            {/* More menu (desktop) */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="hidden md:flex gap-1.5">
                  <MoreHorizontal className="w-4 h-4" />
                  <span className="text-sm">More</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                {MORE_ITEMS.map((item) => {
                  const Icon = item.icon
                  return (
                    <DropdownMenuItem key={item.view} onClick={() => handleNav(item.view)}>
                      <Icon className="w-4 h-4 mr-2" />
                      {item.label}
                    </DropdownMenuItem>
                  )
                })}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => handleNav('settings')}>
                  <SettingsIcon className="w-4 h-4 mr-2" />
                  Settings
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Mobile menu trigger */}
            <Button
              variant="ghost"
              size="sm"
              className="md:hidden"
              onClick={() => setMobileMenuOpen((o) => !o)}
              aria-label="Open menu"
              aria-expanded={mobileMenuOpen}
            >
              <Menu className="w-5 h-5" />
            </Button>
          </div>
        </div>

        {/* Mobile menu dropdown */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t bg-card animate-fade-in">
            <nav className="grid grid-cols-3 gap-2 p-3" aria-label="Mobile navigation">
              {[...NAV_ITEMS, ...MORE_ITEMS].map((item) => {
                const Icon = item.icon
                const active = view === item.view
                return (
                  <button
                    key={item.view}
                    onClick={() => handleNav(item.view)}
                    className={cn(
                      'flex flex-col items-center gap-1 p-3 rounded-lg text-xs font-medium transition-colors min-h-[68px] justify-center',
                      active
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted/50 hover:bg-muted'
                    )}
                  >
                    <Icon className="w-5 h-5" />
                    {item.label}
                  </button>
                )
              })}
            </nav>
          </div>
        )}
      </header>

      {/* ===== Main content ===== */}
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-4 sm:py-6 lg:py-8 pb-24 md:pb-8">
        {children}
      </main>

      {/* ===== Sticky footer (desktop) ===== */}
      <footer className="hidden md:block border-t bg-card/50 mt-auto">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between text-xs text-muted-foreground">
          <div className="flex items-center gap-4">
            <span>ExamPrep Studio</span>
            <span className="text-muted-foreground/50">·</span>
            <span>{questions.length.toLocaleString()} questions loaded</span>
            {bookmarks.size > 0 && (
              <>
                <span className="text-muted-foreground/50">·</span>
                <span>{bookmarks.size} bookmarks</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-4">
            <span>Built for university entrance exam preparation</span>
          </div>
        </div>
      </footer>

      {/* ===== Mobile bottom navigation ===== */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t bg-card/95 backdrop-blur-md safe-bottom"
        aria-label="Bottom navigation"
      >
        <div className="grid grid-cols-5 h-16">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const active = view === item.view
            return (
              <button
                key={item.view}
                onClick={() => handleNav(item.view)}
                className={cn(
                  'flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors relative',
                  active ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
                )}
                aria-current={active ? 'page' : undefined}
                aria-label={item.label}
              >
                {active && <div className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-primary rounded-full" />}
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}

function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = React.useState(false)
  React.useEffect(() => setMounted(true), [])

  if (!mounted) {
    return (
      <Button variant="ghost" size="sm" className="w-9 h-9 p-0" aria-label="Toggle theme">
        <Sun className="w-5 h-5" />
      </Button>
    )
  }

  const isDark = theme === 'dark'
  const isSystem = theme === 'system'

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="w-9 h-9 p-0" aria-label="Toggle theme">
          {isDark ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => setTheme('light')}>
          <Sun className="w-4 h-4 mr-2" />
          Light
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme('dark')}>
          <Moon className="w-4 h-4 mr-2" />
          Dark
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme('system')}>
          <Monitor className="w-4 h-4 mr-2" />
          System
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
