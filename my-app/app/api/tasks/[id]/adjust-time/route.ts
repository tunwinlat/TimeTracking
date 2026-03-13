import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateSession } from '@/lib/auth'

// Adjust task time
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
    const { startedAt, durationDelta } = await request.json()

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

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const updateData: any = {}

    // Update started time if provided
    if (startedAt !== undefined) {
      const newStart = new Date(startedAt)
      if (!isNaN(newStart.getTime())) {
        updateData.startedAt = newStart
      }
    }

    // Adjust duration if provided (can be positive or negative)
    if (durationDelta !== undefined && typeof durationDelta === 'number') {
      const newDuration = Math.max(0, existingTask.totalDuration + durationDelta)
      updateData.totalDuration = newDuration
    }

    const task = await prisma.task.update({
      where: { id: taskId },
      data: updateData,
    })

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
    console.error('Adjust time error:', error)
    return NextResponse.json(
      { error: 'Failed to adjust time' },
      { status: 500 }
    )
  }
}
