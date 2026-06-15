'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { useAuth } from '@/components/auth-provider'
import { ThemeToggle } from '@/components/theme-toggle'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { History, Settings, Users, LogOut, Clock, Activity, Menu } from 'lucide-react'

export function AppHeader() {
  const { user, logout } = useAuth()
  const router = useRouter()
  const [siteTitle, setSiteTitle] = useState('Professional Services Dashboard')

  useEffect(() => {
    fetch('/api/settings')
      .then(res => res.json())
      .then(data => { if (data.siteTitle) setSiteTitle(data.siteTitle) })
      .catch(() => {})
  }, [])

  return (
    <header className="bg-white dark:bg-slate-900 border-b dark:border-slate-800 px-3 sm:px-4 py-3 flex items-center justify-between flex-shrink-0 gap-3">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <div className="flex items-center gap-2 flex-shrink-0">
          <div className="p-1.5 rounded-lg bg-sky-500/10 text-sky-500">
            <Clock className="w-5 h-5" />
          </div>
          <h1 className="text-base sm:text-xl font-bold truncate max-w-[120px] sm:max-w-[240px] md:max-w-md">{siteTitle}</h1>
        </div>
        <span className="text-sm text-slate-500 dark:text-slate-400 hidden md:inline truncate">
          Welcome, {user?.username}
        </span>
      </div>

      <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
        {/* Desktop navigation */}
        <div className="hidden lg:flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push('/history')}
          >
            <History className="w-4 h-4 mr-2" />
            History
          </Button>
          {user?.isAdmin && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => router.push('/activity')}
              >
                <Activity className="w-4 h-4 mr-2" />
                Activity
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => router.push('/admin')}
              >
                <Users className="w-4 h-4 mr-2" />
                Admin
              </Button>
            </>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push('/settings')}
          >
            <Settings className="w-4 h-4 mr-2" />
            Settings
          </Button>
        </div>

        {/* Mobile/Tablet menu */}
        <div className="lg:hidden">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" className="h-8 w-8" aria-label="Menu">
                <Menu className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onClick={() => router.push('/history')}>
                <History className="w-4 h-4 mr-2" />
                History
              </DropdownMenuItem>
              {user?.isAdmin && (
                <>
                  <DropdownMenuItem onClick={() => router.push('/activity')}>
                    <Activity className="w-4 h-4 mr-2" />
                    Activity
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => router.push('/admin')}>
                    <Users className="w-4 h-4 mr-2" />
                    Admin
                  </DropdownMenuItem>
                </>
              )}
              <DropdownMenuItem onClick={() => router.push('/settings')}>
                <Settings className="w-4 h-4 mr-2" />
                Settings
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <ThemeToggle />

        <Button
          variant="outline"
          size="sm"
          onClick={logout}
          aria-label="Logout"
          className="h-8 px-2 sm:px-3"
        >
          <LogOut className="w-4 h-4 sm:mr-2" />
          <span className="hidden sm:inline">Logout</span>
        </Button>
      </div>
    </header>
  )
}
