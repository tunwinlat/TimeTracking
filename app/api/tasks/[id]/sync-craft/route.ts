import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateSession } from '@/lib/auth'
import { syncTaskToCraft, getDocumentContent } from '@/lib/craft'
import { decrypt } from '@/lib/encryption'

// Sync task to Craft (for updates or retry)
export async function POST(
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

    // Get task with user config
    const task = await prisma.task.findFirst({
      where: {
        id: taskId,
        userId: user.id,
      },
      include: {
        user: {
          include: {
            craftConfig: true,
          },
        },
        project: true,
      },
    })

    if (!task) {
      return NextResponse.json(
        { error: 'Task not found' },
        { status: 404 }
      )
    }

    const craftConfig = task.user.craftConfig

    if (!craftConfig?.isActive || !craftConfig.apiUrl || !craftConfig.apiKey || !craftConfig.folderId) {
      return NextResponse.json(
        { error: 'Craft integration not configured' },
        { status: 400 }
      )
    }

    // Decrypt API key
    let decryptedApiKey: string
    try {
      decryptedApiKey = decrypt(craftConfig.apiKey)
    } catch (decryptError) {
      console.error('Failed to decrypt Craft API key:', decryptError)
      return NextResponse.json(
        { error: 'Failed to decrypt API key. Please reconfigure Craft integration.' },
        { status: 500 }
      )
    }

    // Get timezone and update mode from request body (sent by client)
    let timeZone: string | undefined
    let updateMode = false
    try {
      const body = await request.json()
      timeZone = body.timeZone
      updateMode = body.updateMode === true
    } catch {
      // No body or invalid JSON, continue without timezone
    }

    // Update status to pending while syncing
    await prisma.task.update({
      where: { id: taskId },
      data: { craftSyncStatus: 'pending' },
    })

    // Get existing content and block IDs if document exists
    let existingContent = ''
    let existingBlockIds: string[] | undefined
    if (task.craftDocId) {
      const contentResult = await getDocumentContent(
        craftConfig.apiUrl,
        decryptedApiKey,
        task.craftDocId
      )
      if (contentResult.success) {
        existingContent = contentResult.content || ''
        existingBlockIds = contentResult.blockIds
      }
    }

    // Sync to Craft
    const craftResult = await syncTaskToCraft(
      craftConfig.apiUrl,
      decryptedApiKey,
      craftConfig.folderId,
      task,
      task.craftDocId || undefined,
      existingContent,
      timeZone,
      updateMode,
      existingBlockIds,
      task.project || null
    )

    if (craftResult.success) {
      // Update task with Craft info
      await prisma.task.update({
        where: { id: taskId },
        data: {
          craftDocId: craftResult.docId,
          craftDocUrl: craftResult.docUrl,
          craftFolderId: craftResult.folderId,
          craftSyncedAt: new Date(),
          craftSyncStatus: 'synced',
          craftSyncError: null,
        },
      })

      return NextResponse.json({ success: true })
    } else {
      // Mark as failed
      await prisma.task.update({
        where: { id: taskId },
        data: {
          craftSyncStatus: 'failed',
          craftSyncError: craftResult.error || 'Unknown error',
        },
      })

      return NextResponse.json(
        { success: false, error: craftResult.error },
        { status: 500 }
      )
    }
  } catch (error) {
    console.error('Sync Craft error:', error)
    
    // Try to mark as failed
    try {
      const { id: taskId } = await params
      await prisma.task.update({
        where: { id: taskId },
        data: {
          craftSyncStatus: 'failed',
          craftSyncError: error instanceof Error ? error.message : 'Unknown error',
        },
      })
    } catch {}
    
    return NextResponse.json(
      { error: 'Failed to sync to Craft' },
      { status: 500 }
    )
  }
}
