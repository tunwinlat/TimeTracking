'use client'

import { Plus, CheckCircle, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'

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

// Smart truncate: show first and last part of long titles
function smartTruncate(title: string, maxLength: number = 20): string {
  if (title.length <= maxLength) return title
  const start = title.slice(0, Math.floor(maxLength / 2))
  const end = title.slice(-Math.floor(maxLength / 2) + 3)
  return `${start}...${end}`
}

export function TaskTabs({ tasks, currentTaskId, onSwitchTask, onNewTask, onRetrySync }: TaskTabsProps) {
  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-2" role="tablist">
      {tasks.map((task) => {
        const isLongTitle = task.title.length > 25
        const displayTitle = isLongTitle ? smartTruncate(task.title, 25) : task.title
        
        return (
          <Tooltip key={task.id} delayDuration={300}>
            <TooltipTrigger asChild>
              <button
                role="tab"
                aria-selected={currentTaskId === task.id}
                aria-label={`Switch to task: ${task.title}`}
                onClick={() => onSwitchTask(task.id)}
                className={cn(
                  'group flex items-center gap-2 px-3 py-2 rounded-lg border text-sm font-medium whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
                  'min-w-0 flex-shrink-0',
                  currentTaskId === task.id
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100 shadow-sm'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700 dark:hover:bg-slate-700'
                )}
              >
                {/* Running indicator - left side */}
                {task.isRunning && (
                  <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse flex-shrink-0" />
                )}
                
                {/* Task title with flexible width */}
                <span 
                  className={cn(
                    'truncate',
                    isLongTitle ? 'max-w-[120px]' : 'max-w-[180px]'
                  )}
                  title={task.title}
                >
                  {displayTitle}
                </span>
                
                {/* Status icons - right side */}
                <div className="flex items-center gap-1 flex-shrink-0">
                  {task.craftSyncStatus === 'failed' && onRetrySync && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        onRetrySync(task.id)
                      }}
                      className="flex items-center text-amber-500 hover:text-amber-600 focus-visible:ring-2 focus-visible:ring-amber-500 rounded outline-none"
                      title={task.craftSyncError || 'Sync failed - click to retry'}
                      aria-label="Retry Craft sync"
                    >
                      <AlertCircle className="w-3 h-3" />
                    </button>
                  )}
                  {task.craftSyncStatus === 'synced' && (
                    <CheckCircle className="w-3 h-3 text-green-500" aria-label="Synced to Craft" />
                  )}
                </div>
              </button>
            </TooltipTrigger>
            {/* Show full title in tooltip for truncated titles */}
            {(isLongTitle || task.craftSyncStatus === 'failed') && (
              <TooltipContent side="bottom" className="max-w-xs">
                <p className="font-medium">{task.title}</p>
                {task.craftSyncStatus === 'failed' && task.craftSyncError && (
                  <p className="text-xs text-amber-500 mt-1">{task.craftSyncError}</p>
                )}
              </TooltipContent>
            )}
          </Tooltip>
        )
      })}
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
