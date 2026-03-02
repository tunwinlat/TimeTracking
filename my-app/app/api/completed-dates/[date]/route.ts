import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateSession } from '@/lib/auth'
import { deleteCraftDocument, deleteCraftFolder } from '@/lib/craft'

// Delete all tasks for a specific date
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ date: string }> }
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

    const { date: dateStr } = await params

    // Get user with craft config
    const userWithConfig = await prisma.user.findUnique({
      where: { id: user.id },
      include: { craftConfig: true },
    })

    // Find all completed tasks for this date
    const startOfDay = new Date(dateStr)
    startOfDay.setHours(0, 0, 0, 0)
    
    const endOfDay = new Date(dateStr)
    endOfDay.setHours(23, 59, 59, 999)

    const tasks = await prisma.task.findMany({
      where: {
        userId: user.id,
        status: 'COMPLETED',
        endedAt: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
    })

    if (tasks.length === 0) {
      return NextResponse.json(
        { error: 'No tasks found for this date' },
        { status: 404 }
      )
    }

    // Collect unique folder IDs for Craft deletion
    const folderIds = new Set<string>()
    const craftConfig = userWithConfig?.craftConfig

    // Delete documents from Craft
    if (craftConfig?.isActive && craftConfig.apiUrl && craftConfig.apiKey) {
      for (const task of tasks) {
        if (task.craftDocId) {
          try {
            await deleteCraftDocument(
              craftConfig.apiUrl,
              craftConfig.apiKey,
              task.craftDocId
            )
          } catch (craftError) {
            console.error('Failed to delete Craft document:', craftError)
          }
        }
        if (task.craftFolderId) {
          folderIds.add(task.craftFolderId)
        }
      }

      // Delete folders from Craft
      for (const folderId of folderIds) {
        try {
          await deleteCraftFolder(
            craftConfig.apiUrl,
            craftConfig.apiKey,
            folderId
          )
        } catch (craftError) {
          console.error('Failed to delete Craft folder:', craftError)
        }
      }
    }

    // Delete all tasks from database
    await prisma.task.deleteMany({
      where: {
        userId: user.id,
        status: 'COMPLETED',
        endedAt: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
    })

    return NextResponse.json({ 
      message: 'Date and all tasks deleted successfully',
      deletedCount: tasks.length,
    })
  } catch (error) {
    console.error('Delete date error:', error)
    return NextResponse.json(
      { error: 'Failed to delete date' },
      { status: 500 }
    )
  }
}
