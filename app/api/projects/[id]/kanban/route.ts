import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateSession } from '@/lib/auth'
import { createKanbanTaskSchema } from '@/lib/validation'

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

// GET /api/projects/[id]/kanban — list kanban tasks for a project
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(request)
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status })
  }

  try {
    const { id: projectId } = await params

    const project = await prisma.project.findFirst({
      where: { id: projectId, userId: auth.user.id },
      select: { id: true },
    })
    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 })
    }

    const tasks = await prisma.kanbanTask.findMany({
      where: { projectId },
      include: {
        assignee: { select: { id: true, username: true } },
        createdBy: { select: { id: true, username: true } },
        timeEntries: {
          where: { status: { in: ['ACTIVE', 'COMPLETED'] } },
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
      orderBy: { createdAt: 'desc' },
    })

    const now = new Date()
    const tasksWithDuration = tasks.map((task) => ({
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
    }))

    return NextResponse.json({ tasks: tasksWithDuration })
  } catch (error) {
    console.error('Get kanban tasks error:', error)
    return NextResponse.json({ error: 'Failed to get kanban tasks' }, { status: 500 })
  }
}

// POST /api/projects/[id]/kanban — create a kanban task
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(request)
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status })
  }

  try {
    const { id: projectId } = await params
    const body = await request.json()
    const result = createKanbanTaskSchema.safeParse(body)

    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid input', details: result.error.flatten() },
        { status: 400 }
      )
    }

    const { title, description, status, deadlineAt, assigneeId } = result.data

    const project = await prisma.project.findFirst({
      where: { id: projectId, userId: auth.user.id },
      select: { id: true },
    })
    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 })
    }

    if (assigneeId) {
      const assignee = await prisma.user.findFirst({
        where: { id: assigneeId, isActive: true },
        select: { id: true },
      })
      if (!assignee) {
        return NextResponse.json({ error: 'Assignee not found' }, { status: 404 })
      }
    }

    const task = await prisma.kanbanTask.create({
      data: {
        projectId,
        title: title.trim(),
        description: description?.trim() ?? '',
        status,
        deadlineAt: deadlineAt ? new Date(deadlineAt) : null,
        assigneeId: assigneeId || null,
        createdById: auth.user.id,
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

    return NextResponse.json({ task })
  } catch (error) {
    console.error('Create kanban task error:', error)
    return NextResponse.json({ error: 'Failed to create kanban task' }, { status: 500 })
  }
}
