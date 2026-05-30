import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateSession } from '@/lib/auth'
import { syncRisksToCraft } from '@/lib/craft'
import { decrypt } from '@/lib/encryption'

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

    const { id: projectId } = await params
    const { timeZone } = await request.json()

    // ⚡ Bolt: Execute independent queries concurrently to reduce database round-trips
    const [project, craftConfig] = await Promise.all([
      prisma.project.findFirst({
        where: { id: projectId, userId: user.id },
        include: { risks: true }
      }),
      prisma.craftConfig.findUnique({
        where: { userId: user.id }
      })
    ])

    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 })
    }

    if (!craftConfig || !craftConfig.isActive || !craftConfig.apiUrl || !craftConfig.apiKey || !craftConfig.folderId) {
      return NextResponse.json({ error: 'Craft integration is not configured or active' }, { status: 400 })
    }

    // 3. Decrypt API Key
    const apiKey = decrypt(craftConfig.apiKey)

    // 4. Sync to Craft
    const result = await syncRisksToCraft(
      craftConfig.apiUrl,
      apiKey,
      craftConfig.folderId,
      project.name,
      project.risks,
      timeZone
    )

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 500 })
    }

    return NextResponse.json({ 
      success: true, 
      docUrl: result.docUrl,
      docId: result.docId
    })
  } catch (error) {
    console.error('Project risk sync error:', error)
    return NextResponse.json({ error: 'Failed to sync risks to Craft' }, { status: 500 })
  }
}
