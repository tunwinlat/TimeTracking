import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateSession } from '@/lib/auth'
import { updateTaskSchema } from '@/lib/validation'

// Get task by ID
export async function GET(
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

    const task = await prisma.task.findFirst({
      where: {
        id: taskId,
        userId: user.id,
      },
    })

    if (!task) {
      return NextResponse.json(
        { error: 'Task not found' },
        { status: 404 }
      )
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
    console.error('Get task error:', error)
    return NextResponse.json(
      { error: 'Failed to get task' },
      { status: 500 }
    )
  }
}

// Update task
export async function PATCH(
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

    const body = await request.json()
    const result = updateTaskSchema.safeParse(body)

    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid input', details: result.error.flatten() },
        { status: 400 }
      )
    }

    const updateData: any = {}
    if (result.data.title !== undefined) updateData.title = result.data.title
    if (result.data.notes !== undefined) updateData.notes = result.data.notes
    if (result.data.startedAt !== undefined) updateData.startedAt = new Date(result.data.startedAt)
    if (result.data.endedAt !== undefined) updateData.endedAt = new Date(result.data.endedAt)
    if (result.data.totalDuration !== undefined) updateData.totalDuration = result.data.totalDuration
    if (result.data.pauseOnSwitch !== undefined) updateData.pauseOnSwitch = result.data.pauseOnSwitch

    // ⚡ Bolt Performance Optimization:
    // Combine task ownership check and update into a single database query using updateManyAndReturn.
    // This avoids fetching the entire task record first just to verify ownership, saving a database round-trip.
    const tasks = await prisma.task.updateManyAndReturn({
      where: {
        id: taskId,
        userId: user.id,
      },
      data: updateData,
    })

    if (tasks.length === 0) {
      return NextResponse.json(
        { error: 'Task not found' },
        { status: 404 }
      )
    }

    const task = tasks[0]

    return NextResponse.json({ task })
  } catch (error) {
    console.error('Update task error:', error)
    return NextResponse.json(
      { error: 'Failed to update task' },
      { status: 500 }
    )
  }
}

// Delete/Complete task
export async function DELETE(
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

    // Mark as completed
    const now = new Date()
    let finalDuration = existingTask.totalDuration
    
    // Add any running time
    if (existingTask.isRunning && existingTask.lastResumedAt) {
      finalDuration += Math.floor(
        (now.getTime() - existingTask.lastResumedAt.getTime()) / 1000
      )
    }

    const task = await prisma.task.update({
      where: { id: taskId },
      data: {
        status: 'COMPLETED',
        endedAt: now,
        totalDuration: finalDuration,
        isRunning: false,
      },
    })

    return NextResponse.json({ task })
  } catch (error) {
    console.error('Delete task error:', error)
    return NextResponse.json(
      { error: 'Failed to complete task' },
      { status: 500 }
    )
  }
}
