import { NextRequest, NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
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
    const allUsers = user.isAdmin && searchParams.get('all') === 'true'
    const userIdFilter = allUsers ? searchParams.get('userId') || undefined : undefined

    // Build query filters
    const where: Prisma.TaskWhereInput = {
      status: 'COMPLETED',
    }

    if (!allUsers) {
      where.userId = user.id
    } else if (userIdFilter) {
      where.userId = userIdFilter
    }

    // Build include dynamically
    const include: Prisma.TaskInclude = {
      project: { select: { id: true, name: true, color: true } },
    }

    if (allUsers) {
      include.user = { select: { id: true, username: true } }
    }

    // Get completed tasks
    const tasks = await prisma.task.findMany({
      where,
      include,
      orderBy: {
        endedAt: 'desc',
      },
    })

    // Group tasks by date (in user's timezone if provided, otherwise UTC)
    const groupedTasks: { [date: string]: typeof tasks } = {}
    
    // ⚡ Bolt: Cache DateTimeFormat instantiation outside the loop for performance
    // Using 'en-CA' locale natively outputs 'YYYY-MM-DD' without expensive formatToParts parsing
    const formatter = timeZone ? new Intl.DateTimeFormat('en-CA', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      timeZone,
    }) : undefined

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

// Get date key in YYYY-MM-DD format for a given date and timezone
function getLocalDateKey(date: Date, formatter?: Intl.DateTimeFormat): string {
  if (formatter) {
    // Format date in the user's timezone using pre-instantiated formatter
    return formatter.format(date)
  }
  // Fallback to UTC date
  return date.toISOString().split('T')[0]
}
