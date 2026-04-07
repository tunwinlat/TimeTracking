'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Play, Pause, Clock, Calendar, Type } from 'lucide-react'
import { formatDuration, formatTime } from '@/lib/time-utils'
import { toast } from 'sonner'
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

interface TaskTimerProps {
  task: Task
  onPauseToggle: () => void
  onPauseOnSwitchChange: (pauseOnSwitch: boolean) => void
  onAdjustTime: () => void
}

// Smart title formatting: break at natural points
function formatTitle(title: string): { display: string; isLong: boolean } {
  const maxSingleLine = 40
  if (title.length <= maxSingleLine) {
    return { display: title, isLong: false }
  }
  return { display: title, isLong: true }
}

export function TaskTimer({
  task,
  onPauseToggle,
  onPauseOnSwitchChange,
  onAdjustTime,
}: TaskTimerProps) {
  const [displayDuration, setDisplayDuration] = useState(task.currentDuration || task.totalDuration)
  const [isAdjustOpen, setIsAdjustOpen] = useState(false)
  const [newStartTime, setNewStartTime] = useState('')
  const [durationDelta, setDurationDelta] = useState(0)
  const [isAdjusting, setIsAdjusting] = useState(false)

  // Update display duration every second
  useEffect(() => {
    setDisplayDuration(task.currentDuration || task.totalDuration)

    if (!task.isRunning) return

    const interval = setInterval(() => {
      setDisplayDuration((prev) => prev + 1)
    }, 1000)

    return () => clearInterval(interval)
  }, [task.isRunning, task.currentDuration, task.totalDuration])

  const handleAdjustSubmit = async () => {
    setIsAdjusting(true)
    try {
      const body: any = {}
      if (newStartTime) {
        body.startedAt = new Date(newStartTime).toISOString()
      }
      if (durationDelta !== 0) {
        body.durationDelta = durationDelta
      }

      const response = await fetch(`/api/tasks/${task.id}/adjust-time`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      if (!response.ok) throw new Error('Failed to adjust time')

      toast.success('Time adjusted successfully')
      setIsAdjustOpen(false)
      setNewStartTime('')
      setDurationDelta(0)
      onAdjustTime()
    } catch (error) {
      toast.error('Failed to adjust time')
    } finally {
      setIsAdjusting(false)
    }
  }

  const addTime = (minutes: number) => {
    setDurationDelta((prev) => prev + minutes * 60)
  }

  const { display: formattedTitle, isLong } = formatTitle(task.title)
  const titleWords = formattedTitle.split(' ')
  
  // For very long titles, show first few words and last few words
  const renderTitle = () => {
    if (!isLong) {
      return <span className="truncate">{task.title}</span>
    }
    
    // Multi-line title for long text
    return (
      <Tooltip delayDuration={200}>
        <TooltipTrigger asChild>
          <div
            className="flex flex-col items-start min-w-0 flex-1 mr-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 rounded-sm"
            tabIndex={0}
          >
            <span className="text-base font-semibold leading-tight line-clamp-2 break-words">
              {task.title}
            </span>
          </div>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="max-w-md">
          <p className="text-sm">{task.title}</p>
        </TooltipContent>
      </Tooltip>
    )
  }

  return (
    <>
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-start justify-between gap-2">
            {isLong ? (
              renderTitle()
            ) : (
              <span className="truncate flex-1 mr-4 text-lg">{task.title}</span>
            )}
            <Button
              variant={task.isRunning ? 'outline' : 'default'}
              size="sm"
              onClick={onPauseToggle}
              className="flex-shrink-0"
              aria-label={task.isRunning ? 'Pause timer' : 'Resume timer'}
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
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Timer Display */}
          <div className="text-center">
            <div className="text-6xl font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums tracking-tight">
              {formatDuration(displayDuration)}
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
              {task.isRunning ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                  Timer running
                </span>
              ) : (
                'Timer paused'
              )}
            </p>
          </div>

          {/* Start Time */}
          <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
            <Calendar className="w-4 h-4 flex-shrink-0" />
            <span>Started at: {formatTime(new Date(task.startedAt))}</span>
          </div>

          {/* Settings */}
          <div className="flex items-center justify-between pt-4 border-t">
            <div className="flex items-center gap-2">
              <Switch
                id="pause-on-switch"
                checked={task.pauseOnSwitch}
                onCheckedChange={onPauseOnSwitchChange}
              />
              <Label htmlFor="pause-on-switch" className="text-sm cursor-pointer">
                Pause when switching tasks
              </Label>
            </div>
            <Button variant="outline" size="sm" onClick={() => setIsAdjustOpen(true)}>
              <Clock className="w-4 h-4 mr-2" />
              Adjust Time
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Adjust Time Dialog */}
      <Dialog open={isAdjustOpen} onOpenChange={setIsAdjustOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Clock className="w-5 h-5" />
              Adjust Time
            </DialogTitle>
          </DialogHeader>
          
          {/* Show full task title in dialog */}
          <div className="bg-slate-50 dark:bg-slate-800 rounded-lg p-3 mb-2">
            <div className="flex items-start gap-2">
              <Type className="w-4 h-4 text-slate-400 mt-0.5 flex-shrink-0" />
              <p className="text-sm text-slate-700 dark:text-slate-300 break-words">{task.title}</p>
            </div>
          </div>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Change Start Time</Label>
              <Input
                type="datetime-local"
                value={newStartTime}
                onChange={(e) => setNewStartTime(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Adjust Duration</Label>
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => addTime(-30)} aria-label="Subtract 30 minutes">
                  -30m
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => addTime(-10)} aria-label="Subtract 10 minutes">
                  -10m
                </Button>
                <span className="flex-1 text-center font-mono text-lg font-semibold">
                  {durationDelta >= 0 ? '+' : ''}{formatDuration(Math.abs(durationDelta))}
                </span>
                <Button type="button" variant="outline" size="sm" onClick={() => addTime(10)} aria-label="Add 10 minutes">
                  +10m
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => addTime(30)} aria-label="Add 30 minutes">
                  +30m
                </Button>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAdjustOpen(false)} disabled={isAdjusting}>
              Cancel
            </Button>
            <Button onClick={handleAdjustSubmit} disabled={isAdjusting}>
              {isAdjusting ? 'Saving...' : 'Save Changes'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
