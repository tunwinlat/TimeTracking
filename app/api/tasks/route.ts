import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateSession } from '@/lib/auth'
import { taskSchema } from '@/lib/validation'

// Get all active tasks for the current user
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

    const tasks = await prisma.task.findMany({
      where: {
        userId: user.id,
        status: 'ACTIVE',
      },
      include: { project: { select: { id: true, name: true, color: true } } },
      orderBy: {
        createdAt: 'desc',
      },
    })

    const now = new Date()
    const tasksWithDuration = tasks.map(task => {
      let currentDuration = task.totalDuration
      if (task.isRunning && task.lastResumedAt) {
        const additionalSeconds = Math.floor(
          (now.getTime() - task.lastResumedAt.getTime()) / 1000
        )
        currentDuration += additionalSeconds
      }
      return {
        ...task,
        currentDuration,
      }
    })

    return NextResponse.json({ tasks: tasksWithDuration })
  } catch (error) {
    console.error('Get tasks error:', error)
    return NextResponse.json(
      { error: 'Failed to get tasks' },
      { status: 500 }
    )
  }
}

// Create a new task
export async function POST(request: NextRequest) {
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

    const body = await request.json()
    
    const result = taskSchema.safeParse(body)

    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid input', details: result.error.flatten() },
        { status: 400 }
      )
    }

    const { title } = result.data

    // Run existing task and current task queries concurrently
    const [existingTask, currentTask] = await Promise.all([
      // Check for existing active task with the same name
      prisma.task.findFirst({
        where: {
          userId: user.id,
          title: title.trim(),
          status: 'ACTIVE',
        },
      }),
      // Get current task to properly pause it and save duration
      prisma.task.findFirst({
        where: {
          userId: user.id,
          isCurrent: true,
        },
      })
    ])

    if (existingTask) {
      return NextResponse.json(
        { error: `An active task with the name "${title}" already exists. Please complete it first or use a different name.` },
        { status: 409 }
      )
    }

    const now = new Date()

    const updateOperations = []

    // If there's a current task that's running, save its duration before pausing
    if (currentTask && currentTask.isRunning) {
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
      // Just unset current if not running
      updateOperations.push(
        prisma.task.update({
          where: { id: currentTask.id },
          data: {
            isCurrent: false,
          },
        })
      )
    }

    // Create new task
    updateOperations.push(
      prisma.task.create({
        data: {
          userId: user.id,
          title: title.trim(),
          startedAt: now,
          isCurrent: true,
          isRunning: true,
          lastResumedAt: now,
          pauseOnSwitch: true, // Default to pause on switch
        },
      })
    )

    // ⚡ Bolt Performance Optimization:
    // Execute multiple sequential database updates using a single transaction to reduce network and database round-trips.
    // The target task is always pushed last, allowing us to easily retrieve it from the results array.
    const results = await prisma.$transaction(updateOperations)
    const task = results[results.length - 1]

    return NextResponse.json({ task })
  } catch (error) {
    console.error('Create task error:', error)
    return NextResponse.json(
      { error: 'Failed to create task' },
      { status: 500 }
    )
  }
}
