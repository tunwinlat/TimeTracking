import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateSession } from '@/lib/auth'

// Get day by ID with tasks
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

    const { id: dayId } = await params

    const day = await prisma.day.findFirst({
      where: {
        id: dayId,
        userId: user.id,
      },
      include: {
        tasks: {
          orderBy: {
            startedAt: 'asc',
          },
        },
      },
    })

    if (!day) {
      return NextResponse.json(
        { error: 'Day not found' },
        { status: 404 }
      )
    }

    return NextResponse.json({ day })
  } catch (error) {
    console.error('Get day error:', error)
    return NextResponse.json(
      { error: 'Failed to get day' },
      { status: 500 }
    )
  }
}
