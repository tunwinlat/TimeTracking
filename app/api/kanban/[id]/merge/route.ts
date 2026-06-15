import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateSession } from '@/lib/auth'
import { mergeKanbanTaskSchema } from '@/lib/validation'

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

// POST /api/kanban/[id]/merge — merge this kanban task into another one
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(request)
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status })
  }

  try {
    const { id: sourceTaskId } = await params
    const body = await request.json()
    const result = mergeKanbanTaskSchema.safeParse(body)

    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid input', details: result.error.flatten() },
        { status: 400 }
      )
    }

    const { targetTaskId, title } = result.data

    if (sourceTaskId === targetTaskId) {
      return NextResponse.json(
        { error: 'Cannot merge a task into itself' },
        { status: 400 }
      )
    }

    // Both tasks must belong to a project owned by the user
    const [sourceTask, targetTask] = await Promise.all([
      prisma.kanbanTask.findFirst({
        where: { id: sourceTaskId, project: { userId: auth.user.id } },
        include: { timeEntries: true },
      }),
      prisma.kanbanTask.findFirst({
        where: { id: targetTaskId, project: { userId: auth.user.id } },
        select: { id: true },
      }),
    ])

    if (!sourceTask || !targetTask) {
      return NextResponse.json(
        { error: 'One or both tasks not found' },
        { status: 404 }
      )
    }

    // Move all time entries from source to target, then delete source.
    await prisma.$transaction([
      prisma.task.updateMany({
        where: { kanbanTaskId: sourceTaskId },
        data: { kanbanTaskId: targetTaskId },
      }),
      prisma.kanbanTask.update({
        where: { id: targetTaskId },
        data: { title: title.trim() },
      }),
      prisma.kanbanTask.delete({ where: { id: sourceTaskId } }),
    ])

    const updatedTarget = await prisma.kanbanTask.findUnique({
      where: { id: targetTaskId },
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

    return NextResponse.json({ task: updatedTarget })
  } catch (error) {
    console.error('Merge kanban task error:', error)
    return NextResponse.json({ error: 'Failed to merge tasks' }, { status: 500 })
  }
}
