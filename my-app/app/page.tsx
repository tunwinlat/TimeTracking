'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/auth-provider'
import { TaskTabs } from '@/components/task-tabs'
import { TaskHeader } from '@/components/task-header'
import { TaskNotes } from '@/components/task-notes'
import { NewTaskDialog } from '@/components/new-task-dialog'
import { NewProjectDialog } from '@/components/new-project-dialog'
import { ProjectBar, type Project, type ProjectFilter } from '@/components/project-bar'
import { CompleteDayDialog } from '@/components/complete-day-dialog'
import { CloseTaskDialog } from '@/components/close-task-dialog'
import { ThemeToggle } from '@/components/theme-toggle'
import { Button } from '@/components/ui/button'
import { Plus, History, Settings, Users, LogOut, Clock, ShieldAlert, ListTodo } from 'lucide-react'
import { RiskManagement } from '@/components/risk-management'
import { cn } from '@/lib/utils'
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
  project?: { id: string; name: string; color: string } | null
}

export default function HomePage() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [currentTask, setCurrentTask] = useState<Task | null>(null)
  const [projects, setProjects] = useState<Project[]>([])
  const [selectedProjectId, setSelectedProjectId] = useState<ProjectFilter>('none')
  const [isNewTaskOpen, setIsNewTaskOpen] = useState(false)
  const [isNewProjectOpen, setIsNewProjectOpen] = useState(false)
  const [isCompleteDayOpen, setIsCompleteDayOpen] = useState(false)
  const [isCloseTaskOpen, setIsCloseTaskOpen] = useState(false)
  const [isClosingTask, setIsClosingTask] = useState(false)
  const [isCompletingDay, setIsCompletingDay] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'tasks' | 'risks'>('tasks')
  const { user, logout } = useAuth()
  const router = useRouter()

  const fetchProjects = useCallback(async () => {
    try {
      const res = await fetch('/api/projects')
      if (!res.ok) return
      const data = await res.json()
      setProjects(data.projects)
    } catch {
      // silently fail
    }
  }, [])

  const fetchTasks = useCallback(async (projectFilter?: ProjectFilter) => {
    const filter = projectFilter !== undefined ? projectFilter : selectedProjectId
    try {
      // Build task URL with project filter
      let tasksUrl = '/api/tasks'
      if (filter === 'none') {
        tasksUrl += '?projectId=none'
      } else if (filter) {
        tasksUrl += `?projectId=${filter}`
      }

      // ⚡ Run independent API requests in parallel
      const [tasksRes, currentTaskRes] = await Promise.all([
        fetch(tasksUrl),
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
  }, [selectedProjectId])

  useEffect(() => {
    Promise.all([fetchTasks(), fetchProjects()])
  }, [fetchTasks, fetchProjects])

  // Refresh current task duration periodically
  useEffect(() => {
    const interval = setInterval(() => {
      if (currentTask?.isRunning) {
        fetchTasks()
      }
    }, 5000)

    return () => clearInterval(interval)
  }, [currentTask, fetchTasks])

  const handleSelectProject = useCallback((projectId: ProjectFilter) => {
    setSelectedProjectId(projectId)
    // When switching projects, reset to tasks tab
    setActiveTab('tasks')
    // Immediately fetch tasks for this project
    fetchTasks(projectId)
  }, [fetchTasks])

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

  // Derive selected project details for dialogs
  const selectedProject = selectedProjectId !== 'none' && selectedProjectId
    ? projects.find(p => p.id === selectedProjectId)
    : null

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="text-lg">Loading...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
      {/* Header Nav */}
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

      {/* Project Bar */}
      <div className="bg-white dark:bg-slate-900 border-b dark:border-slate-800 flex-shrink-0">
        <div className="px-4 py-2">
          <ProjectBar
            projects={projects}
            selectedProjectId={selectedProjectId}
            onSelectProject={handleSelectProject}
            onNewProject={() => setIsNewProjectOpen(true)}
            onProjectsChanged={() => {
              fetchProjects()
              fetchTasks()
            }}
          />
        </div>
      </div>

      {/* Task Bar & View Switcher */}
      <div className="bg-white dark:bg-slate-900 border-b dark:border-slate-800 flex-shrink-0">
        <div className="px-4 py-2 flex items-center justify-between gap-4">
          <div className="flex-1 overflow-hidden">
            <TaskTabs
              tasks={tasks}
              currentTaskId={currentTask?.id}
              onSwitchTask={handleSwitchTask}
              onNewTask={() => setIsNewTaskOpen(true)}
              onRetrySync={handleRetrySync}
            />
          </div>
          
          {selectedProjectId !== 'none' && (
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-md border dark:border-slate-700 flex-shrink-0">
              <button
                onClick={() => setActiveTab('tasks')}
                className={cn(
                  "px-2.5 py-1 rounded text-xs font-bold transition-all flex items-center gap-1.5",
                  activeTab === 'tasks' 
                    ? "bg-white dark:bg-slate-700 shadow-sm text-sky-600 dark:text-sky-400" 
                    : "text-slate-500 hover:text-slate-700 dark:text-slate-400"
                )}
              >
                <ListTodo className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Tasks</span>
              </button>
              <button
                onClick={() => setActiveTab('risks')}
                className={cn(
                  "px-2.5 py-1 rounded text-xs font-bold transition-all flex items-center gap-1.5",
                  activeTab === 'risks' 
                    ? "bg-white dark:bg-slate-700 shadow-sm text-indigo-600 dark:text-indigo-400" 
                    : "text-slate-500 hover:text-slate-700 dark:text-slate-400"
                )}
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Risks</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 p-4 overflow-auto">
        {selectedProjectId !== 'none' && activeTab === 'risks' ? (
          <div className="max-w-6xl mx-auto">
            <RiskManagement 
              projectId={selectedProjectId as string} 
              projectName={projects.find(p => p.id === selectedProjectId)?.name}
              onTasksChanged={() => {
                fetchTasks()
                setActiveTab('tasks') // Switch back to tasks to show the running timer
              }}
            />
          </div>
        ) : currentTask ? (
          <div className="max-w-4xl mx-auto space-y-4">
            {/* Project breadcrumb for current task */}
            {currentTask.project && (
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: currentTask.project.color }}
                />
                <span style={{ color: currentTask.project.color }} className="font-medium">
                  {currentTask.project.name}
                </span>
              </div>
            )}
            <TaskHeader
              task={currentTask}
              onPauseToggle={handlePauseToggle}
              onCompleteTask={() => setIsCloseTaskOpen(true)}
              onCompleteDay={() => setIsCompleteDayOpen(true)}
              taskCount={tasks.length}
            />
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
            {selectedProject ? (
              <>
                <div
                  className="w-10 h-10 rounded-full mx-auto mb-4 flex items-center justify-center"
                  style={{ backgroundColor: `${selectedProject.color}20`, color: selectedProject.color }}
                >
                  <Plus className="w-5 h-5" />
                </div>
                <p className="text-slate-500 dark:text-slate-400 mb-1 font-medium" style={{ color: selectedProject.color }}>
                  {selectedProject.name}
                </p>
                <p className="text-slate-400 dark:text-slate-500 text-sm mb-4">No active tasks in this project</p>
              </>
            ) : (
              <p className="text-slate-500 dark:text-slate-400 mb-4">No active tasks. Start tracking!</p>
            )}
            <Button onClick={() => setIsNewTaskOpen(true)}>
              <Plus className="w-4 h-4 mr-2" />
              {selectedProject ? `Start Task in ${selectedProject.name}` : 'Start New Task'}
            </Button>
          </div>
        )}
      </main>

      <NewTaskDialog
        open={isNewTaskOpen}
        onOpenChange={setIsNewTaskOpen}
        onTaskCreated={handleTaskCreated}
        projectId={selectedProjectId}
        projectName={selectedProject?.name}
        projectColor={selectedProject?.color}
      />

      <NewProjectDialog
        open={isNewProjectOpen}
        onOpenChange={setIsNewProjectOpen}
        onProjectCreated={async () => {
          await fetchProjects()
        }}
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
