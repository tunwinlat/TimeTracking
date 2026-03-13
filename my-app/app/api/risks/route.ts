import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateSession } from '@/lib/auth'

// Get all risks for a project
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

    const { searchParams } = new URL(request.url)
    const projectId = searchParams.get('projectId')

    if (!projectId) {
      return NextResponse.json({ error: 'Project ID is required' }, { status: 400 })
    }

    const risks = await prisma.risk.findMany({
      where: { 
        projectId,
        project: { userId: user.id } // Security check
      },
      orderBy: { createdAt: 'desc' },
      include: {
        tasks: {
          select: {
            id: true,
            totalDuration: true,
            isRunning: true,
          }
        }
      }
    })

    return NextResponse.json({ risks })
  } catch (error) {
    console.error('SERVER GET risks error:', error)
    if (error instanceof Error) {
      console.error(error.stack)
    }
    return NextResponse.json({ error: 'Failed to get risks', details: error instanceof Error ? error.message : String(error) }, { status: 500 })
  }
}

// Create a new risk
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
    const { projectId, title, description, likelihood, impact, mitigationPlan } = body

    if (!projectId || !title) {
      return NextResponse.json({ error: 'Project ID and title are required' }, { status: 400 })
    }

    // Verify project belongs to user
    const project = await prisma.project.findFirst({
      where: { id: projectId, userId: user.id }
    })

    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 })
    }

    const risk = await prisma.risk.create({
      data: {
        projectId,
        title,
        description: description || '',
        likelihood: Number(likelihood) || 3,
        impact: Number(impact) || 3,
        mitigationPlan: mitigationPlan || '',
      }
    })

    return NextResponse.json({ risk })
  } catch (error) {
    console.error('SERVER Create risk error:', error)
    if (error instanceof Error) {
      console.error(error.stack)
    }
    return NextResponse.json({ error: 'Failed to create risk', details: error instanceof Error ? error.message : String(error) }, { status: 500 })
  }
}
