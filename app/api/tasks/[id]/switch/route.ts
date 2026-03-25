import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateSession } from '@/lib/auth'

// Switch to this task (make it current)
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

    // Run target and current task queries concurrently
    const [targetTask, currentTask] = await Promise.all([
      // Verify task belongs to user
      prisma.task.findFirst({
        where: {
          id: taskId,
          userId: user.id,
        },
      }),
      // Get current task to handle pausing
      prisma.task.findFirst({
        where: {
          userId: user.id,
          isCurrent: true,
          id: { not: taskId },
        },
      })
    ])

    if (!targetTask) {
      return NextResponse.json(
        { error: 'Task not found' },
        { status: 404 }
      )
    }

    const now = new Date()

    const updateOperations = []

    // If there's a current task that's running and should pause on switch
    if (currentTask && currentTask.isRunning && currentTask.pauseOnSwitch) {
      // Calculate and save duration
      let additionalDuration = 0
      if (currentTask.lastResumedAt) {
        additionalDuration = Math.floor(
          (now.getTime() - currentTask.lastResumedAt.getTime()) / 1000
        )
      }

      updateOperations.push(
        prisma.task.update({
          where: { id: currentTask.id },
          data: {
            isCurrent: false,
            isRunning: false,
            totalDuration: currentTask.totalDuration + additionalDuration,
          },
        })
      )
    } else if (currentTask) {
      // Just unset current, keep running if not pausing on switch
      updateOperations.push(
        prisma.task.update({
          where: { id: currentTask.id },
          data: {
            isCurrent: false,
          },
        })
      )
    }

    // Make target task current and resume if it was paused
    const updateData: Parameters<typeof prisma.task.update>[0]['data'] = {
      isCurrent: true,
    }

    // If task was not running, resume it
    if (!targetTask.isRunning) {
      updateData.isRunning = true
      updateData.lastResumedAt = now
    }

    updateOperations.push(
      prisma.task.update({
        where: { id: taskId },
        data: updateData,
      })
    )

    // ⚡ Bolt Performance Optimization:
    // Execute multiple sequential database updates using a single transaction to reduce network and database round-trips.
    // The target task is always pushed last, allowing us to easily retrieve it from the results array.
    const results = await prisma.$transaction(updateOperations)
    const task = results[results.length - 1]

    // Calculate current duration
    let currentDuration = task.totalDuration
    if (task.isRunning && task.lastResumedAt) {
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
    console.error('Switch task error:', error)
    return NextResponse.json(
      { error: 'Failed to switch task' },
      { status: 500 }
    )
  }
}
