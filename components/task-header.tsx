'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Play, Pause, CheckCircle, Sun, Timer } from 'lucide-react'
import { formatDuration } from '@/lib/time-utils'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'

interface Task {
  id: string
  title: string
  startedAt: string
  totalDuration: number
  isRunning: boolean
  pauseOnSwitch: boolean
  currentDuration?: number
}

interface TaskHeaderProps {
  task: Task
  onPauseToggle: () => void
  onCompleteTask: () => void
  onCompleteDay: () => void
  taskCount: number
}

export function TaskHeader({
  task,
  onPauseToggle,
  onCompleteTask,
  onCompleteDay,
  taskCount,
}: TaskHeaderProps) {
  const [displayDuration, setDisplayDuration] = useState(task.currentDuration || task.totalDuration)

  // Update display duration every second
  useEffect(() => {
    setDisplayDuration(task.currentDuration || task.totalDuration)

    if (!task.isRunning) return

    const interval = setInterval(() => {
      setDisplayDuration((prev) => prev + 1)
    }, 1000)

    return () => clearInterval(interval)
  }, [task.isRunning, task.currentDuration, task.totalDuration])

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border dark:border-slate-800 p-6 shadow-sm">
      <div className="flex flex-col gap-4">
        {/* Top Row: Title and Timer */}
        <div className="flex items-start justify-between gap-4">
          {/* Title Section */}
          <div className="flex-1 min-w-0">
            <Tooltip>
              <TooltipTrigger asChild>
                <h1
                  className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-slate-100 break-words line-clamp-2 text-left cursor-help focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 rounded-sm"
                  tabIndex={0}
                >
                  {task.title}
                </h1>
              </TooltipTrigger>
              {task.title.length > 50 && (
                <TooltipContent side="bottom" className="max-w-md">
                  <p>{task.title}</p>
                </TooltipContent>
              )}
            </Tooltip>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1">
              <Timer className="w-3 h-3" />
              Started {new Date(task.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </p>
          </div>

          {/* Timer Display */}
          <div className="flex flex-col items-end">
            <div className="text-4xl md:text-5xl font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums tracking-tight">
              {formatDuration(displayDuration)}
            </div>
            <div className="flex items-center gap-2 mt-2">
              {task.isRunning ? (
                <span className="flex items-center gap-1.5 text-sm text-green-600 dark:text-green-400">
                  <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                  Running
                </span>
              ) : (
                <span className="text-sm text-slate-500 dark:text-slate-400">Paused</span>
              )}
            </div>
          </div>
        </div>

        {/* Action Buttons Row */}
        <div className="flex items-center justify-between pt-4 border-t dark:border-slate-800">
          {/* Left: Pause/Resume */}
          <Button
            variant={task.isRunning ? 'outline' : 'default'}
            size="sm"
            onClick={onPauseToggle}
            className="min-w-[120px]"
          >
            {task.isRunning ? (
              <>
                <Pause className="w-4 h-4 mr-2" />
                Pause
              </>
            ) : (
              <>
                <Play className="w-4 h-4 mr-2" />
                Resume
              </>
            )}
          </Button>

          {/* Right: Complete Actions */}
          <div className="flex items-center gap-2">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onCompleteTask}
                  className="hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <CheckCircle className="w-4 h-4 mr-2" />
                  Complete Task
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>Mark this task as completed</p>
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={onCompleteDay}
                  className="hover:bg-red-600 hover:text-white dark:hover:bg-red-600"
                >
                  <Sun className="w-4 h-4 mr-2" />
                  Complete Day
                  {taskCount > 1 && (
                    <span className="ml-1.5 px-1.5 py-0.5 text-xs bg-white/20 rounded-full">
                      {taskCount}
                    </span>
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>Complete all {taskCount} active task{taskCount !== 1 ? 's' : ''}</p>
              </TooltipContent>
            </Tooltip>
          </div>
        </div>
      </div>
    </div>
  )
}
