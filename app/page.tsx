'use client'

import { useEffect, useState, useCallback } from 'react'
import { TaskTabs } from '@/components/task-tabs'
import { TaskHeader } from '@/components/task-header'
import { TaskNotes } from '@/components/task-notes'
import { NewTaskDialog } from '@/components/new-task-dialog'
import { NewProjectDialog } from '@/components/new-project-dialog'
import { ProjectBar, type Project, type ProjectFilter } from '@/components/project-bar'
import { CompleteDayDialog } from '@/components/complete-day-dialog'
import { CloseTaskDialog } from '@/components/close-task-dialog'
import { AppHeader } from '@/components/app-header'
import { RiskManagement } from '@/components/risk-management'
import { Button } from '@/components/ui/button'
import { Plus, ShieldAlert, ListTodo, Kanban } from 'lucide-react'
import { KanbanBoard } from '@/components/kanban-board'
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
  projectId?: string | null
  project?: { id: string; name: string; color: string } | null
}

export default function HomePage() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [currentTask, setCurrentTask] = useState<Task | null>(null)
  const [projects, setProjects] = useState<Project[]>([])
  const [selectedProjectId, setSelectedProjectId] = useState<ProjectFilter>('none')
  const [activeTab, setActiveTab] = useState<'tasks' | 'kanban' | 'risks'>('tasks')
  const [isNewTaskOpen, setIsNewTaskOpen] = useState(false)
  const [isNewProjectOpen, setIsNewProjectOpen] = useState(false)
  const [isCompleteDayOpen, setIsCompleteDayOpen] = useState(false)
  const [isCloseTaskOpen, setIsCloseTaskOpen] = useState(false)
  const [isClosingTask, setIsClosingTask] = useState(false)
  const [isCompletingDay, setIsCompletingDay] = useState(false)
  const [isLoading, setIsLoading] = useState(true)

  const fetchProjects = useCallback(async () => {
    try {
      const res = await fetch('/api/projects')
      if (res.status === 401) return
      if (!res.ok) return
      const data = await res.json()
      setProjects(data.projects ?? [])
    } catch {
      // silently fail
    }
  }, [])

  const fetchTasks = useCallback(async () => {
    try {
      const tasksRes = await fetch('/api/tasks')

      // Silently ignore auth errors — AuthProvider handles the redirect
      if (tasksRes.status === 401) return
      if (!tasksRes.ok) throw new Error('Failed to fetch tasks')

      const tasksData = await tasksRes.json()

      const allTasks = tasksData.tasks
      const activeTask = allTasks.find((t: Task) => t.isCurrent) || null

      setTasks(allTasks)
      setCurrentTask(activeTask)
    } catch (error) {
      console.error('Error fetching tasks:', error)
      toast.error('Failed to load tasks')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchTasks()
    fetchProjects()
  }, [fetchTasks, fetchProjects])

  const handleSelectProject = useCallback((projectId: ProjectFilter) => {
    setSelectedProjectId(projectId)
    setActiveTab('tasks') // reset to tasks tab when switching projects
  }, [])

  const [projectMembers, setProjectMembers] = useState<{ id: string; username: string }[]>([])

  const fetchProjectMembers = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/users')
      if (!response.ok) throw new Error('Failed')
      const data = await response.json()
      setProjectMembers(data.users?.map((u: any) => ({ id: u.id, username: u.username })) ?? [])
    } catch {
      setProjectMembers([])
    }
  }, [])

  useEffect(() => {
    fetchProjectMembers()
  }, [fetchProjectMembers])

  // Client-side task filtering by selected project
  const filteredTasks = tasks.filter((task) => {
    if (selectedProjectId === null) return true
    if (selectedProjectId === 'none') return !task.projectId
    return task.projectId === selectedProjectId
  })

  const selectedProject = selectedProjectId && selectedProjectId !== 'none'
    ? projects.find(p => p.id === selectedProjectId) ?? null
    : null

  const handleSwitchTask = async (taskId: string) => {
    try {
      const response = await fetch(`/api/tasks/${taskId}/switch`, { method: 'POST' })
      if (!response.ok) throw new Error('Failed to switch task')
      await fetchTasks()
      toast.success('Switched to task')
    } catch {
      toast.error('Failed to switch task')
    }
  }

  const handlePauseToggle = async () => {
    if (!currentTask) return
    try {
      const endpoint = currentTask.isRunning ? 'pause' : 'resume'
      const response = await fetch(`/api/tasks/${currentTask.id}/${endpoint}`, { method: 'POST' })
      if (!response.ok) throw new Error(`Failed to ${endpoint} task`)
      await fetchTasks()
      toast.success(currentTask.isRunning ? 'Task paused' : 'Task resumed')
    } catch {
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
      if (data.craftSync?.success) message += ' and synced to Craft'
      else if (data.craftSync?.error) message += ` (Craft sync: ${data.craftSync.error})`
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
      if (data.craftSync?.success) message += ` (${data.craftSync.count} tasks synced to Craft)`
      toast.success(message)
      setTasks([])
      setCurrentTask(null)
    } catch {
      toast.error('Failed to complete day')
    } finally {
      setIsCompletingDay(false)
    }
  }

  const handleNotesChange = useCallback((newNotes: string) => {
    setCurrentTask(prev => prev ? { ...prev, notes: newNotes } : prev)
    setTasks(prev => prev.map(t => t.id === currentTask?.id ? { ...t, notes: newNotes } : t))
  }, [currentTask?.id])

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
      if (data.success) toast.success('Synced to Craft successfully')
      else toast.error(data.error || 'Sync failed')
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
      <AppHeader />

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

      {/* Task Tabs + Tasks/Risks switcher */}
      <div className="bg-white dark:bg-slate-900 border-b dark:border-slate-800 flex-shrink-0">
        <div className="px-4 py-2 flex items-center justify-between gap-4">
          <div className="flex-1 overflow-hidden">
            <TaskTabs
              tasks={filteredTasks}
              currentTaskId={currentTask?.id}
              onSwitchTask={handleSwitchTask}
              onNewTask={() => setIsNewTaskOpen(true)}
              onRetrySync={handleRetrySync}
            />
          </div>

          {/* Tasks / Kanban / Risks tab switcher — only visible when a project is selected */}
          {selectedProjectId && selectedProjectId !== 'none' && (
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-md border dark:border-slate-700 flex-shrink-0" role="tablist" aria-label="Project views">
              <button
                role="tab"
                aria-selected={activeTab === 'tasks'}
                aria-label="View tasks"
                onClick={() => setActiveTab('tasks')}
                className={cn(
                  'px-2 py-1 rounded text-xs font-bold transition-all flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
                  activeTab === 'tasks'
                    ? 'bg-white dark:bg-slate-700 shadow-sm text-sky-600 dark:text-sky-400'
                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
                )}
              >
                <ListTodo className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Tasks</span>
              </button>
              <button
                role="tab"
                aria-selected={activeTab === 'kanban'}
                aria-label="View kanban board"
                onClick={() => setActiveTab('kanban')}
                className={cn(
                  'px-2 py-1 rounded text-xs font-bold transition-all flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
                  activeTab === 'kanban'
                    ? 'bg-white dark:bg-slate-700 shadow-sm text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
                )}
              >
                <Kanban className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Board</span>
              </button>
              <button
                role="tab"
                aria-selected={activeTab === 'risks'}
                aria-label="View risks"
                onClick={() => setActiveTab('risks')}
                className={cn(
                  'px-2 py-1 rounded text-xs font-bold transition-all flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
                  activeTab === 'risks'
                    ? 'bg-white dark:bg-slate-700 shadow-sm text-indigo-600 dark:text-indigo-400'
                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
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
        {selectedProjectId && selectedProjectId !== 'none' && activeTab === 'risks' ? (
          <div className="max-w-6xl mx-auto">
            <RiskManagement
              projectId={selectedProjectId as string}
              projectName={projects.find(p => p.id === selectedProjectId)?.name}
              onTasksChanged={() => {
                fetchTasks()
                setActiveTab('tasks') // switch to tasks to show the running timer
              }}
            />
          </div>
        ) : selectedProjectId && selectedProjectId !== 'none' && activeTab === 'kanban' ? (
          <div className="max-w-7xl mx-auto h-full flex flex-col">
            <KanbanBoard
              projectId={selectedProjectId as string}
              projectName={selectedProject?.name}
              projectColor={selectedProject?.color}
              members={projectMembers}
              onTaskStarted={() => {
                fetchTasks()
                setActiveTab('tasks')
              }}
            />
          </div>
        ) : currentTask ? (
          <div className="max-w-4xl mx-auto space-y-4">
            {/* Project breadcrumb */}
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
              onNotesChange={handleNotesChange}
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
                <p className="text-sm font-medium mb-1" style={{ color: selectedProject.color }}>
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
        onTaskCreated={fetchTasks}
        projectId={selectedProjectId}
        projectName={selectedProject?.name}
        projectColor={selectedProject?.color}
      />

      <NewProjectDialog
        open={isNewProjectOpen}
        onOpenChange={setIsNewProjectOpen}
        onProjectCreated={fetchProjects}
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
