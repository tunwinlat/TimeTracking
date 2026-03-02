'use client'

import { Plus, RefreshCw, CheckCircle, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface Task {
  id: string
  title: string
  isRunning: boolean
  craftSyncStatus?: string
  craftSyncError?: string
}

interface TaskTabsProps {
  tasks: Task[]
  currentTaskId?: string
  onSwitchTask: (taskId: string) => void
  onNewTask: () => void
  onRetrySync?: (taskId: string) => void
}

export function TaskTabs({ tasks, currentTaskId, onSwitchTask, onNewTask, onRetrySync }: TaskTabsProps) {
  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-2">
      {tasks.map((task) => (
        <button
          key={task.id}
          onClick={() => onSwitchTask(task.id)}
          className={cn(
            'flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium whitespace-nowrap transition-colors',
            currentTaskId === task.id
              ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700 dark:hover:bg-slate-700'
          )}
        >
          <span className="truncate max-w-[150px]">{task.title}</span>
          {task.isRunning && (
            <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
          )}
          {task.craftSyncStatus === 'failed' && onRetrySync && (
            <span
              onClick={(e) => {
                e.stopPropagation()
                onRetrySync(task.id)
              }}
              className="flex items-center gap-1 text-amber-500 hover:text-amber-600"
              title={task.craftSyncError || 'Sync failed - click to retry'}
            >
              <AlertCircle className="w-3 h-3" />
            </span>
          )}
          {task.craftSyncStatus === 'synced' && (
            <CheckCircle className="w-3 h-3 text-green-500" title="Synced to Craft" />
          )}
        </button>
      ))}
      <Button
        variant="outline"
        size="sm"
        onClick={onNewTask}
        className="flex-shrink-0"
      >
        <Plus className="w-4 h-4 mr-1" />
        New Task
      </Button>
    </div>
  )
}
