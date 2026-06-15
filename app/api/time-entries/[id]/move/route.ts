import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateSession } from '@/lib/auth'
import { moveTimeEntrySchema } from '@/lib/validation'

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

// POST /api/time-entries/[id]/move — move a time entry to a different kanban task
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(request)
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status })
  }

  try {
    const { id: timeEntryId } = await params
    const body = await request.json()
    const result = moveTimeEntrySchema.safeParse(body)

    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid input', details: result.error.flatten() },
        { status: 400 }
      )
    }

    const { targetKanbanTaskId } = result.data

    const timeEntry = await prisma.task.findFirst({
      where: { id: timeEntryId, userId: auth.user.id },
      include: { kanbanTask: { select: { id: true } } },
    })

    if (!timeEntry) {
      return NextResponse.json({ error: 'Time entry not found' }, { status: 404 })
    }

    const targetTask = await prisma.kanbanTask.findFirst({
      where: { id: targetKanbanTaskId, project: { userId: auth.user.id } },
      select: { id: true, projectId: true },
    })

    if (!targetTask) {
      return NextResponse.json({ error: 'Target task not found' }, { status: 404 })
    }

    const updated = await prisma.task.update({
      where: { id: timeEntryId },
      data: {
        kanbanTaskId: targetTask.id,
        projectId: targetTask.projectId,
      },
      select: {
        id: true,
        title: true,
        startedAt: true,
        endedAt: true,
        totalDuration: true,
        isRunning: true,
        lastResumedAt: true,
        status: true,
        kanbanTaskId: true,
      },
    })

    return NextResponse.json({ timeEntry: updated })
  } catch (error) {
    console.error('Move time entry error:', error)
    return NextResponse.json({ error: 'Failed to move time entry' }, { status: 500 })
  }
}
