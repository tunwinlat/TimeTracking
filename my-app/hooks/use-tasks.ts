import { useState, useCallback, useEffect } from 'react'
import { toast } from 'sonner'

export interface Task {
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

export function useTasks() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [currentTask, setCurrentTask] = useState<Task | null>(null)
  const [isClosingTask, setIsClosingTask] = useState(false)
  const [isCompletingDay, setIsCompletingDay] = useState(false)
  const [isLoading, setIsLoading] = useState(true)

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

  const handleCloseTask = async (onSuccess: () => void) => {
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
      onSuccess()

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

  const handleCompleteDay = async (onSuccess: () => void) => {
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

      onSuccess()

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

  return {
    tasks,
    setTasks,
    currentTask,
    setCurrentTask,
    isClosingTask,
    isCompletingDay,
    isLoading,
    fetchTasks,
    handleSwitchTask,
    handlePauseToggle,
    handleCloseTask,
    handleCompleteDay,
    handleTaskCreated,
    handleRetrySync,
  }
}
