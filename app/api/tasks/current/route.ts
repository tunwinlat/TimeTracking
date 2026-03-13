import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateSession } from '@/lib/auth'

// Get current active task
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

    const task = await prisma.task.findFirst({
      where: {
        userId: user.id,
        status: 'ACTIVE',
        isCurrent: true,
      },
      include: { project: { select: { id: true, name: true, color: true } } },
    })

    if (!task) {
      return NextResponse.json({ task: null })
    }

    // Calculate current duration if running
    let currentDuration = task.totalDuration
    if (task.isRunning && task.lastResumedAt) {
      const now = new Date()
      const additionalSeconds = Math.floor(
        (now.getTime() - task.lastResumedAt.getTime()) / 1000
      )
      currentDuration += additionalSeconds
    }

    return NextResponse.json({
      task: {
        ...task,
        currentDuration,
      },
    })
  } catch (error) {
    console.error('Get current task error:', error)
    return NextResponse.json(
      { error: 'Failed to get current task' },
      { status: 500 }
    )
  }
}
