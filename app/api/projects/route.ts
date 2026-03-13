import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateSession } from '@/lib/auth'

// Get all active projects for the current user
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
      where: { userId: user.id, isActive: true },
      orderBy: { createdAt: 'asc' },
    })

    return NextResponse.json({ projects })
  } catch (error) {
    console.error('Get projects error:', error)
    if (error instanceof Error) {
      console.error(error.stack)
    }
    return NextResponse.json({ error: 'Failed to get projects', details: error instanceof Error ? error.message : String(error) }, { status: 500 })
  }
}

// Create a new project
export async function POST(request: NextRequest) {
  try {
    const token = request.cookies.get('session-token')?.value
    if (!token) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    const user = await validateSession(token)
    if (!user) {
      return NextResponse.json({ error: 'Invalid session' }, { status: 401 })
    }

    const body = await request.json()
    const { name, color } = body

    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      return NextResponse.json({ error: 'Project name is required' }, { status: 400 })
    }

    if (name.trim().length > 80) {
      return NextResponse.json({ error: 'Project name must be 80 characters or less' }, { status: 400 })
    }

    // Check for duplicate project name
    const existing = await prisma.project.findFirst({
      where: { userId: user.id, name: name.trim(), isActive: true },
    })
    if (existing) {
      return NextResponse.json(
        { error: `A project named "${name.trim()}" already exists.` },
        { status: 409 }
      )
    }

    const project = await prisma.project.create({
      data: {
        userId: user.id,
        name: name.trim(),
        color: color || '#6366f1',
      },
    })

    return NextResponse.json({ project })
  } catch (error) {
    console.error('Create project error:', error)
    if (error instanceof Error) {
      console.error(error.stack)
    }
    return NextResponse.json({ error: 'Failed to create project', details: error instanceof Error ? error.message : String(error) }, { status: 500 })
  }
}
