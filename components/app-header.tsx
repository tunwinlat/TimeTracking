'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { useAuth } from '@/components/auth-provider'
import { ThemeToggle } from '@/components/theme-toggle'
import { Button } from '@/components/ui/button'
import { History, Settings, Users, LogOut, Clock, Activity } from 'lucide-react'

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
    <header className="bg-white dark:bg-slate-900 border-b dark:border-slate-800 px-4 py-3 flex items-center justify-between flex-shrink-0">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-sky-500/10 text-sky-500">
            <Clock className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-bold">{siteTitle}</h1>
        </div>
        <span className="text-sm text-slate-500 dark:text-slate-400 hidden sm:inline">
          Welcome, {user?.username}
        </span>
      </div>
      <div className="flex items-center gap-1 sm:gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => router.push('/history')}
          className="hidden sm:flex"
        >
          <History className="w-4 h-4 mr-2" />
          History
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => router.push('/history')}
          className="sm:hidden"
          aria-label="History"
        >
          <History className="w-4 h-4" />
        </Button>
        {user?.isAdmin && (
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push('/activity')}
              className="hidden sm:flex"
            >
              <Activity className="w-4 h-4 mr-2" />
              Activity
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push('/activity')}
              className="sm:hidden"
              aria-label="Activity"
            >
              <Activity className="w-4 h-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push('/admin')}
              className="hidden sm:flex"
            >
              <Users className="w-4 h-4 mr-2" />
              Admin
            </Button>
          </>
        )}
        <ThemeToggle />
        <Button
          variant="outline"
          size="sm"
          onClick={() => router.push('/settings')}
          className="hidden sm:flex"
        >
          <Settings className="w-4 h-4 mr-2" />
          Settings
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={logout}
          aria-label="Logout"
        >
          <LogOut className="w-4 h-4 sm:mr-2" />
          <span className="hidden sm:inline">Logout</span>
        </Button>
      </div>
    </header>
  )
}
