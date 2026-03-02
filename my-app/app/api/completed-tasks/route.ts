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

    // Get all completed tasks
    const tasks = await prisma.task.findMany({
      where: {
        userId: user.id,
        status: 'COMPLETED',
      },
      orderBy: {
        endedAt: 'desc',
      },
    })

    // Group tasks by date
    const groupedTasks: { [date: string]: typeof tasks } = {}
    
    for (const task of tasks) {
      const dateKey = task.endedAt 
        ? task.endedAt.toISOString().split('T')[0]
        : task.startedAt.toISOString().split('T')[0]
      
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
