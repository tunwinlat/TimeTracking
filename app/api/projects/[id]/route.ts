import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateSession } from '@/lib/auth'
import { decrypt } from '@/lib/encryption'

// Update a project (rename, change color)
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
    const { name, color } = body

    const project = await prisma.project.findFirst({
      where: { id, userId: user.id },
    })

    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 })
    }

    const updateData: { name?: string; color?: string } = {}
    if (name && typeof name === 'string' && name.trim().length > 0) {
      updateData.name = name.trim()
    }
    if (color && typeof color === 'string') {
      updateData.color = color
    }

    const updated = await prisma.project.update({
      where: { id },
      data: updateData,
    })

    return NextResponse.json({ project: updated })
  } catch (error) {
    console.error('Update project error:', error)
    return NextResponse.json({ error: 'Failed to update project' }, { status: 500 })
  }
}

// Soft-delete (archive) a project and auto-complete its active tasks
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

    let timeZone: string | undefined
    try {
      const body = await request.json()
      timeZone = body.timeZone
    } catch {
      // No body or invalid JSON, continue without timezone
    }

    const { id } = await params

    // Fetch project and active tasks concurrently
    const [project, activeTasks] = await Promise.all([
      prisma.project.findFirst({
        where: { id, userId: user.id },
      }),
      prisma.task.findMany({
        where: { projectId: id, userId: user.id, status: 'ACTIVE' },
        include: { user: { include: { craftConfig: true } } },
      })
    ])

    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 })
    }

    const now = new Date()

    const craftConfig = activeTasks[0]?.user.craftConfig

    // Auto-complete each active task (same logic as complete day, without creating a Day record)
    const updatesAndSyncs = activeTasks.map((task) => {
      let finalDuration = task.totalDuration
      if (task.isRunning && task.lastResumedAt) {
        finalDuration += Math.floor((now.getTime() - task.lastResumedAt.getTime()) / 1000)
      }

      let taskToSync = null
      if (craftConfig?.isActive && craftConfig.apiUrl && craftConfig.apiKey && craftConfig.folderId) {
        taskToSync = { task: { ...task, id: task.id }, finalDuration }
      }

      return { task, finalDuration, taskToSync }
    })

    const updateOperations: any[] = updatesAndSyncs.map(({ task, finalDuration }) =>
      prisma.task.update({
        where: { id: task.id },
        data: {
          status: 'COMPLETED',
          endedAt: now,
          totalDuration: finalDuration,
          isRunning: false,
          isCurrent: false,
          craftSyncStatus: craftConfig?.isActive ? 'pending' : 'synced',
        },
      })
    )

    // Archive the project
    updateOperations.push(
      prisma.project.update({
        where: { id },
        data: { isActive: false },
      })
    )

    await prisma.$transaction(updateOperations)

    const tasksToSync = updatesAndSyncs
      .map((r) => r.taskToSync)
      .filter((t): t is { task: any; finalDuration: number } => t !== null)

    // Trigger Craft sync in background
    if (tasksToSync.length > 0 && craftConfig) {
      const decryptedApiKey = craftConfig.apiKey ? decrypt(craftConfig.apiKey) : null
      if (decryptedApiKey) {
        syncTasksToCraftBackground(
          craftConfig.apiUrl!,
          decryptedApiKey,
          craftConfig.folderId!,
          tasksToSync,
          now,
          timeZone
        )
      }
    }

    return NextResponse.json({ success: true, completedTasks: activeTasks.length })
  } catch (error) {
    console.error('Archive project error:', error)
    return NextResponse.json({ error: 'Failed to archive project' }, { status: 500 })
  }
}

async function syncTasksToCraftBackground(
  apiUrl: string,
  apiKey: string,
  folderId: string,
  tasksToSync: Array<{ task: any; finalDuration: number }>,
  endedAt: Date,
  timeZone?: string
) {
  try {
    const { syncTaskToCraft, getDocumentContent } = await import('@/lib/craft')

    await Promise.allSettled(
      tasksToSync.map(async ({ task, finalDuration }) => {
        try {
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
            apiUrl, apiKey, folderId,
            { ...task, totalDuration: finalDuration, endedAt },
            task.craftDocId || undefined,
            existingContent,
            timeZone,
            false,
            existingBlockIds
          )

          await prisma.task.update({
            where: { id: task.id },
            data: craftResult.success
              ? { craftDocId: craftResult.docId, craftDocUrl: craftResult.docUrl, craftFolderId: craftResult.folderId, craftSyncedAt: new Date(), craftSyncStatus: 'synced', craftSyncError: null }
              : { craftSyncStatus: 'failed', craftSyncError: craftResult.error || 'Unknown error' },
          })
        } catch (error) {
          await prisma.task.update({
            where: { id: task.id },
            data: { craftSyncStatus: 'failed', craftSyncError: error instanceof Error ? error.message : 'Unknown error' },
          })
        }
      })
    )
  } catch (error) {
    console.error('Background sync error:', error)
  }
}
