'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/auth-provider'
import { TaskTabs } from '@/components/task-tabs'
import { TaskHeader } from '@/components/task-header'
import { TaskNotes } from '@/components/task-notes'
import { NewTaskDialog } from '@/components/new-task-dialog'
import { CompleteDayDialog } from '@/components/complete-day-dialog'
import { CloseTaskDialog } from '@/components/close-task-dialog'
import { ThemeToggle } from '@/components/theme-toggle'
import { Button } from '@/components/ui/button'
import { Plus, History, Settings, Users, LogOut, Clock } from 'lucide-react'
import { toast } from 'sonner'

interface Task {
  id: string
  title: string
  notes: string
  startedAt: string
  totalDuration: number
  isRunning: boolean
  pauseOnSwitch: boolean
  isCurrent: boolean
  currentDuration?: number
  craftSyncStatus?: string
  craftSyncError?: string
}

export default function HomePage() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [currentTask, setCurrentTask] = useState<Task | null>(null)
  const [isNewTaskOpen, setIsNewTaskOpen] = useState(false)
  const [isCompleteDayOpen, setIsCompleteDayOpen] = useState(false)
  const [isCloseTaskOpen, setIsCloseTaskOpen] = useState(false)
  const [isClosingTask, setIsClosingTask] = useState(false)
  const [isCompletingDay, setIsCompletingDay] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const { user, logout } = useAuth()
  const router = useRouter()

  const fetchTasks = useCallback(async () => {
    try {
      // ⚡ Bolt: Run independent API requests in parallel to reduce network wait time
      const [tasksRes, currentTaskRes] = await Promise.all([
        fetch('/api/tasks'),
        fetch('/api/tasks/current')
      ])

      if (!tasksRes.ok) throw new Error('Failed to fetch tasks')
      if (!currentTaskRes.ok) throw new Error('Failed to fetch current task')

      const [tasksData, currentTaskData] = await Promise.all([
        tasksRes.json(),
        currentTaskRes.json()
      ])

      setTasks(tasksData.tasks)
      setCurrentTask(currentTaskData.task)
    } catch (error) {
      console.error('Error fetching tasks:', error)
      toast.error('Failed to load tasks')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchTasks()
  }, [fetchTasks])

  // Refresh current task duration periodically
  useEffect(() => {
    const interval = setInterval(() => {
      if (currentTask?.isRunning) {
        fetchTasks()
      }
    }, 5000) // Refresh every 5 seconds

    return () => clearInterval(interval)
  }, [currentTask, fetchTasks])

  const handleSwitchTask = async (taskId: string) => {
    try {
      const response = await fetch(`/api/tasks/${taskId}/switch`, {
        method: 'POST',
      })
      if (!response.ok) throw new Error('Failed to switch task')
      await fetchTasks()
      toast.success('Switched to task')
    } catch (error) {
      toast.error('Failed to switch task')
    }
  }

  const handlePauseToggle = async () => {
    if (!currentTask) return

    try {
      const endpoint = currentTask.isRunning ? 'pause' : 'resume'
      const response = await fetch(`/api/tasks/${currentTask.id}/${endpoint}`, {
        method: 'POST',
      })
      if (!response.ok) throw new Error(`Failed to ${endpoint} task`)
      await fetchTasks()
      toast.success(currentTask.isRunning ? 'Task paused' : 'Task resumed')
    } catch (error) {
      toast.error('Failed to update task')
    }
  }

  const handleCloseTask = async () => {
    if (!currentTask || isClosingTask) return

    setIsClosingTask(true)
    try {
      const response = await fetch(`/api/tasks/${currentTask.id}/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
      })
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to close task')
      }
      
      const data = await response.json()
      
      // Close dialog immediately after server confirms
      setIsCloseTaskOpen(false)
      
      let message = 'Task completed successfully'
      if (data.craftSync?.success) {
        message += ' and synced to Craft'
      } else if (data.craftSync?.error) {
        message += ` (Craft sync: ${data.craftSync.error})`
      }
      
      toast.success(message)
      await fetchTasks()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to close task')
    } finally {
      setIsClosingTask(false)
    }
  }

  const handleCompleteDay = async () => {
    if (isCompletingDay) return
    
    setIsCompletingDay(true)
    try {
      const response = await fetch('/api/days', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
      })
      if (!response.ok) throw new Error('Failed to complete day')
      const data = await response.json()
      
      setIsCompleteDayOpen(false)
      
      let message = 'Day completed successfully'
      if (data.craftSync?.success) {
        message += ` (${data.craftSync.count} tasks synced to Craft)`
      }
      
      toast.success(message)
      setTasks([])
      setCurrentTask(null)
    } catch (error) {
      toast.error('Failed to complete day')
    } finally {
      setIsCompletingDay(false)
    }
  }

  const handleTaskCreated = async () => {
    await fetchTasks()
  }

  const handleRetrySync = async (taskId: string) => {
    try {
      toast.info('Retrying Craft sync...')
      const response = await fetch(`/api/tasks/${taskId}/sync-craft`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
      })
      
      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Sync failed')
      }
      
      const data = await response.json()
      
      if (data.success) {
        toast.success('Synced to Craft successfully')
      } else {
        toast.error(data.error || 'Sync failed')
      }
      
      await fetchTasks()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Sync failed')
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="text-lg">Loading...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
      {/* Header */}
      <header className="bg-white dark:bg-slate-900 border-b dark:border-slate-800 px-4 py-3 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-sky-500/10 text-sky-500">
              <Clock className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold">Time Tracker</h1>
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
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push('/admin')}
              className="hidden sm:flex"
            >
              <Users className="w-4 h-4 mr-2" />
              Admin
            </Button>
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
          >
            <LogOut className="w-4 h-4 sm:mr-2" />
            <span className="hidden sm:inline">Logout</span>
          </Button>
        </div>
      </header>

      {/* Task Tabs */}
      <div className="bg-white dark:bg-slate-900 border-b dark:border-slate-800 flex-shrink-0">
        <div className="px-4 py-2">
          <TaskTabs
            tasks={tasks}
            currentTaskId={currentTask?.id}
            onSwitchTask={handleSwitchTask}
            onNewTask={() => setIsNewTaskOpen(true)}
            onRetrySync={handleRetrySync}
          />
        </div>
      </div>

      {/* Main Content - Vertical Layout */}
      <main className="flex-1 p-4 overflow-auto">
        {currentTask ? (
          <div className="max-w-4xl mx-auto space-y-4">
            {/* Task Header with Title, Timer, and Action Buttons */}
            <TaskHeader
              task={currentTask}
              onPauseToggle={handlePauseToggle}
              onCompleteTask={() => setIsCloseTaskOpen(true)}
              onCompleteDay={() => setIsCompleteDayOpen(true)}
              taskCount={tasks.length}
            />

            {/* Notes Section - Full Width */}
            <TaskNotes
              taskId={currentTask.id}
              notes={currentTask.notes}
              onNotesChange={fetchTasks}
            />
          </div>
        ) : tasks.length > 0 ? (
          <div className="text-center py-12 max-w-md mx-auto">
            <p className="text-slate-500 dark:text-slate-400 mb-4">Select a task from the tabs above</p>
            <Button onClick={() => setIsNewTaskOpen(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Start New Task
            </Button>
          </div>
        ) : (
          <div className="text-center py-12 max-w-md mx-auto">
            <p className="text-slate-500 dark:text-slate-400 mb-4">No active tasks. Start your first task!</p>
            <Button onClick={() => setIsNewTaskOpen(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Start New Task
            </Button>
          </div>
        )}
      </main>

      <NewTaskDialog
        open={isNewTaskOpen}
        onOpenChange={setIsNewTaskOpen}
        onTaskCreated={handleTaskCreated}
      />

      <CompleteDayDialog
        open={isCompleteDayOpen}
        onOpenChange={setIsCompleteDayOpen}
        onConfirm={handleCompleteDay}
        taskCount={tasks.length}
        runningTaskCount={tasks.filter(t => t.isRunning).length}
        isLoading={isCompletingDay}
      />

      <CloseTaskDialog
        open={isCloseTaskOpen}
        onOpenChange={setIsCloseTaskOpen}
        onConfirm={handleCloseTask}
        taskTitle={currentTask?.title || ''}
        isLoading={isClosingTask}
      />
    </div>
  )
}
