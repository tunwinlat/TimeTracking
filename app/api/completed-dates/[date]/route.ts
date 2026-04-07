import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateSession } from '@/lib/auth'
import { deleteCraftDocument, deleteCraftFolder } from '@/lib/craft'
import { decrypt } from '@/lib/encryption'
import { dateStringSchema } from '@/lib/validation'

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

    const dateValidation = dateStringSchema.safeParse(dateStr)
    if (!dateValidation.success) {
      return NextResponse.json(
        { error: 'Invalid date format. Use YYYY-MM-DD' },
        { status: 400 }
      )
    }

    // Get timezone from query parameter
    const { searchParams } = new URL(request.url)
    const timeZone = searchParams.get('tz') || undefined

    // Calculate start and end of the day in the user's timezone
    const { startOfDay, endOfDay } = getDayBounds(dateStr, timeZone)

    // Run independent database queries concurrently
    const [userWithConfig, tasks] = await Promise.all([
      // Get user with craft config
      prisma.user.findUnique({
        where: { id: user.id },
        include: { craftConfig: true },
      }),
      // Find all completed tasks for this date (in user's timezone)
      prisma.task.findMany({
        where: {
          userId: user.id,
          status: 'COMPLETED',
          endedAt: {
            gte: startOfDay,
            lte: endOfDay,
          },
        },
      })
    ])

    if (tasks.length === 0) {
      return NextResponse.json(
        { error: 'No tasks found for this date' },
        { status: 404 }
      )
    }

    // Collect unique folder IDs and documents to delete for Craft
    const craftConfig = userWithConfig?.craftConfig

    // Delete documents from Craft
    if (craftConfig?.isActive && craftConfig.apiUrl && craftConfig.apiKey) {
      const decryptedApiKey = decrypt(craftConfig.apiKey)

      // Collect folder IDs and docs in a single pass to avoid multiple array iterations
      const { folderIds, docsToDelete } = tasks.reduce(
        (acc, task) => {
          if (task.craftFolderId) {
            acc.folderIds.add(task.craftFolderId)
          }
          if (task.craftDocId) {
            acc.docsToDelete.push(task)
          }
          return acc
        },
        { folderIds: new Set<string>(), docsToDelete: [] as typeof tasks }
      )

      // Delete all documents concurrently
      if (docsToDelete.length > 0) {
        await Promise.allSettled(
          docsToDelete.map(async (task) => {
            try {
              await deleteCraftDocument(
                craftConfig.apiUrl!,
                decryptedApiKey,
                task.craftDocId!
              )
            } catch (craftError) {
              console.error('Failed to delete Craft document:', craftError)
            }
          })
        )
      }

      // Delete all folders concurrently
      if (folderIds.size > 0) {
        await Promise.allSettled(
          Array.from(folderIds).map(async (folderId) => {
            try {
              await deleteCraftFolder(
                craftConfig.apiUrl!,
                decryptedApiKey,
                folderId
              )
            } catch (craftError) {
              console.error('Failed to delete Craft folder:', craftError)
            }
          })
        )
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

// Calculate the start and end of a day in a given timezone
function getDayBounds(dateStr: string, timeZone?: string): { startOfDay: Date; endOfDay: Date } {
  if (!timeZone) {
    // Fallback to UTC behavior
    const startOfDay = new Date(dateStr)
    startOfDay.setHours(0, 0, 0, 0)
    
    const endOfDay = new Date(dateStr)
    endOfDay.setHours(23, 59, 59, 999)
    
    return { startOfDay, endOfDay }
  }

  // Parse the date string (YYYY-MM-DD)
  const [year, month, day] = dateStr.split('-').map(Number)
  
  // Create a date object for midnight in the target timezone
  // We use a string format that will be interpreted correctly
  const startOfDayStr = `${dateStr}T00:00:00`
  const endOfDayStr = `${dateStr}T23:59:59.999`
  
  // Create dates and adjust for timezone
  const startOfDay = new Date(startOfDayStr)
  const endOfDay = new Date(endOfDayStr)
  
  // Adjust for timezone offset
  // Get the timezone offset in minutes
  const getTimezoneOffset = (date: Date, tz: string): number => {
    const utcDate = new Date(date.toLocaleString('en-US', { timeZone: 'UTC' }))
    const tzDate = new Date(date.toLocaleString('en-US', { timeZone: tz }))
    return (utcDate.getTime() - tzDate.getTime()) / (1000 * 60)
  }
  
  const offsetMinutes = getTimezoneOffset(startOfDay, timeZone)
  
  // Adjust the dates by the offset to get UTC equivalents of local midnight and 23:59:59
  startOfDay.setMinutes(startOfDay.getMinutes() + offsetMinutes)
  endOfDay.setMinutes(endOfDay.getMinutes() + offsetMinutes)
  
  return { startOfDay, endOfDay }
}
