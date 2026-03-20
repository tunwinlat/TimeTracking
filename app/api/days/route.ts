import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateSession } from '@/lib/auth'
import { decrypt } from '@/lib/encryption'

// Get all completed days for the user
export async function GET(request: NextRequest) {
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

    const days = await prisma.day.findMany({
      where: {
        userId: user.id,
      },
      orderBy: {
        completedAt: 'desc',
      },
      include: {
        tasks: {
          orderBy: {
            startedAt: 'asc',
          },
        },
      },
    })

    return NextResponse.json({ days })
  } catch (error) {
    console.error('Get days error:', error)
    return NextResponse.json(
      { error: 'Failed to get days' },
      { status: 500 }
    )
  }
}

// Complete the day - saves all tasks immediately, syncs to Craft in background
export async function POST(request: NextRequest) {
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

    // Get timezone from request body (sent by client)
    let timeZone: string | undefined
    try {
      const body = await request.json()
      timeZone = body.timeZone
    } catch {
      // No body or invalid JSON, continue without timezone
    }

    const now = new Date()

    // Get all active tasks for the user
    const activeTasks = await prisma.task.findMany({
      where: {
        userId: user.id,
        status: 'ACTIVE',
      },
      include: {
        user: {
          include: {
            craftConfig: true,
          },
        },
      },
    })

    if (activeTasks.length === 0) {
      return NextResponse.json(
        { error: 'No active tasks to complete' },
        { status: 400 }
      )
    }

    // Create the day record
    const day = await prisma.day.create({
      data: {
        userId: user.id,
        completedAt: now,
      },
    })

    // Complete all tasks immediately (no Craft sync yet)
    const craftConfig = activeTasks[0]?.user.craftConfig

    // Pre-calculate final durations and sync queues
    const updatesAndSyncs = activeTasks.map((task) => {
      let finalDuration = task.totalDuration

      // Add any running time
      if (task.isRunning && task.lastResumedAt) {
        finalDuration += Math.floor(
          (now.getTime() - task.lastResumedAt.getTime()) / 1000
        )
      }

      let taskToSync = null
      if (craftConfig?.isActive && craftConfig.apiUrl && craftConfig.apiKey && craftConfig.folderId) {
        taskToSync = { task: { ...task, id: task.id }, finalDuration }
      }

      return {
        task,
        finalDuration,
        taskToSync,
      }
    })

    // Batch database updates using a transaction
    const updateOperations = updatesAndSyncs.map(({ task, finalDuration }) =>
      prisma.task.update({
        where: { id: task.id },
        data: {
          status: 'COMPLETED',
          endedAt: now,
          totalDuration: finalDuration,
          isRunning: false,
          isCurrent: false,
          dayId: day.id,
          craftSyncStatus: craftConfig?.isActive ? 'pending' : 'synced',
        },
      })
    )

    const completedTasks = await prisma.$transaction(updateOperations)

    const tasksToSync: Array<{ task: any; finalDuration: number }> = updatesAndSyncs
      .map((res) => res.taskToSync)
      .filter((t): t is { task: any; finalDuration: number } => t !== null)

    // Trigger Craft sync in background (fire and forget)
    if (tasksToSync.length > 0 && craftConfig) {
      const decryptedApiKey = craftConfig.apiKey ? decrypt(craftConfig.apiKey) : null
      if (decryptedApiKey) {
        syncTasksToCraftBackground(
          craftConfig.apiUrl ?? '',
          decryptedApiKey,
          craftConfig.folderId ?? '',
          tasksToSync,
          now,
          timeZone
        )
      }
    }

    // Get the completed day with tasks
    const completedDay = await prisma.day.findUnique({
      where: { id: day.id },
      include: {
        tasks: true,
      },
    })

    return NextResponse.json({
      day: completedDay,
      message: `Day completed with ${completedTasks.length} tasks`,
      craftSync: tasksToSync.length > 0 ? {
        pending: true,
        count: tasksToSync.length,
      } : null,
    })
  } catch (error) {
    console.error('Complete day error:', error)
    return NextResponse.json(
      { error: 'Failed to complete day' },
      { status: 500 }
    )
  }
}

// Background sync function - runs after response is sent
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
            {
              ...task,
              totalDuration: finalDuration,
              endedAt,
            },
            task.craftDocId || undefined,
            existingContent,
            timeZone,
            false, // updateMode = false for new completions
            existingBlockIds
          )

          // Update task with sync result
          await prisma.task.update({
            where: { id: task.id },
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
          console.error('Background Craft sync error for task:', task.id, error)

          // Mark as failed
          await prisma.task.update({
            where: { id: task.id },
            data: {
              craftSyncStatus: 'failed',
              craftSyncError: error instanceof Error ? error.message : 'Unknown error',
            },
          })
        }
      })
    )
  } catch (error) {
    console.error('Background sync error:', error)
  }
}
