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

    const { searchParams } = new URL(request.url)
    const projectId = searchParams.get('projectId') // 'none' | '<uuid>' | null (all)

    const whereClause: any = {
      userId: user.id,
      status: 'ACTIVE',
    }

    if (projectId === 'none') {
      whereClause.projectId = null
    } else if (projectId) {
      whereClause.projectId = projectId
    }

    const tasks = await prisma.task.findMany({
      where: whereClause,
      include: { project: { select: { id: true, name: true, color: true } } },
      orderBy: { createdAt: 'desc' },
    })

    return NextResponse.json({ tasks })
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
    console.log('POST /api/tasks - Starting request processing')
    
    const token = request.cookies.get('session-token')?.value
    console.log('Token present:', !!token)
    
    if (!token) {
      return NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401 }
      )
    }

    const user = await validateSession(token)
    console.log('User validated:', !!user)
    
    if (!user) {
      return NextResponse.json(
        { error: 'Invalid session' },
        { status: 401 }
      )
    }

    const body = await request.json()
    console.log('Request body:', body)
    
    const result = taskSchema.safeParse(body)
    console.log('Validation result:', result.success)

    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid input', details: result.error.flatten() },
        { status: 400 }
      )
    }

    const { title } = result.data
    const projectId: string | null = body.projectId || null

    // Validate projectId belongs to user if provided
    if (projectId) {
      const project = await prisma.project.findFirst({
        where: { id: projectId, userId: user.id, isActive: true },
      })
      if (!project) {
        return NextResponse.json({ error: 'Project not found' }, { status: 404 })
      }
    }

    // Check for existing active task with the same name (scoped to project context)
    const existingTask = await prisma.task.findFirst({
      where: {
        userId: user.id,
        title: title.trim(),
        status: 'ACTIVE',
        projectId: projectId || null,
      },
    })

    if (existingTask) {
      const context = projectId ? 'in this project' : 'without a project'
      return NextResponse.json(
        { error: `An active task with the name "${title}" already exists ${context}. Please complete it first or use a different name.` },
        { status: 409 }
      )
    }

    // Get current task to properly pause it and save duration
    const currentTask = await prisma.task.findFirst({
      where: {
        userId: user.id,
        isCurrent: true,
      },
    })

    // If there's a current task that's running, save its duration before pausing
    if (currentTask && currentTask.isRunning) {
      let additionalDuration = 0
      if (currentTask.lastResumedAt) {
        additionalDuration = Math.floor(
          (Date.now() - currentTask.lastResumedAt.getTime()) / 1000
        )
      }
      await prisma.task.update({
        where: { id: currentTask.id },
        data: {
          isCurrent: false,
          isRunning: false,
          totalDuration: currentTask.totalDuration + additionalDuration,
        },
      })
    } else if (currentTask) {
      // Just unset current if not running
      await prisma.task.update({
        where: { id: currentTask.id },
        data: {
          isCurrent: false,
        },
      })
    }

    const now = new Date()

    // Create new task
    console.log('Creating task for user:', user.id)
    const task = await prisma.task.create({
      data: {
        userId: user.id,
        title: title.trim(),
        startedAt: now,
        isCurrent: true,
        isRunning: true,
        lastResumedAt: now,
        pauseOnSwitch: true, // Default to pause on switch
        ...(projectId ? { projectId } : {}),
      },
      include: { project: { select: { id: true, name: true, color: true } } },
    })
    console.log('Task created:', task.id)

    return NextResponse.json({ task })
  } catch (error) {
    console.error('Create task error:', error)
    return NextResponse.json(
      { error: 'Failed to create task' },
      { status: 500 }
    )
  }
}
