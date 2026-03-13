import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateSession } from '@/lib/auth'

export async function PATCH(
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
    const body = await request.json()
    const { title, description, likelihood, impact, mitigationPlan, status } = body

    // Security check: ensure risk belongs to user's project
    const risk = await prisma.risk.findFirst({
      where: { 
        id,
        project: { userId: user.id }
      }
    })

    if (!risk) {
      return NextResponse.json({ error: 'Risk not found' }, { status: 404 })
    }

    const updated = await prisma.risk.update({
      where: { id },
      data: {
        title: title !== undefined ? title : undefined,
        description: description !== undefined ? description : undefined,
        likelihood: likelihood !== undefined ? Number(likelihood) : undefined,
        impact: impact !== undefined ? Number(impact) : undefined,
        mitigationPlan: mitigationPlan !== undefined ? mitigationPlan : undefined,
        status: status !== undefined ? status : undefined,
      }
    })

    return NextResponse.json({ risk: updated })
  } catch (error) {
    console.error('Update risk error:', error)
    return NextResponse.json({ error: 'Failed to update risk' }, { status: 500 })
  }
}

export async function DELETE(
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

    // Security check
    const risk = await prisma.risk.findFirst({
      where: { 
        id,
        project: { userId: user.id }
      }
    })

    if (!risk) {
      return NextResponse.json({ error: 'Risk not found' }, { status: 404 })
    }

    await prisma.risk.delete({
      where: { id }
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Delete risk error:', error)
    return NextResponse.json({ error: 'Failed to delete risk' }, { status: 500 })
  }
}
