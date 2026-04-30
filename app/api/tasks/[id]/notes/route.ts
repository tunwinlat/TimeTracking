import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateSession } from '@/lib/auth'
import { notesSchema } from '@/lib/validation'

// Update notes (auto-save)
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

    const result = notesSchema.safeParse(body)
    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid input', details: result.error.flatten() },
        { status: 400 }
      )
    }

    const { notes } = result.data

    // ⚡ Bolt Performance Optimization:
    // Combine task ownership check and update into a single database query using updateManyAndReturn.
    // This avoids fetching the entire task record first just to verify ownership, saving a database round-trip.
    const tasks = await prisma.task.updateManyAndReturn({
      where: {
        id: taskId,
        userId: user.id,
      },
      data: { notes: notes || '' },
    })

    if (tasks.length === 0) {
      return NextResponse.json(
        { error: 'Task not found' },
        { status: 404 }
      )
    }

    const task = tasks[0];

    return NextResponse.json({ task })
  } catch (error) {
    console.error('Update notes error:', error)
    return NextResponse.json(
      { error: 'Failed to update notes' },
      { status: 500 }
    )
  }
}
