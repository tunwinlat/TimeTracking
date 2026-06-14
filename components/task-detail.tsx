'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { ExternalLink, Trash2, Type, Save, Clock, FileText, Copy, CheckCheck, User } from 'lucide-react'
import { formatDuration, formatTime } from '@/lib/time-utils'
import { toast } from 'sonner'

export interface Task {
  id: string
  title: string
  notes: string
  startedAt: string
  endedAt: string
  totalDuration: number
  craftDocUrl?: string
  craftFolderId?: string
  user?: { id: string; username: string }
}

export function TaskDetail({ task, onUpdate, onDelete, readOnly = false }: { task: Task; onUpdate: () => void; onDelete: () => void; readOnly?: boolean }) {
  const [isEditing, setIsEditing] = useState(false)
  const [title, setTitle] = useState(task.title)
  const [notes, setNotes] = useState(task.notes)
  const [totalDuration, setTotalDuration] = useState(task.totalDuration)
  const [startedAt, setStartedAt] = useState(task.startedAt)
  const [endedAt, setEndedAt] = useState(task.endedAt)
  const [isSaving, setIsSaving] = useState(false)
  const [copied, setCopied] = useState(false)

  const handleSave = async () => {
    setIsSaving(true)
    try {
      const response = await fetch(`/api/tasks/${task.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          notes,
          totalDuration,
          startedAt,
          endedAt,
        }),
      })

      if (!response.ok) throw new Error('Failed to update task')

      toast.success('Task updated successfully')
      setIsEditing(false)
      onUpdate()

      // Trigger Craft sync in background (don't wait)
      if (task.craftDocUrl) {
        fetch(`/api/tasks/${task.id}/sync-craft`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            updateMode: true, // Signal that this is an update, not a new completion
          }),
        }).then(syncResponse => {
          if (syncResponse.ok) {
            toast.success('Synced to Craft')
          } else {
            toast.error('Craft sync failed')
          }
        }).catch(() => {
          toast.error('Craft sync failed')
        })
      }
    } catch (error) {
      toast.error('Failed to update task: ' + (error instanceof Error ? error.message : String(error)))
    } finally {
      setIsSaving(false)
    }
  }

  const toDateTimeLocal = (dateStr: string) => {
    const date = new Date(dateStr)
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
  }

  const handleCopyNotes = () => {
    navigator.clipboard.writeText(task.notes)
    setCopied(true)
    toast.success('Notes copied to clipboard')
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="border rounded-lg p-4 bg-slate-50 dark:bg-slate-800 dark:border-slate-700">
      <div className="flex items-start justify-between gap-3 mb-2">
        <Tooltip>
          <TooltipTrigger asChild>
            <h3
              className="font-medium text-base break-words line-clamp-2 flex-1 min-w-0 cursor-help focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 rounded-sm"
              tabIndex={0}
            >
              {task.title}
            </h3>
          </TooltipTrigger>
          {task.title.length > 60 && (
            <TooltipContent side="top" className="max-w-md">
              <p>{task.title}</p>
            </TooltipContent>
          )}
        </Tooltip>
        <div className="flex items-center gap-2 flex-shrink-0">
          {task.craftDocUrl && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.open(task.craftDocUrl, '_blank')}
            >
              <ExternalLink className="w-4 h-4 mr-1" />
              Craft
            </Button>
          )}
          {!readOnly && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsEditing(!isEditing)}
                disabled={isSaving}
              >
                {isEditing ? 'Cancel' : 'Edit'}
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={onDelete}
                aria-label="Delete Task"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </>
          )}
        </div>
      </div>

      {isEditing ? (
        <div className="space-y-3">
          <div>
            <label htmlFor={`task-title-${task.id}`} className="text-sm text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Type className="w-3 h-3" />
              Title
            </label>
            <input
              id={`task-title-${task.id}`}
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full mt-1 p-2 border rounded text-sm dark:bg-slate-900 dark:border-slate-700"
              maxLength={100}
            />
            <p className="text-xs text-slate-400 mt-1">{title.length}/100 characters</p>
          </div>
          <div>
            <label htmlFor={`task-notes-${task.id}`} className="text-sm text-slate-500 dark:text-slate-400">Notes</label>
            <textarea
              id={`task-notes-${task.id}`}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full mt-1 p-2 border rounded text-sm dark:bg-slate-900 dark:border-slate-700"
              rows={3}
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label htmlFor={`task-duration-${task.id}`} className="text-sm text-slate-500 dark:text-slate-400">Duration (sec)</label>
              <input
                id={`task-duration-${task.id}`}
                type="number"
                value={totalDuration}
                onChange={(e) => setTotalDuration(Number(e.target.value))}
                className="w-full mt-1 p-2 border rounded text-sm dark:bg-slate-900 dark:border-slate-700"
              />
            </div>
            <div>
              <label htmlFor={`task-start-${task.id}`} className="text-sm text-slate-500 dark:text-slate-400">Start Time</label>
              <input
                id={`task-start-${task.id}`}
                type="datetime-local"
                value={toDateTimeLocal(startedAt)}
                onChange={(e) => setStartedAt(new Date(e.target.value).toISOString())}
                className="w-full mt-1 p-2 border rounded text-sm dark:bg-slate-900 dark:border-slate-700"
              />
            </div>
            <div>
              <label htmlFor={`task-end-${task.id}`} className="text-sm text-slate-500 dark:text-slate-400">End Time</label>
              <input
                id={`task-end-${task.id}`}
                type="datetime-local"
                value={toDateTimeLocal(endedAt)}
                onChange={(e) => setEndedAt(new Date(e.target.value).toISOString())}
                className="w-full mt-1 p-2 border rounded text-sm dark:bg-slate-900 dark:border-slate-700"
              />
            </div>
          </div>
          <Button size="sm" onClick={handleSave} disabled={isSaving}>
            <Save className="w-4 h-4 mr-1" />
            {isSaving ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      ) : (
        <div className="space-y-2 text-sm">
          {task.user && (
            <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
              <User className="w-3.5 h-3.5" />
              <span className="font-medium">{task.user.username}</span>
            </div>
          )}
          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
            <Clock className="w-4 h-4" />
            <span>
              {formatTime(new Date(task.startedAt))} - {formatTime(new Date(task.endedAt))}
            </span>
            <span className="text-slate-400">({formatDuration(task.totalDuration)})</span>
          </div>
          {task.notes && (
            <div className="flex items-start gap-2 text-slate-600 dark:text-slate-400 group">
              <FileText className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <p className="whitespace-pre-wrap flex-1">{task.notes}</p>
              <button
                onClick={handleCopyNotes}
                className="p-1.5 opacity-0 group-hover:opacity-100 focus:opacity-100 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-all rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 flex-shrink-0"
                aria-label="Copy notes to clipboard"
                title="Copy notes"
              >
                {copied ? <CheckCheck className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
