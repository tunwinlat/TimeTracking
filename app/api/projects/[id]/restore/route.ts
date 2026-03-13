import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateSession } from '@/lib/auth'

// Restore an archived project
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const token = request.cookies.get('session-token')?.value
    if (!token) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    const user = await validateSession(token)
    if (!user) {
      return NextResponse.json({ error: 'Invalid session' }, { status: 401 })
    }

    const { id } = await params

    const project = await prisma.project.findFirst({
      where: { id, userId: user.id, isActive: false },
    })

    if (!project) {
      return NextResponse.json({ error: 'Archived project not found' }, { status: 404 })
    }

    // Check if an active project with the same name already exists
    const nameConflict = await prisma.project.findFirst({
      where: { userId: user.id, name: project.name, isActive: true },
    })

    if (nameConflict) {
      return NextResponse.json(
        { error: `An active project named "${project.name}" already exists. Rename it before restoring.` },
        { status: 409 }
      )
    }

    const restored = await prisma.project.update({
      where: { id },
      data: { isActive: true },
    })

    return NextResponse.json({ project: restored })
  } catch (error) {
    console.error('Restore project error:', error)
    return NextResponse.json({ error: 'Failed to restore project' }, { status: 500 })
  }
}
