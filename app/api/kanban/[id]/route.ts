import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateSession } from '@/lib/auth'
import { updateKanbanTaskSchema } from '@/lib/validation'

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

async function requireProjectAccess(userId: string, kanbanTaskId: string) {
  const task = await prisma.kanbanTask.findFirst({
    where: {
      id: kanbanTaskId,
      project: { userId },
    },
    include: {
      project: { select: { id: true, userId: true } },
    },
  })
  return task
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(request)
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status })
  }

  try {
    const { id: kanbanTaskId } = await params
    const task = await prisma.kanbanTask.findFirst({
      where: {
        id: kanbanTaskId,
        project: { userId: auth.user.id },
      },
      include: {
        assignee: { select: { id: true, username: true } },
        createdBy: { select: { id: true, username: true } },
        timeEntries: {
          select: {
            id: true,
            title: true,
            startedAt: true,
            endedAt: true,
            totalDuration: true,
            isRunning: true,
            lastResumedAt: true,
            status: true,
          },
          orderBy: { startedAt: 'desc' },
        },
      },
    })

    if (!task) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 })
    }

    const now = new Date()
    const taskWithDuration = {
      ...task,
      timeEntries: task.timeEntries.map((entry) => {
        let currentDuration = entry.totalDuration
        if (entry.isRunning && entry.lastResumedAt) {
          currentDuration += Math.floor(
            (now.getTime() - entry.lastResumedAt.getTime()) / 1000
          )
        }
        return { ...entry, currentDuration }
      }),
    }

    return NextResponse.json({ task: taskWithDuration })
  } catch (error) {
    console.error('Get kanban task error:', error)
    return NextResponse.json({ error: 'Failed to get kanban task' }, { status: 500 })
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(request)
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status })
  }

  try {
    const { id: kanbanTaskId } = await params
    const task = await requireProjectAccess(auth.user.id, kanbanTaskId)
    if (!task) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 })
    }

    const body = await request.json()
    const result = updateKanbanTaskSchema.safeParse(body)
    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid input', details: result.error.flatten() },
        { status: 400 }
      )
    }

    const { title, description, status, deadlineAt, assigneeId } = result.data

    if (assigneeId) {
      const assignee = await prisma.user.findFirst({
        where: { id: assigneeId, isActive: true },
        select: { id: true },
      })
      if (!assignee) {
        return NextResponse.json({ error: 'Assignee not found' }, { status: 404 })
      }
    }

    const updateData: any = {}
    if (title !== undefined) updateData.title = title.trim()
    if (description !== undefined) updateData.description = description.trim()
    if (status !== undefined) updateData.status = status
    if (deadlineAt !== undefined) {
      updateData.deadlineAt = deadlineAt ? new Date(deadlineAt) : null
    }
    if (assigneeId !== undefined) {
      updateData.assigneeId = assigneeId || null
    }

    const updated = await prisma.kanbanTask.update({
      where: { id: kanbanTaskId },
      data: updateData,
      include: {
        assignee: { select: { id: true, username: true } },
        createdBy: { select: { id: true, username: true } },
        timeEntries: {
          select: {
            id: true,
            title: true,
            startedAt: true,
            endedAt: true,
            totalDuration: true,
            isRunning: true,
            lastResumedAt: true,
            status: true,
          },
          orderBy: { startedAt: 'desc' },
        },
      },
    })

    return NextResponse.json({ task: updated })
  } catch (error) {
    console.error('Update kanban task error:', error)
    return NextResponse.json({ error: 'Failed to update kanban task' }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(request)
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status })
  }

  try {
    const { id: kanbanTaskId } = await params
    const task = await requireProjectAccess(auth.user.id, kanbanTaskId)
    if (!task) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 })
    }

    await prisma.kanbanTask.delete({ where: { id: kanbanTaskId } })

    return NextResponse.json({ message: 'Task deleted successfully' })
  } catch (error) {
    console.error('Delete kanban task error:', error)
    return NextResponse.json({ error: 'Failed to delete kanban task' }, { status: 500 })
  }
}
