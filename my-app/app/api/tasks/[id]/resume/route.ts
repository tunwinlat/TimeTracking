import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateSession } from '@/lib/auth'

// Resume task timer
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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

    const { id: taskId } = await params

    // Verify task belongs to user
    const existingTask = await prisma.task.findFirst({
      where: {
        id: taskId,
        userId: user.id,
      },
    })

    if (!existingTask) {
      return NextResponse.json(
        { error: 'Task not found' },
        { status: 404 }
      )
    }

    if (existingTask.isRunning) {
      return NextResponse.json(
        { error: 'Task is already running' },
        { status: 400 }
      )
    }

    const now = new Date()

    const task = await prisma.task.update({
      where: { id: taskId },
      data: {
        isRunning: true,
        lastResumedAt: now,
      },
    })

    return NextResponse.json({ task })
  } catch (error) {
    console.error('Resume task error:', error)
    return NextResponse.json(
      { error: 'Failed to resume task' },
      { status: 500 }
    )
  }
}
