'use client'

import { useEffect, useMemo, useState, useCallback } from 'react'
import {
  DndContext,
  DragOverlay,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  useDroppable,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { toast } from 'sonner'
import {
  Plus,
  Clock,
  MoreHorizontal,
  ArrowLeft,
  ArrowRight,
  Play,
  Calendar,
  User,
  Trash2,
  Merge,
  GripVertical,
  AlertCircle,
  X,
} from 'lucide-react'
import { useTimeZone } from '@/hooks/use-timezone'
import {
  formatDeadline,
  isDeadlineOverdue,
  utcToDateTimeLocal,
  dateTimeLocalToUtc,
} from '@/lib/timezone'
import { formatDuration } from '@/lib/time-utils'
import { cn } from '@/lib/utils'

type KanbanStatus = 'TODO' | 'IN_PROGRESS' | 'DONE'

interface TimeEntry {
  id: string
  title: string
  startedAt: string
  endedAt: string | null
  totalDuration: number
  currentDuration?: number
  isRunning: boolean
  status: 'ACTIVE' | 'COMPLETED' | 'ARCHIVED'
}

interface KanbanUser {
  id: string
  username: string
}

export interface KanbanTask {
  id: string
  projectId: string
  title: string
  description: string
  status: KanbanStatus
  deadlineAt: string | null
  assigneeId: string | null
  assignee: KanbanUser | null
  createdBy: KanbanUser
  timeEntries: TimeEntry[]
  createdAt: string
  updatedAt: string
}

interface KanbanBoardProps {
  projectId: string
  projectName?: string
  projectColor?: string
  members: KanbanUser[]
  onTaskStarted?: () => void
}

const COLUMNS: { id: KanbanStatus; label: string; color: string }[] = [
  { id: 'TODO', label: 'To Do', color: '#64748b' },
  { id: 'IN_PROGRESS', label: 'In Progress', color: '#0ea5e9' },
  { id: 'DONE', label: 'Done', color: '#22c55e' },
]

function nextStatus(status: KanbanStatus): KanbanStatus | null {
  if (status === 'TODO') return 'IN_PROGRESS'
  if (status === 'IN_PROGRESS') return 'DONE'
  return null
}

function prevStatus(status: KanbanStatus): KanbanStatus | null {
  if (status === 'DONE') return 'IN_PROGRESS'
  if (status === 'IN_PROGRESS') return 'TODO'
  return null
}

export function KanbanBoard({ projectId, members, onTaskStarted }: KanbanBoardProps) {
  const timeZone = useTimeZone()
  const [tasks, setTasks] = useState<KanbanTask[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [createStatus, setCreateStatus] = useState<KanbanStatus>('TODO')
  const [selectedTask, setSelectedTask] = useState<KanbanTask | null>(null)
  const [mergeTask, setMergeTask] = useState<KanbanTask | null>(null)
  const [moveEntry, setMoveEntry] = useState<TimeEntry | null>(null)

  const fetchTasks = useCallback(async () => {
    try {
      const response = await fetch(`/api/projects/${projectId}/kanban`)
      if (!response.ok) throw new Error('Failed to fetch kanban tasks')
      const data = await response.json()
      setTasks(data.tasks)
    } catch {
      toast.error('Failed to load kanban board')
    } finally {
      setIsLoading(false)
    }
  }, [projectId])

  useEffect(() => {
    fetchTasks()
  }, [fetchTasks])

  // Live duration updates every second
  useEffect(() => {
    const interval = setInterval(() => {
      setTasks((prev) =>
        prev.map((task) => ({
          ...task,
          timeEntries: task.timeEntries.map((entry) =>
            entry.isRunning
              ? { ...entry, currentDuration: (entry.currentDuration ?? entry.totalDuration) + 1 }
              : entry
          ),
        }))
      )
    }, 1000)
    return () => clearInterval(interval)
  }, [])

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const tasksByColumn = useMemo(() => {
    const map: Record<KanbanStatus, KanbanTask[]> = {
      TODO: [],
      IN_PROGRESS: [],
      DONE: [],
    }
    for (const task of tasks) {
      map[task.status].push(task)
    }
    return map
  }, [tasks])

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string)
  }

  const handleDragEnd = async (event: DragEndEvent) => {
    setActiveId(null)
    const { active, over } = event
    if (!over) return

    const taskId = active.id as string
    const overId = over.id as string

    // Find which column the drop target belongs to
    const newStatus = COLUMNS.find((c) => c.id === overId)?.id
    if (!newStatus) return

    const task = tasks.find((t) => t.id === taskId)
    if (!task || task.status === newStatus) return

    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, status: newStatus } : t))
    )

    try {
      const response = await fetch(`/api/kanban/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      })
      if (!response.ok) throw new Error('Failed to update status')
    } catch {
      toast.error('Failed to move task')
      fetchTasks()
    }
  }

  const moveTask = async (task: KanbanTask, direction: 'left' | 'right') => {
    const target = direction === 'left' ? prevStatus(task.status) : nextStatus(task.status)
    if (!target) return

    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status: target } : t)))

    try {
      const response = await fetch(`/api/kanban/${task.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: target }),
      })
      if (!response.ok) throw new Error('Failed to update status')
    } catch {
      toast.error('Failed to move task')
      fetchTasks()
    }
  }

  const handleStartWork = async (task: KanbanTask) => {
    try {
      const response = await fetch(`/api/kanban/${task.id}/start`, { method: 'POST' })
      if (!response.ok) throw new Error('Failed to start task')
      toast.success('Started working')
      fetchTasks()
      onTaskStarted?.()
    } catch {
      toast.error('Failed to start task')
    }
  }

  const handleDeleteTask = async (task: KanbanTask) => {
    if (!confirm('Delete this kanban task? Time entries will remain unlinked.')) return
    try {
      const response = await fetch(`/api/kanban/${task.id}`, { method: 'DELETE' })
      if (!response.ok) throw new Error('Failed to delete')
      toast.success('Task deleted')
      fetchTasks()
      setSelectedTask(null)
    } catch {
      toast.error('Failed to delete task')
    }
  }

  const handleMerge = async (targetTaskId: string, title: string) => {
    if (!mergeTask) return
    try {
      const response = await fetch(`/api/kanban/${mergeTask.id}/merge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetTaskId, title }),
      })
      if (!response.ok) throw new Error('Failed to merge')
      toast.success('Tasks merged')
      setMergeTask(null)
      setSelectedTask(null)
      fetchTasks()
    } catch {
      toast.error('Failed to merge tasks')
    }
  }

  const handleMoveTimeEntry = async (entryId: string, targetTaskId: string) => {
    try {
      const response = await fetch(`/api/time-entries/${entryId}/move`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetKanbanTaskId: targetTaskId }),
      })
      if (!response.ok) throw new Error('Failed to move time entry')
      toast.success('Time entry moved')
      setMoveEntry(null)
      fetchTasks()
      if (selectedTask) {
        const refreshed = await fetch(`/api/kanban/${selectedTask.id}`)
        const data = await refreshed.json()
        setSelectedTask(data.task)
      }
    } catch {
      toast.error('Failed to move time entry')
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-lg">Loading board...</div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Kanban Board</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Drag cards or use arrows to move them. Click a card to edit details.
          </p>
        </div>
        <Button size="sm" onClick={() => { setCreateStatus('TODO'); setIsCreateOpen(true) }}>
          <Plus className="w-4 h-4 mr-2" />
          Add Task
        </Button>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
          {COLUMNS.map((column) => (
            <KanbanColumn
              key={column.id}
              column={column}
              tasks={tasksByColumn[column.id]}
              onMoveTask={moveTask}
              onStartWork={handleStartWork}
              onOpenTask={setSelectedTask}
              onAddTask={() => { setCreateStatus(column.id); setIsCreateOpen(true) }}
              timeZone={timeZone}
            />
          ))}
        </div>
        <DragOverlay>
          {activeId ? (
            <KanbanCardOverlay
              task={tasks.find((t) => t.id === activeId)!}
              timeZone={timeZone}
            />
          ) : null}
        </DragOverlay>
      </DndContext>

      <CreateTaskDialog
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        projectId={projectId}
        status={createStatus}
        members={members}
        onCreated={fetchTasks}
      />

      {selectedTask && (
        <TaskDetailDialog
          task={selectedTask}
          members={members}
          allTasks={tasks}
          timeZone={timeZone}
          onClose={() => setSelectedTask(null)}
          onUpdated={fetchTasks}
          onStartWork={handleStartWork}
          onDelete={() => handleDeleteTask(selectedTask)}
          onMerge={() => setMergeTask(selectedTask)}
          onMoveEntry={setMoveEntry}
        />
      )}

      {mergeTask && (
        <MergeDialog
          source={mergeTask}
          targets={tasks.filter((t) => t.id !== mergeTask.id)}
          onClose={() => setMergeTask(null)}
          onConfirm={handleMerge}
        />
      )}

      {moveEntry && (
        <MoveTimeEntryDialog
          entry={moveEntry}
          tasks={tasks}
          onClose={() => setMoveEntry(null)}
          onMove={(taskId) => handleMoveTimeEntry(moveEntry.id, taskId)}
        />
      )}
    </div>
  )
}

function KanbanColumn({
  column,
  tasks,
  onMoveTask,
  onStartWork,
  onOpenTask,
  onAddTask,
  timeZone,
}: {
  column: (typeof COLUMNS)[0]
  tasks: KanbanTask[]
  onMoveTask: (task: KanbanTask, direction: 'left' | 'right') => void
  onStartWork: (task: KanbanTask) => void
  onOpenTask: (task: KanbanTask) => void
  onAddTask: () => void
  timeZone: string
}) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id, data: { type: 'Column' } })

  return (
    <Card
      ref={setNodeRef}
      className={cn(
        'bg-slate-50/50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 transition-colors',
        isOver && 'ring-2 ring-sky-500/30 border-sky-500/50'
      )}
    >
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: column.color }} />
            {column.label}
            <span className="text-xs font-normal text-slate-500 dark:text-slate-400 px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded-full">
              {tasks.length}
            </span>
          </CardTitle>
          <Tooltip delayDuration={300}>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onAddTask} aria-label={`Add task to ${column.label}`}>
                <Plus className="w-4 h-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">Add task to {column.label}</TooltipContent>
          </Tooltip>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 min-h-[120px]">
        <SortableContext
          items={tasks.map((t) => t.id)}
          strategy={verticalListSortingStrategy}
        >
          {tasks.map((task) => (
            <SortableKanbanCard
              key={task.id}
              task={task}
              onMove={onMoveTask}
              onStartWork={onStartWork}
              onOpen={onOpenTask}
              timeZone={timeZone}
            />
          ))}
        </SortableContext>
      </CardContent>
    </Card>
  )
}

function SortableKanbanCard({
  task,
  onMove,
  onStartWork,
  onOpen,
  timeZone,
}: {
  task: KanbanTask
  onMove: (task: KanbanTask, direction: 'left' | 'right') => void
  onStartWork: (task: KanbanTask) => void
  onOpen: (task: KanbanTask) => void
  timeZone: string
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id, data: { type: 'Task', task } })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  }

  const totalTime = task.timeEntries.reduce(
    (sum, e) => sum + (e.currentDuration ?? e.totalDuration),
    0
  )
  const isOverdue = task.deadlineAt && isDeadlineOverdue(task.deadlineAt)

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'group bg-white dark:bg-slate-950 border rounded-lg p-3 shadow-sm hover:shadow-md transition-all',
        isOverdue ? 'border-red-300 dark:border-red-900' : 'border-slate-200 dark:border-slate-800'
      )}
    >
      <div className="flex items-start gap-2">
        <button
          {...attributes}
          {...listeners}
          className="mt-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 cursor-grab active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 rounded"
          aria-label="Drag task"
        >
          <GripVertical className="w-4 h-4" />
        </button>
        <div className="flex-1 min-w-0">
          <button
            onClick={() => onOpen(task)}
            className="text-left w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 rounded"
          >
            <h3 className="font-medium text-sm line-clamp-2 break-words">{task.title}</h3>
          </button>
          {task.description && (
            <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-1 break-words">
              {task.description}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2 mt-2 text-xs text-slate-500 dark:text-slate-400">
            {totalTime > 0 && (
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {formatDuration(totalTime)}
              </span>
            )}
            {task.deadlineAt && (
              <span className={cn('flex items-center gap-1', isOverdue && 'text-red-500 font-medium')}>
                <Calendar className="w-3 h-3" />
                {formatDeadline(task.deadlineAt, timeZone)}
                {isOverdue && <AlertCircle className="w-3 h-3" />}
              </span>
            )}
            {task.assignee && (
              <span className="flex items-center gap-1">
                <User className="w-3 h-3" />
                {task.assignee.username}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between mt-3 pt-2 border-t dark:border-slate-800">
        <div className="flex items-center gap-1">
          <Tooltip delayDuration={300}>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => onMove(task, 'left')}
                disabled={task.status === 'TODO'}
                aria-label="Move left"
              >
                <ArrowLeft className="w-4 h-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">Move left</TooltipContent>
          </Tooltip>
          <Tooltip delayDuration={300}>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => onMove(task, 'right')}
                disabled={task.status === 'DONE'}
                aria-label="Move right"
              >
                <ArrowRight className="w-4 h-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">Move right</TooltipContent>
          </Tooltip>
        </div>
        <div className="flex items-center gap-1">
          <Tooltip delayDuration={300}>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-sky-500"
                onClick={() => onStartWork(task)}
                aria-label="Start working"
              >
                <Play className="w-4 h-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">Start working</TooltipContent>
          </Tooltip>
          <Tooltip delayDuration={300}>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => onOpen(task)}
                aria-label="Edit task"
              >
                <MoreHorizontal className="w-4 h-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">Edit task</TooltipContent>
          </Tooltip>
        </div>
      </div>
    </div>
  )
}

function KanbanCardOverlay({ task, timeZone }: { task: KanbanTask; timeZone: string }) {
  const totalTime = task.timeEntries.reduce(
    (sum, e) => sum + (e.currentDuration ?? e.totalDuration),
    0
  )
  const isOverdue = task.deadlineAt && isDeadlineOverdue(task.deadlineAt)

  return (
    <div className="bg-white dark:bg-slate-950 border rounded-lg p-3 shadow-lg w-72 opacity-90 rotate-2">
      <h3 className="font-medium text-sm line-clamp-2">{task.title}</h3>
      <div className="flex flex-wrap items-center gap-2 mt-2 text-xs text-slate-500 dark:text-slate-400">
        {totalTime > 0 && (
          <span className="flex items-center gap-1">
            <Clock className="w-3 h-3" />
            {formatDuration(totalTime)}
          </span>
        )}
        {task.deadlineAt && (
          <span className={cn('flex items-center gap-1', isOverdue && 'text-red-500')}>
            <Calendar className="w-3 h-3" />
            {formatDeadline(task.deadlineAt, timeZone)}
          </span>
        )}
      </div>
    </div>
  )
}

function CreateTaskDialog({
  open,
  onOpenChange,
  projectId,
  status,
  members,
  onCreated,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  projectId: string
  status: KanbanStatus
  members: KanbanUser[]
  onCreated: () => void
}) {
  const timeZone = useTimeZone()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [taskStatus, setTaskStatus] = useState<KanbanStatus>(status)
  const [deadline, setDeadline] = useState('')
  const [assigneeId, setAssigneeId] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    if (open) {
      setTitle('')
      setDescription('')
      setTaskStatus(status)
      setDeadline('')
      setAssigneeId('')
    }
  }, [open, status])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return

    setIsLoading(true)
    try {
      const body: Record<string, unknown> = {
        projectId,
        title: title.trim(),
        description,
        status: taskStatus,
      }
      if (deadline) body.deadlineAt = dateTimeLocalToUtc(deadline, timeZone)
      if (assigneeId) body.assigneeId = assigneeId

      const response = await fetch(`/api/projects/${projectId}/kanban`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!response.ok) throw new Error('Failed to create task')
      toast.success('Task created')
      onOpenChange(false)
      onCreated()
    } catch {
      toast.error('Failed to create task')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add Kanban Task</DialogTitle>
          <DialogDescription>Create a new task on the board.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="kt-title">Title</Label>
            <Input
              id="kt-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Task title"
              maxLength={100}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="kt-desc">Description</Label>
            <Textarea
              id="kt-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional description"
              rows={3}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="kt-status">Status</Label>
              <Select value={taskStatus} onValueChange={(v) => setTaskStatus(v as KanbanStatus)}>
                <SelectTrigger id="kt-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="TODO">To Do</SelectItem>
                  <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                  <SelectItem value="DONE">Done</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="kt-assignee">Assignee</Label>
              <Select value={assigneeId} onValueChange={setAssigneeId}>
                <SelectTrigger id="kt-assignee">
                  <SelectValue placeholder="Unassigned" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Unassigned</SelectItem>
                  {members.map((m) => (
                    <SelectItem key={m.id} value={m.id}>{m.username}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="kt-deadline">Deadline ({timeZone})</Label>
            <Input
              id="kt-deadline"
              type="datetime-local"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
            />
            <p className="text-xs text-slate-500">Optional. Stored in UTC.</p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isLoading}>
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading || !title.trim()}>
              {isLoading ? 'Creating...' : 'Create Task'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function TaskDetailDialog({
  task,
  members,
  allTasks,
  timeZone,
  onClose,
  onUpdated,
  onStartWork,
  onDelete,
  onMerge,
  onMoveEntry,
}: {
  task: KanbanTask
  members: KanbanUser[]
  allTasks: KanbanTask[]
  timeZone: string
  onClose: () => void
  onUpdated: () => void
  onStartWork: (task: KanbanTask) => void
  onDelete: () => void
  onMerge: () => void
  onMoveEntry: (entry: TimeEntry) => void
}) {
  const [title, setTitle] = useState(task.title)
  const [description, setDescription] = useState(task.description)
  const [status, setStatus] = useState<KanbanStatus>(task.status)
  const [deadline, setDeadline] = useState(utcToDateTimeLocal(task.deadlineAt, timeZone))
  const [assigneeId, setAssigneeId] = useState(task.assigneeId || '')
  const [isSaving, setIsSaving] = useState(false)
  const [isLoadingEntries, setIsLoadingEntries] = useState(false)

  useEffect(() => {
    setTitle(task.title)
    setDescription(task.description)
    setStatus(task.status)
    setDeadline(utcToDateTimeLocal(task.deadlineAt, timeZone))
    setAssigneeId(task.assigneeId || '')
  }, [task, timeZone])

  const handleSave = async () => {
    setIsSaving(true)
    try {
      const body: Record<string, unknown> = {
        title: title.trim(),
        description,
        status,
        assigneeId: assigneeId || null,
      }
      body.deadlineAt = deadline ? dateTimeLocalToUtc(deadline, timeZone) : null

      const response = await fetch(`/api/kanban/${task.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!response.ok) throw new Error('Failed to update')
      toast.success('Task updated')
      onUpdated()
    } catch {
      toast.error('Failed to update task')
    } finally {
      setIsSaving(false)
    }
  }

  const handleRefreshEntries = async () => {
    setIsLoadingEntries(true)
    try {
      const response = await fetch(`/api/kanban/${task.id}`)
      const data = await response.json()
      // We rely on onUpdated to refresh parent, but could update local state here if needed.
      onUpdated()
    } finally {
      setIsLoadingEntries(false)
    }
  }

  const totalTime = task.timeEntries.reduce(
    (sum, e) => sum + (e.currentDuration ?? e.totalDuration),
    0
  )

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-left break-words">{task.title}</DialogTitle>
          <DialogDescription className="text-left">
            Created by {task.createdBy.username}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="edit-title">Title</Label>
              <Input id="edit-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-status">Status</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as KanbanStatus)}>
                <SelectTrigger id="edit-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="TODO">To Do</SelectItem>
                  <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                  <SelectItem value="DONE">Done</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit-desc">Description</Label>
            <Textarea
              id="edit-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add a description..."
              rows={3}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="edit-deadline">Deadline ({timeZone})</Label>
              <Input
                id="edit-deadline"
                type="datetime-local"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-assignee">Assignee</Label>
              <Select value={assigneeId} onValueChange={setAssigneeId}>
                <SelectTrigger id="edit-assignee">
                  <SelectValue placeholder="Unassigned" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Unassigned</SelectItem>
                  {members.map((m) => (
                    <SelectItem key={m.id} value={m.id}>{m.username}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={() => onStartWork(task)}>
              <Play className="w-4 h-4 mr-2" />
              Start Work
            </Button>
            <Button size="sm" variant="outline" onClick={onMerge}>
              <Merge className="w-4 h-4 mr-2" />
              Merge
            </Button>
            <Button size="sm" variant="destructive" onClick={onDelete}>
              <Trash2 className="w-4 h-4 mr-2" />
              Delete
            </Button>
            <div className="flex-1" />
            <Button size="sm" onClick={handleSave} disabled={isSaving || !title.trim()}>
              {isSaving ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>

          <div className="border-t dark:border-slate-800 pt-4">
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-semibold text-sm">
                Time Entries ({task.timeEntries.length}) · {formatDuration(totalTime)}
              </h4>
            </div>
            {task.timeEntries.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">No time entries yet.</p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {task.timeEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-2 p-2 rounded-md bg-slate-50 dark:bg-slate-900 border dark:border-slate-800"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{entry.title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {new Date(entry.startedAt).toLocaleDateString()} · {formatDuration(entry.currentDuration ?? entry.totalDuration)}
                        {entry.isRunning && <span className="ml-2 text-green-500">● running</span>}
                      </p>
                    </div>
                    <DropdownMenu>
                      <Tooltip delayDuration={300}>
                        <DropdownMenuTrigger asChild>
                          <TooltipTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-7 w-7 flex-shrink-0" aria-label="Move time entry">
                              <MoreHorizontal className="w-4 h-4" />
                            </Button>
                          </TooltipTrigger>
                        </DropdownMenuTrigger>
                        <TooltipContent side="bottom">Move time entry</TooltipContent>
                      </Tooltip>
                      <DropdownMenuContent align="end" className="max-h-64 overflow-y-auto">
                        <DropdownMenuItem onClick={() => onMoveEntry(entry)}>
                          Move to another task
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function MergeDialog({
  source,
  targets,
  onClose,
  onConfirm,
}: {
  source: KanbanTask
  targets: KanbanTask[]
  onClose: () => void
  onConfirm: (targetTaskId: string, title: string) => void
}) {
  const [targetId, setTargetId] = useState('')
  const [title, setTitle] = useState(source.title)

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Merge Task</DialogTitle>
          <DialogDescription>
            Merge “{source.title}” into another task. All time entries will be moved.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Target task</Label>
            <Select value={targetId} onValueChange={setTargetId}>
              <SelectTrigger>
                <SelectValue placeholder="Select task" />
              </SelectTrigger>
              <SelectContent className="max-h-64">
                {targets.map((t) => (
                  <SelectItem key={t.id} value={t.id}>{t.title}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Merged title</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => onConfirm(targetId, title)} disabled={!targetId || !title.trim()}>
            Merge
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function MoveTimeEntryDialog({
  entry,
  tasks,
  onClose,
  onMove,
}: {
  entry: TimeEntry
  tasks: KanbanTask[]
  onClose: () => void
  onMove: (taskId: string) => void
}) {
  const [targetId, setTargetId] = useState('')

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Move Time Entry</DialogTitle>
          <DialogDescription>
            Move “{entry.title}” to another kanban task.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label>Target task</Label>
          <Select value={targetId} onValueChange={setTargetId}>
            <SelectTrigger>
              <SelectValue placeholder="Select task" />
            </SelectTrigger>
            <SelectContent className="max-h-64">
              {tasks.map((t) => (
                <SelectItem key={t.id} value={t.id}>{t.title}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => onMove(targetId)} disabled={!targetId}>
            Move
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
