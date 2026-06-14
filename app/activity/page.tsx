'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/auth-provider'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowLeft, Activity, Clock, User, Folder, ChevronDown, ChevronUp } from 'lucide-react'
import { formatDuration, formatTime } from '@/lib/time-utils'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

interface ActivityTask {
  id: string
  title: string
  notes: string
  startedAt: string
  totalDuration: number
  currentDuration: number
  isRunning: boolean
  user: {
    id: string
    username: string
  }
  project?: {
    id: string
    name: string
    color: string
  } | null
}

export default function ActivityPage() {
  const { user } = useAuth()
  const router = useRouter()
  const [tasks, setTasks] = useState<ActivityTask[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null)

  const fetchActivity = useCallback(async () => {
    try {
      const response = await fetch('/api/activity')
      if (response.status === 403) {
        toast.error('Admin access required')
        router.push('/')
        return
      }
      if (!response.ok) throw new Error('Failed to fetch activity')
      const data = await response.json()
      setTasks(data.tasks)
    } catch {
      toast.error('Failed to load activity')
    } finally {
      setIsLoading(false)
    }
  }, [router])

  useEffect(() => {
    if (user && !user.isAdmin) {
      router.push('/')
      return
    }
    if (user) {
      fetchActivity()
    }
  }, [user, router, fetchActivity])

  // Poll for activity updates every 10 seconds
  useEffect(() => {
    const interval = setInterval(fetchActivity, 10000)
    return () => clearInterval(interval)
  }, [fetchActivity])

  // Increment running task durations locally every second
  useEffect(() => {
    const interval = setInterval(() => {
      setTasks((prev) =>
        prev.map((task) =>
          task.isRunning
            ? { ...task, currentDuration: task.currentDuration + 1 }
            : task
        )
      )
    }, 1000)
    return () => clearInterval(interval)
  }, [])

  const toggleTask = (taskId: string) => {
    setExpandedTaskId((prev) => (prev === taskId ? null : taskId))
  }

  const sortedTasks = tasks.slice().sort((a, b) => {
    if (a.isRunning && !b.isRunning) return -1
    if (!a.isRunning && b.isRunning) return 1
    return new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
  })

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="text-lg">Loading...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <header className="bg-white dark:bg-slate-900 border-b dark:border-slate-800 px-4 py-3 flex items-center gap-4">
        <Button variant="outline" size="sm" onClick={() => router.push('/')} aria-label="Back to dashboard">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </Button>
        <div className="flex items-center gap-2">
          <Activity className="w-5 h-5 text-sky-500" />
          <h1 className="text-xl font-bold">Team Activity</h1>
        </div>
      </header>

      <main className="p-4 max-w-4xl mx-auto">
        {sortedTasks.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-slate-500 dark:text-slate-400">No active tasks right now.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {sortedTasks.map((task) => (
              <Card key={task.id} className="overflow-hidden">
                <CardHeader
                  role="button"
                  tabIndex={0}
                  aria-expanded={expandedTaskId === task.id}
                  aria-label={`View notes for ${task.title}`}
                  className={cn(
                    'cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                    expandedTaskId === task.id
                      ? 'bg-slate-50 dark:bg-slate-800'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800'
                  )}
                  onClick={() => toggleTask(task.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      toggleTask(task.id)
                    }
                  }}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {task.isRunning ? (
                        <span className="relative flex h-3 w-3 flex-shrink-0">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                          <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500" />
                        </span>
                      ) : (
                        <span className="w-3 h-3 rounded-full bg-amber-400 flex-shrink-0" aria-hidden="true" />
                      )}
                      <div className="min-w-0">
                        <CardTitle className="text-base truncate">{task.title}</CardTitle>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          <span className="flex items-center gap-1">
                            <User className="w-3 h-3" />
                            {task.user.username}
                          </span>
                          {task.project && (
                            <span className="flex items-center gap-1">
                              <Folder className="w-3 h-3" />
                              <span style={{ color: task.project.color }}>{task.project.name}</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 flex-shrink-0">
                      <div className="flex items-center gap-1 text-sm text-slate-600 dark:text-slate-300">
                        <Clock className="w-4 h-4" />
                        <span className="tabular-nums">{formatDuration(task.currentDuration)}</span>
                      </div>
                      {expandedTaskId === task.id ? (
                        <ChevronUp className="w-5 h-5 text-slate-400" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-5 h-5 text-slate-400" aria-hidden="true" />
                      )}
                    </div>
                  </div>
                </CardHeader>

                {expandedTaskId === task.id && (
                  <CardContent className="border-t dark:border-slate-800">
                    <div className="pt-2 space-y-2">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Started at {formatTime(new Date(task.startedAt))}
                      </div>
                      {task.notes ? (
                        <div className="text-sm text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-900 rounded-lg p-3 whitespace-pre-wrap">
                          {task.notes}
                        </div>
                      ) : (
                        <p className="text-sm text-slate-400 italic">No notes yet.</p>
                      )}
                    </div>
                  </CardContent>
                )}
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
