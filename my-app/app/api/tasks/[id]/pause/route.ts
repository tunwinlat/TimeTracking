import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateSession } from '@/lib/auth'

// Pause task timer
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

    if (!existingTask.isRunning) {
      return NextResponse.json(
        { error: 'Task is already paused' },
        { status: 400 }
      )
    }

    const now = new Date()

    // Calculate duration since last resumed
    let additionalDuration = 0
    if (existingTask.lastResumedAt) {
      additionalDuration = Math.floor(
        (now.getTime() - existingTask.lastResumedAt.getTime()) / 1000
      )
    }

    const task = await prisma.task.update({
      where: { id: taskId },
      data: {
        isRunning: false,
        totalDuration: existingTask.totalDuration + additionalDuration,
      },
    })

    return NextResponse.json({ task })
  } catch (error) {
    console.error('Pause task error:', error)
    return NextResponse.json(
      { error: 'Failed to pause task' },
      { status: 500 }
    )
  }
}
