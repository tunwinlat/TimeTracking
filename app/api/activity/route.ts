import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateSession } from '@/lib/auth'

// Middleware to check if user is admin
async function requireAdmin(request: NextRequest) {
  const token = request.cookies.get('session-token')?.value
  if (!token) {
    return { error: 'Not authenticated', status: 401 }
  }

  const user = await validateSession(token)
  if (!user) {
    return { error: 'Invalid session', status: 401 }
  }

  if (!user.isAdmin) {
    return { error: 'Admin access required', status: 403 }
  }

  return { user }
}

// Get all active tasks across users (admin only)
export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request)
  if ('error' in auth) {
    return NextResponse.json(
      { error: auth.error },
      { status: auth.status }
    )
  }

  try {
    const tasks = await prisma.task.findMany({
      where: {
        status: 'ACTIVE',
      },
      include: {
        project: {
          select: {
            id: true,
            name: true,
            color: true,
          },
        },
        user: {
          select: {
            id: true,
            username: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    })

    const now = new Date()
    const tasksWithDuration = tasks.map((task) => {
      let currentDuration = task.totalDuration
      if (task.isRunning && task.lastResumedAt) {
        currentDuration += Math.floor(
          (now.getTime() - task.lastResumedAt.getTime()) / 1000
        )
      }

      return {
        ...task,
        currentDuration,
      }
    })

    return NextResponse.json({ tasks: tasksWithDuration })
  } catch (error) {
    console.error('Get activity error:', error)
    return NextResponse.json(
      { error: 'Failed to get activity' },
      { status: 500 }
    )
  }
}
