'use client'

import { useEffect, useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { ArrowLeft, Calendar, Clock, FileText, Save, ExternalLink, Trash2, FolderOpen, ChevronDown, ChevronUp, Filter, Type } from 'lucide-react'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { formatDate, formatDuration, formatTime } from '@/lib/time-utils'
import { toast } from 'sonner'

interface Task {
  id: string
  title: string
  notes: string
  startedAt: string
  endedAt: string
  totalDuration: number
  craftDocUrl?: string
  craftFolderId?: string
  project?: { id: string; name: string; color: string } | null
}

interface DayGroup {
  date: string
  completedAt: string
  tasks: Task[]
}

export default function HistoryPage() {
  const [days, setDays] = useState<DayGroup[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [expandedDay, setExpandedDay] = useState<string | null>(null)
  const [showFilters, setShowFilters] = useState(false)
  
  // Filter states
  const [yearFilter, setYearFilter] = useState('')
  const [monthFilter, setMonthFilter] = useState('')
  const [dateFilter, setDateFilter] = useState('')
  
  // Delete dialog states
  const [deleteTaskId, setDeleteTaskId] = useState<string | null>(null)
  const [deleteDate, setDeleteDate] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  
  const router = useRouter()

  useEffect(() => {
    fetchDays()
  }, [])

  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone

  const fetchDays = async () => {
    try {
      const response = await fetch(`/api/completed-tasks?tz=${encodeURIComponent(timeZone)}`)
      if (!response.ok) throw new Error('Failed to fetch completed tasks')
      const data = await response.json()
      // Sort by date descending (newest first)
      const sortedDays = data.days.sort((a: DayGroup, b: DayGroup) => 
        new Date(b.date).getTime() - new Date(a.date).getTime()
      )
      setDays(sortedDays)
    } catch (error) {
      toast.error('Failed to load history')
    } finally {
      setIsLoading(false)
    }
  }

  // Parse YYYY-MM-DD string to local date parts
  const parseLocalDate = (dateStr: string): { year: string; month: string; day: string } => {
    const [year, month, day] = dateStr.split('-')
    return { year, month, day }
  }

  // Format YYYY-MM-DD string to display format (e.g., "Mar 2, 2026")
  const formatLocalDate = (dateStr: string): string => {
    const { year, month, day } = parseLocalDate(dateStr)
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    const monthName = monthNames[parseInt(month, 10) - 1]
    return `${monthName} ${parseInt(day, 10)}, ${year}`
  }

  // Get unique years and months from data
  const { years, months } = useMemo(() => {
    const yearSet = new Set<string>()
    const monthSet = new Set<string>()
    
    days.forEach(day => {
      const { year, month } = parseLocalDate(day.date)
      yearSet.add(year)
      monthSet.add(month)
    })
    
    return {
      years: Array.from(yearSet).sort().reverse(),
      months: Array.from(monthSet).sort(),
    }
  }, [days])

  // Filter days
  const filteredDays = useMemo(() => {
    return days.filter(day => {
      const { year, month, day: dayStr } = parseLocalDate(day.date)
      
      if (yearFilter && year !== yearFilter) return false
      if (monthFilter && month !== monthFilter) return false
      if (dateFilter && dayStr !== dateFilter.padStart(2, '0')) return false
      
      return true
    })
  }, [days, yearFilter, monthFilter, dateFilter])

  const toggleDay = (date: string) => {
    setExpandedDay(expandedDay === date ? null : date)
  }

  const handleDeleteTask = async () => {
    if (!deleteTaskId) return
    
    setIsDeleting(true)
    try {
      const response = await fetch(`/api/completed-tasks/${deleteTaskId}`, {
        method: 'DELETE',
      })
      
      if (!response.ok) throw new Error('Failed to delete task')
      
      toast.success('Task deleted successfully')
      setDeleteTaskId(null)
      await fetchDays()
    } catch (error) {
      toast.error('Failed to delete task')
    } finally {
      setIsDeleting(false)
    }
  }

  const handleDeleteDate = async () => {
    if (!deleteDate) return
    
    setIsDeleting(true)
    try {
      const response = await fetch(`/api/completed-dates/${deleteDate}?tz=${encodeURIComponent(timeZone)}`, {
        method: 'DELETE',
      })
      
      if (!response.ok) throw new Error('Failed to delete date')
      
      const data = await response.json()
      toast.success(`Deleted ${data.deletedCount} tasks`)
      setDeleteDate(null)
      setExpandedDay(null)
      await fetchDays()
    } catch (error) {
      toast.error('Failed to delete date')
    } finally {
      setIsDeleting(false)
    }
  }

  const openCraftFolder = (folderId?: string) => {
    if (!folderId) {
      toast.error('No Craft folder linked')
      return
    }
    // Craft folder URLs are typically craftdocs://open?spaceId=...&folderId=...
    // For web, we might need to construct a different URL
    toast.info('Opening Craft folder...')
  }

  const clearFilters = () => {
    setYearFilter('')
    setMonthFilter('')
    setDateFilter('')
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="text-lg">Loading...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Header */}
      <header className="bg-white dark:bg-slate-900 border-b dark:border-slate-800 px-4 py-3 flex items-center gap-4">
        <Button variant="outline" size="sm" onClick={() => router.push('/')}>
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </Button>
        <h1 className="text-xl font-bold">History</h1>
        <div className="flex-1" />
        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowFilters(!showFilters)}
        >
          <Filter className="w-4 h-4 mr-2" />
          Filter
          {showFilters ? <ChevronUp className="w-4 h-4 ml-2" /> : <ChevronDown className="w-4 h-4 ml-2" />}
        </Button>
      </header>

      {/* Filters */}
      {showFilters && (
        <div className="bg-white dark:bg-slate-900 border-b dark:border-slate-800 px-4 py-4">
          <div className="max-w-4xl mx-auto flex flex-wrap items-end gap-4">
            <div className="w-32">
              <Label className="text-xs">Year</Label>
              <Select value={yearFilter} onValueChange={setYearFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="All" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All Years</SelectItem>
                  {years.map(year => (
                    <SelectItem key={year} value={year}>{year}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="w-32">
              <Label className="text-xs">Month</Label>
              <Select value={monthFilter} onValueChange={setMonthFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="All" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All Months</SelectItem>
                  {months.map(month => (
                    <SelectItem key={month} value={month}>
                      {new Date(2000, parseInt(month) - 1).toLocaleString('default', { month: 'long' })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="w-24">
              <Label className="text-xs">Day</Label>
              <Input
                type="number"
                min="1"
                max="31"
                placeholder="All"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
              />
            </div>
            <Button variant="outline" size="sm" onClick={clearFilters}>
              Clear
            </Button>
          </div>
        </div>
      )}

      {/* Content */}
      <main className="p-4 max-w-4xl mx-auto">
        {filteredDays.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-slate-500 dark:text-slate-400">
              {days.length === 0 ? 'No completed tasks yet.' : 'No tasks match the selected filters.'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredDays.map((day) => (
              <Card key={day.date} className="overflow-hidden">
                <CardHeader
                  className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                  onClick={() => toggleDay(day.date)}
                >
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <Calendar className="w-5 h-5 text-slate-400" />
                      {formatLocalDate(day.date)}
                    </CardTitle>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-slate-500 dark:text-slate-400">
                        {day.tasks.length} task{day.tasks.length !== 1 ? 's' : ''}
                      </span>
                      {expandedDay === day.date ? (
                        <ChevronUp className="w-5 h-5 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-5 h-5 text-slate-400" />
                      )}
                    </div>
                  </div>
                </CardHeader>
                
                {expandedDay === day.date && (
                  <CardContent className="border-t dark:border-slate-800">
                    {/* Day actions */}
                    <div className="flex items-center justify-end gap-2 py-2 border-b dark:border-slate-800 mb-4">
                      {day.tasks[0]?.craftFolderId && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openCraftFolder(day.tasks[0].craftFolderId)}
                        >
                          <FolderOpen className="w-4 h-4 mr-1" />
                          Open Craft Folder
                        </Button>
                      )}
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => setDeleteDate(day.date)}
                      >
                        <Trash2 className="w-4 h-4 mr-1" />
                        Delete Date
                      </Button>
                    </div>
                    
                    <div className="space-y-4">
                      {day.tasks.map((task) => (
                        <TaskDetail 
                          key={task.id} 
                          task={task} 
                          onUpdate={fetchDays}
                          onDelete={() => setDeleteTaskId(task.id)}
                        />
                      ))}
                    </div>
                  </CardContent>
                )}
              </Card>
            ))}
          </div>
        )}
      </main>

      {/* Delete Task Dialog */}
      <Dialog open={!!deleteTaskId} onOpenChange={() => setDeleteTaskId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Task</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this task? This will also delete it from Craft if synced.
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTaskId(null)} disabled={isDeleting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteTask} disabled={isDeleting}>
              {isDeleting ? 'Deleting...' : 'Delete Task'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Date Dialog */}
      <Dialog open={!!deleteDate} onOpenChange={() => setDeleteDate(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Date</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete all tasks for {deleteDate ? formatLocalDate(deleteDate) : ''}? 
              This will also delete the folder from Craft if synced.
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDate(null)} disabled={isDeleting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteDate} disabled={isDeleting}>
              {isDeleting ? 'Deleting...' : 'Delete All Tasks'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function TaskDetail({ task, onUpdate, onDelete }: { task: Task; onUpdate: () => void; onDelete: () => void }) {
  const [isEditing, setIsEditing] = useState(false)
  const [title, setTitle] = useState(task.title)
  const [notes, setNotes] = useState(task.notes)
  const [totalDuration, setTotalDuration] = useState(task.totalDuration)
  const [startedAt, setStartedAt] = useState(task.startedAt)
  const [endedAt, setEndedAt] = useState(task.endedAt)
  const [isSaving, setIsSaving] = useState(false)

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
      toast.error('Failed to update task')
    } finally {
      setIsSaving(false)
    }
  }

  const toDateTimeLocal = (dateStr: string) => {
    const date = new Date(dateStr)
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
  }

  return (
    <div className="border rounded-lg p-4 bg-slate-50 dark:bg-slate-800 dark:border-slate-700">
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="flex-1 min-w-0">
          {task.project && (
            <div className="flex items-center gap-1 mb-1">
              <span
                className="w-2 h-2 rounded-full flex-shrink-0"
                style={{ backgroundColor: task.project.color }}
              />
              <span className="text-xs font-medium" style={{ color: task.project.color }}>
                {task.project.name}
              </span>
            </div>
          )}
          <Tooltip>
            <TooltipTrigger asChild>
              <h3 className="font-medium text-base break-words line-clamp-2 flex-1 min-w-0 cursor-help">
                {task.title}
              </h3>
            </TooltipTrigger>
            {task.title.length > 60 && (
              <TooltipContent side="top" className="max-w-md">
                <p>{task.title}</p>
              </TooltipContent>
            )}
          </Tooltip>
        </div>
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
        </div>
      </div>

      {isEditing ? (
        <div className="space-y-3">
          <div>
            <label className="text-sm text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Type className="w-3 h-3" />
              Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full mt-1 p-2 border rounded text-sm dark:bg-slate-900 dark:border-slate-700"
              maxLength={100}
            />
            <p className="text-xs text-slate-400 mt-1">{title.length}/100 characters</p>
          </div>
          <div>
            <label className="text-sm text-slate-500 dark:text-slate-400">Notes</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full mt-1 p-2 border rounded text-sm dark:bg-slate-900 dark:border-slate-700"
              rows={3}
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-sm text-slate-500 dark:text-slate-400">Duration (sec)</label>
              <input
                type="number"
                value={totalDuration}
                onChange={(e) => setTotalDuration(Number(e.target.value))}
                className="w-full mt-1 p-2 border rounded text-sm dark:bg-slate-900 dark:border-slate-700"
              />
            </div>
            <div>
              <label className="text-sm text-slate-500 dark:text-slate-400">Start Time</label>
              <input
                type="datetime-local"
                value={toDateTimeLocal(startedAt)}
                onChange={(e) => setStartedAt(new Date(e.target.value).toISOString())}
                className="w-full mt-1 p-2 border rounded text-sm dark:bg-slate-900 dark:border-slate-700"
              />
            </div>
            <div>
              <label className="text-sm text-slate-500 dark:text-slate-400">End Time</label>
              <input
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
          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
            <Clock className="w-4 h-4" />
            <span>
              {formatTime(new Date(task.startedAt))} - {formatTime(new Date(task.endedAt))}
            </span>
            <span className="text-slate-400">({formatDuration(task.totalDuration)})</span>
          </div>
          {task.notes && (
            <div className="flex items-start gap-2 text-slate-600 dark:text-slate-400">
              <FileText className="w-4 h-4 mt-0.5" />
              <p className="whitespace-pre-wrap">{task.notes}</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
