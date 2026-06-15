import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateSession } from '@/lib/auth'

async function requireAuth(request: NextRequest) {
  const token = request.cookies.get('session-token')?.value
  if (!token) {
    return { error: 'Not authenticated', status: 401 }
  }
  const user = await validateSession(token)
  if (!user) {
    return { error: 'Invalid session', status: 401 }
  }
  return { user }
}

// POST /api/kanban/[id]/start — start a new time entry on a kanban task
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(request)
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status })
  }

  try {
    const { id: kanbanTaskId } = await params

    const kanbanTask = await prisma.kanbanTask.findFirst({
      where: {
        id: kanbanTaskId,
        project: { userId: auth.user.id },
      },
      include: { project: { select: { id: true, userId: true } } },
    })

    if (!kanbanTask) {
      return NextResponse.json({ error: 'Kanban task not found' }, { status: 404 })
    }

    // Pause any currently running task and unset isCurrent
    const currentTask = await prisma.task.findFirst({
      where: { userId: auth.user.id, isCurrent: true },
    })

    const now = new Date()
    const operations: any[] = []

    if (currentTask) {
      let data: any = { isCurrent: false }
      if (currentTask.isRunning && currentTask.lastResumedAt) {
        const additional = Math.floor(
          (now.getTime() - currentTask.lastResumedAt.getTime()) / 1000
        )
        data = {
          isCurrent: false,
          isRunning: false,
          totalDuration: currentTask.totalDuration + additional,
        }
      }
      operations.push(prisma.task.update({ where: { id: currentTask.id }, data }))
    }

    // Move kanban task to IN_PROGRESS when work starts
    if (kanbanTask.status === 'TODO') {
      operations.push(
        prisma.kanbanTask.update({
          where: { id: kanbanTaskId },
          data: { status: 'IN_PROGRESS' },
        })
      )
    }

    // Create a new time entry linked to the kanban task
    operations.push(
      prisma.task.create({
        data: {
          userId: auth.user.id,
          title: kanbanTask.title,
          projectId: kanbanTask.projectId,
          kanbanTaskId,
          startedAt: now,
          isCurrent: true,
          isRunning: true,
          lastResumedAt: now,
          pauseOnSwitch: true,
        },
      })
    )

    const results = await prisma.$transaction(operations)
    const timeEntry = results[results.length - 1]

    return NextResponse.json({ timeEntry })
  } catch (error) {
    console.error('Start kanban task error:', error)
    return NextResponse.json({ error: 'Failed to start task' }, { status: 500 })
  }
}
