import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateSession } from '@/lib/auth'

// Get all archived projects for the current user
export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get('session-token')?.value
    if (!token) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    const user = await validateSession(token)
    if (!user) {
      return NextResponse.json({ error: 'Invalid session' }, { status: 401 })
    }

    const projects = await prisma.project.findMany({
      where: { userId: user.id, isActive: false },
      orderBy: { updatedAt: 'desc' },
      include: {
        _count: { select: { risks: true } },
      },
    })

    return NextResponse.json({ projects })
  } catch (error) {
    console.error('Get archived projects error:', error)
    return NextResponse.json({ error: 'Failed to get archived projects' }, { status: 500 })
  }
}
