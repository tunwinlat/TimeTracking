'use client'

import { useState, useMemo, useCallback, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/auth-provider'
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
import { ArrowLeft, Calendar, Trash2, FolderOpen, ChevronDown, ChevronUp, Filter } from 'lucide-react'
import { toast } from 'sonner'
import { TaskDetail, Task } from '@/components/task-detail'

interface HistoryTask extends Task {
  user?: { id: string; username: string }
}

interface DayGroup {
  date: string
  completedAt: string
  tasks: HistoryTask[]
}

export default function HistoryPage() {
  const { user } = useAuth()
  const [days, setDays] = useState<DayGroup[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [expandedDay, setExpandedDay] = useState<string | null>(null)
  const [showFilters, setShowFilters] = useState(false)
  const [users, setUsers] = useState<{ id: string; username: string }[]>([])

  // Filter states
  const [yearFilter, setYearFilter] = useState('')
  const [monthFilter, setMonthFilter] = useState('')
  const [dateFilter, setDateFilter] = useState('')
  const [scope, setScope] = useState('me') // 'me' | 'all' | userId (admin only)
  
  // Delete dialog states
  const [deleteTaskId, setDeleteTaskId] = useState<string | null>(null)
  const [deleteDate, setDeleteDate] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  
  const router = useRouter()
  const isAdmin = user?.isAdmin ?? false

  const timeZone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone, [])

  const fetchDays = useCallback(async () => {
    try {
      const params = new URLSearchParams({ tz: timeZone })
      if (isAdmin && scope !== 'me') {
        params.set('all', 'true')
        if (scope !== 'all') {
          params.set('userId', scope)
        }
      }

      const response = await fetch(`/api/completed-tasks?${params.toString()}`)
      if (!response.ok) throw new Error('Failed to fetch completed tasks')
      const data = await response.json()
      // Sort by date descending (newest first)
      // ⚡ Bolt Performance Optimization:
      // Replace expensive Date instantiations with standard string comparison.
      // Since `date` is in ISO format (YYYY-MM-DD), descending string comparison is chronologically accurate
      // and significantly faster than allocating new Date objects or using `localeCompare`.
      const sortedDays = data.days.sort((a: DayGroup, b: DayGroup) => 
        a.date < b.date ? 1 : a.date > b.date ? -1 : 0
      )
      setDays(sortedDays)
    } catch (error) {
      toast.error('Failed to load history: ' + (error instanceof Error ? error.message : String(error)))
    } finally {
      setIsLoading(false)
    }
  }, [timeZone, scope, isAdmin])

  const fetchUsers = useCallback(async () => {
    if (!isAdmin) return
    try {
      const response = await fetch('/api/admin/users')
      if (!response.ok) throw new Error('Failed to fetch users')
      const data = await response.json()
      setUsers(data.users ?? [])
    } catch {
      // silently fail — history still works without the user list
    }
  }, [isAdmin])

  useEffect(() => {
    fetchDays()
    fetchUsers()
  }, [fetchDays, fetchUsers])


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
      toast.error('Failed to delete task: ' + (error instanceof Error ? error.message : String(error)))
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
      toast.error('Failed to delete date: ' + (error instanceof Error ? error.message : String(error)))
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
    setScope('me')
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
            {isAdmin && (
              <div className="w-40">
                <Label className="text-xs">User</Label>
                <Select value={scope} onValueChange={setScope}>
                  <SelectTrigger>
                    <SelectValue placeholder="Me" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="me">Me</SelectItem>
                    <SelectItem value="all">All Users</SelectItem>
                    {users.map((u) => (
                      <SelectItem key={u.id} value={u.id}>{u.username}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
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
                  role="button"
                  tabIndex={0}
                  aria-expanded={expandedDay === day.date}
                  className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  onClick={() => toggleDay(day.date)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      toggleDay(day.date)
                    }
                  }}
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
                      {scope === 'me' && (
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => setDeleteDate(day.date)}
                        >
                          <Trash2 className="w-4 h-4 mr-1" />
                          Delete Date
                        </Button>
                      )}
                    </div>

                    <div className="space-y-4">
                      {day.tasks.map((task) => (
                        <TaskDetail
                          key={task.id}
                          task={task}
                          onUpdate={fetchDays}
                          onDelete={() => setDeleteTaskId(task.id)}
                          readOnly={task.user ? task.user.id !== user?.id : false}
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

