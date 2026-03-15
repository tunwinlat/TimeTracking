import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateSession } from '@/lib/auth'
import { deleteCraftDocument } from '@/lib/craft'
import { decrypt } from '@/lib/encryption'

// Delete a completed task
export async function DELETE(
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
        status: 'COMPLETED',
      },
      include: {
        user: {
          include: {
            craftConfig: true,
          },
        },
      },
    })

    if (!task) {
      return NextResponse.json(
        { error: 'Task not found' },
        { status: 404 }
      )
    }

    // Delete from Craft if document exists
    const craftConfig = task.user.craftConfig
    if (task.craftDocId && craftConfig?.isActive && craftConfig.apiUrl && craftConfig.apiKey) {
      try {
        const decryptedApiKey = decrypt(craftConfig.apiKey)
        await deleteCraftDocument(
          craftConfig.apiUrl,
          decryptedApiKey,
          task.craftDocId
        )
      } catch (craftError) {
        console.error('Failed to delete Craft document:', craftError)
        // Continue even if Craft deletion fails
      }
    }

    // Delete from database
    await prisma.task.delete({
      where: { id: taskId },
    })

    return NextResponse.json({ message: 'Task deleted successfully' })
  } catch (error) {
    console.error('Delete task error:', error)
    return NextResponse.json(
      { error: 'Failed to delete task' },
      { status: 500 }
    )
  }
}
