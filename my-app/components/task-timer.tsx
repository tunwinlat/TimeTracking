'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Play, Pause, Clock, Calendar } from 'lucide-react'
import { formatDuration, formatTime } from '@/lib/time-utils'
import { toast } from 'sonner'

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
    }
  }

  const addTime = (minutes: number) => {
    setDurationDelta((prev) => prev + minutes * 60)
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span className="truncate">{task.title}</span>
            <Button
              variant={task.isRunning ? 'outline' : 'default'}
              size="sm"
              onClick={onPauseToggle}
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
            <div className="text-6xl font-mono font-bold text-slate-900 dark:text-slate-100">
              {formatDuration(displayDuration)}
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
              {task.isRunning ? 'Timer running' : 'Timer paused'}
            </p>
          </div>

          {/* Start Time */}
          <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
            <Calendar className="w-4 h-4" />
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
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adjust Time</DialogTitle>
          </DialogHeader>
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
                <Button type="button" variant="outline" size="sm" onClick={() => addTime(-30)}>
                  -30m
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => addTime(-10)}>
                  -10m
                </Button>
                <span className="flex-1 text-center font-mono">
                  {durationDelta >= 0 ? '+' : ''}{formatDuration(Math.abs(durationDelta))}
                </span>
                <Button type="button" variant="outline" size="sm" onClick={() => addTime(10)}>
                  +10m
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => addTime(30)}>
                  +30m
                </Button>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAdjustOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleAdjustSubmit}>Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
