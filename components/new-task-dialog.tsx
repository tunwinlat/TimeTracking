'use client'

import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { AlertCircle, Type, Sparkles, Folder } from 'lucide-react'
import { toast } from 'sonner'
import { Progress } from '@/components/ui/progress'

interface NewTaskDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onTaskCreated: () => void
  /** The project ID to assign tasks to. 'none' or undefined => no project. */
  projectId?: string | null
  projectName?: string | null
  projectColor?: string | null
}

const MAX_TITLE_LENGTH = 100
const RECOMMENDED_MAX = 50

// Quick suggestion templates for common task patterns
const TITLE_SUGGESTIONS = [
  { icon: '💻', template: 'Working on [project] - [feature]' },
  { icon: '📞', template: 'Meeting with [person/team]' },
  { icon: '📧', template: 'Email/Slack communication' },
  { icon: '🐛', template: 'Bug fix: [brief description]' },
  { icon: '📚', template: 'Research: [topic]' },
  { icon: '✍️', template: 'Documentation: [subject]' },
]

export function NewTaskDialog({ open, onOpenChange, onTaskCreated, projectId, projectName, projectColor }: NewTaskDialogProps) {
  const [title, setTitle] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const charCount = title.length
  const isOverLimit = charCount > MAX_TITLE_LENGTH
  const isNearLimit = charCount > RECOMMENDED_MAX && charCount <= MAX_TITLE_LENGTH
  const progressValue = Math.min((charCount / MAX_TITLE_LENGTH) * 100, 100)

  const getProgressColor = () => {
    if (isOverLimit) return 'bg-red-500'
    if (isNearLimit) return 'bg-amber-500'
    return 'bg-slate-500'
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    
    if (title.length > MAX_TITLE_LENGTH) {
      setError(`Task title must be ${MAX_TITLE_LENGTH} characters or less`)
      return
    }

    setError('')
    setIsLoading(true)
    try {
      const body: Record<string, unknown> = { title: title.trim() }
      // Attach project if one is selected (not 'none')
      if (projectId && projectId !== 'none') {
        body.projectId = projectId
      }
      const response = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      if (!response.ok) {
        const data = await response.json()
        if (response.status === 409) {
          setError(data.error || 'A task with this name already exists')
          return
        }
        throw new Error(data.error || 'Failed to create task')
      }

      toast.success('Task created successfully')
      setTitle('')
      setError('')
      onOpenChange(false)
      onTaskCreated()
    } catch (error) {
      toast.error('Failed to create task')
    } finally {
      setIsLoading(false)
    }
  }

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      setTitle('')
      setError('')
    }
    onOpenChange(open)
  }

  const applySuggestion = (template: string) => {
    setTitle(template)
    // Focus the input after applying suggestion
    setTimeout(() => {
      const input = document.getElementById('task-title') as HTMLInputElement
      if (input) {
        input.focus()
        // Select the first bracketed part
        const match = template.match(/\[.*?\]/)
        if (match) {
          const start = template.indexOf(match[0])
          input.setSelectionRange(start, start + match[0].length)
        }
      }
    }, 0)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-500" />
            Start New Task
          </DialogTitle>
          <DialogDescription>
            {projectName && projectId !== 'none'
              ? <span>New task under <span className="font-semibold" style={{ color: projectColor || '#6366f1' }}>{projectName}</span></span>
              : 'Give your task a clear, descriptive title to help you track your work.'
            }
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="py-4 space-y-4">
            {error && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <div>
              <div className="flex items-center justify-between mb-2">
                <Label htmlFor="task-title" className="flex items-center gap-2">
                  <Type className="w-4 h-4" />
                  Task Title
                </Label>
                <span className={cn(
                  'text-xs font-medium',
                  isOverLimit ? 'text-red-500' : isNearLimit ? 'text-amber-500' : 'text-slate-400'
                )}>
                  {charCount}/{MAX_TITLE_LENGTH}
                </span>
              </div>
              <Input
                id="task-title"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value)
                  setError('')
                }}
                placeholder="What are you working on?"
                className={cn(
                  'transition-colors',
                  isOverLimit && 'border-red-500 focus-visible:ring-red-500',
                  isNearLimit && 'border-amber-500 focus-visible:ring-amber-500'
                )}
                autoFocus
                maxLength={MAX_TITLE_LENGTH + 10} // Allow slight overflow but show error
              />
              <Progress 
                value={progressValue} 
                className="h-1 mt-2"
              />
              <p className="text-xs text-slate-500 mt-2">
                {isOverLimit 
                  ? `Title is too long. Please keep it under ${MAX_TITLE_LENGTH} characters.`
                  : isNearLimit
                    ? 'Title is getting long. Consider being more concise.'
                    : 'Tip: Use clear, specific titles like "Fix login bug" or "Design homepage mockup"'
                }
              </p>
            </div>

            {/* Quick Suggestions */}
            <div className="space-y-2">
              <Label id="quick-templates-label" className="text-xs text-slate-500 uppercase tracking-wider">Quick Templates</Label>
              <div role="group" aria-labelledby="quick-templates-label" className="flex flex-wrap gap-2">
                {TITLE_SUGGESTIONS.map((suggestion, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => applySuggestion(suggestion.template)}
                    aria-label={`Use template ${suggestion.template}`}
                    className="text-xs px-2 py-1 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                  >
                    <span className="mr-1">{suggestion.icon}</span>
                    {suggestion.template.split(' ')[0]}...
                  </button>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={isLoading}
            >
              Cancel
            </Button>
            {(!title.trim() || isLoading || isOverLimit) ? (
              <Tooltip delayDuration={300}>
                <TooltipTrigger asChild>
                  <span tabIndex={0} className="inline-block cursor-not-allowed">
                    <Button
                      type="submit"
                      disabled={true}
                      className="pointer-events-none w-full sm:w-auto"
                    >
                      {isLoading ? 'Creating...' : 'Start Task'}
                    </Button>
                  </span>
                </TooltipTrigger>
                <TooltipContent side="top">
                  <p>
                    {isLoading
                      ? 'Creating task...'
                      : isOverLimit
                        ? `Title is too long (max ${MAX_TITLE_LENGTH})`
                        : 'Task title is required'}
                  </p>
                </TooltipContent>
              </Tooltip>
            ) : (
              <Button
                type="submit"
                disabled={false}
              >
                Start Task
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// Helper for cn function since it's not imported
function cn(...classes: (string | boolean | undefined)[]) {
  return classes.filter(Boolean).join(' ')
}
