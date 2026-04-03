import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateSession } from '@/lib/auth'

// Get all completed tasks grouped by date
export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get('session-token')?.value
    if (!token) {
      return NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401 }
      )
    }

    const user = await validateSession(token)
    if (!user) {
      return NextResponse.json(
        { error: 'Invalid session' },
        { status: 401 }
      )
    }

    // Get timezone from query parameter (e.g., ?tz=America/Los_Angeles)
    const { searchParams } = new URL(request.url)
    const timeZone = searchParams.get('tz') || undefined

    // Get all completed tasks
    const tasks = await prisma.task.findMany({
      where: {
        userId: user.id,
        status: 'COMPLETED',
      },
      include: { project: { select: { id: true, name: true, color: true } } },
      orderBy: {
        endedAt: 'desc',
      },
    })

    // Group tasks by date (in user's timezone if provided, otherwise UTC)
    const groupedTasks: { [date: string]: typeof tasks } = {}
    
    // ⚡ Bolt Performance Optimization:
    // Instantiate Intl.DateTimeFormat ONCE outside the loop instead of recreating it for every task.
    // This reduces formatter instantiation overhead from O(n) to O(1), making it significantly faster for many tasks.
    let formatter: Intl.DateTimeFormat | null = null
    if (timeZone) {
      formatter = new Intl.DateTimeFormat('en-US', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        timeZone,
      })
    }

    for (const task of tasks) {
      const dateKey = getLocalDateKey(task.endedAt || task.startedAt, formatter)
      
      if (!groupedTasks[dateKey]) {
        groupedTasks[dateKey] = []
      }
      groupedTasks[dateKey].push(task)
    }

    // Convert to array format
    const result = Object.entries(groupedTasks).map(([date, tasks]) => ({
      date,
      completedAt: tasks[0].endedAt || tasks[0].startedAt,
      tasks,
    }))

    return NextResponse.json({ days: result })
  } catch (error) {
    console.error('Get completed tasks error:', error)
    return NextResponse.json(
      { error: 'Failed to get completed tasks' },
      { status: 500 }
    )
  }
}

// Get date key in YYYY-MM-DD format for a given date and timezone formatter
function getLocalDateKey(date: Date, formatter: Intl.DateTimeFormat | null): string {
  if (formatter) {
    // Format date in the user's timezone using the pre-instantiated formatter
    const parts = formatter.formatToParts(date)
    const year = parts.find(p => p.type === 'year')?.value
    const month = parts.find(p => p.type === 'month')?.value
    const day = parts.find(p => p.type === 'day')?.value
    return `${year}-${month}-${day}`
  }
  // Fallback to UTC date
  return date.toISOString().split('T')[0]
}
