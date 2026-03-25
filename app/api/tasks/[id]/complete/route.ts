import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateSession } from '@/lib/auth'
import { decrypt } from '@/lib/encryption'
import { Task } from '@prisma/client'

// Complete a single task - saves immediately, syncs to Craft in background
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
        status: 'ACTIVE',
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

    // Get timezone from request body (sent by client)
    let timeZone: string | undefined
    try {
      const body = await request.json()
      timeZone = body.timeZone
    } catch {
      // No body or invalid JSON, continue without timezone
    }

    const now = new Date()
    let finalDuration = task.totalDuration

    // Add any running time
    if (task.isRunning && task.lastResumedAt) {
      finalDuration += Math.floor(
        (now.getTime() - task.lastResumedAt.getTime()) / 1000
      )
    }

    // Complete the task immediately
    const completedTask = await prisma.task.update({
      where: { id: taskId },
      data: {
        status: 'COMPLETED',
        endedAt: now,
        totalDuration: finalDuration,
        isRunning: false,
        isCurrent: false,
        craftSyncStatus: task.user.craftConfig?.isActive ? 'pending' : 'synced',
      },
    })

    // Trigger Craft sync in background (don't await)
    const craftConfig = task.user.craftConfig
    if (craftConfig?.isActive && craftConfig.apiUrl && craftConfig.apiKey && craftConfig.folderId) {
      try {
        // Decrypt API key before using
        const decryptedApiKey = decrypt(craftConfig.apiKey)
        
        // Fire and forget - don't block the response
        syncTaskToCraftBackground(
          taskId,
          craftConfig.apiUrl,
          decryptedApiKey,
          craftConfig.folderId,
          {
            ...task,
            status: 'COMPLETED',
            totalDuration: finalDuration,
            endedAt: now,
          },
          timeZone
        )
      } catch (decryptError) {
        console.error('Failed to decrypt Craft API key:', decryptError)
        // Update task to show sync failed due to encryption issue
        await prisma.task.update({
          where: { id: taskId },
          data: {
            craftSyncStatus: 'failed',
            craftSyncError: 'Failed to decrypt API key. Please reconfigure Craft integration.',
          },
        })
      }
    }

    return NextResponse.json({
      task: completedTask,
      message: 'Task completed successfully',
    })
  } catch (error) {
    console.error('Complete task error:', error)
    return NextResponse.json(
      { error: 'Failed to complete task' },
      { status: 500 }
    )
  }
}

// Background sync function - runs after response is sent
async function syncTaskToCraftBackground(
  taskId: string,
  apiUrl: string,
  apiKey: string,
  folderId: string,
  task: Task & { project?: { id: string; name: string } | null },
  timeZone?: string
) {
  try {
    const { syncTaskToCraft, getDocumentContent } = await import('@/lib/craft')
    
    // Get existing content and block IDs if document exists
    let existingContent = ''
    let existingBlockIds: string[] | undefined
    if (task.craftDocId) {
      const contentResult = await getDocumentContent(apiUrl, apiKey, task.craftDocId)
      if (contentResult.success) {
        existingContent = contentResult.content || ''
        existingBlockIds = contentResult.blockIds
      }
    }

    const craftResult = await syncTaskToCraft(
      apiUrl,
      apiKey,
      folderId,
      task,
      task.craftDocId || undefined,
      existingContent,
      timeZone,
      false, // updateMode = false for new completions
      existingBlockIds,
      task.project || null
    )

    // Update task with sync result
    await prisma.task.update({
      where: { id: taskId },
      data: craftResult.success
        ? {
            craftDocId: craftResult.docId,
            craftDocUrl: craftResult.docUrl,
            craftFolderId: craftResult.folderId,
            craftSyncedAt: new Date(),
            craftSyncStatus: 'synced',
            craftSyncError: null,
          }
        : {
            craftSyncStatus: 'failed',
            craftSyncError: craftResult.error || 'Unknown error',
          },
    })
  } catch (error) {
    console.error('Background Craft sync error:', error)
    
    // Mark as failed
    await prisma.task.update({
      where: { id: taskId },
      data: {
        craftSyncStatus: 'failed',
        craftSyncError: error instanceof Error ? error.message : 'Unknown error',
      },
    })
  }
}
