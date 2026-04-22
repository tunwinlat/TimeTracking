import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateSession } from '@/lib/auth'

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

    const { id: riskId } = await params

    // 1. & 2. Get the risk, project info, any existing active task, and other current/running tasks concurrently
    const [risk, existingTask, tasksToUpdate] = await Promise.all([
      prisma.risk.findFirst({
        where: {
          id: riskId,
          project: { userId: user.id }
        },
        include: { project: true }
      }),
      prisma.task.findFirst({
        where: {
          userId: user.id,
          riskId: riskId,
          status: 'ACTIVE'
        }
      }),
      prisma.task.findMany({
        where: {
          userId: user.id,
          OR: [{ isCurrent: true }, { isRunning: true }]
        }
      })
    ])

    if (!risk) {
      return NextResponse.json({ error: 'Risk not found' }, { status: 404 })
    }

    const updateOperations: any[] = []
    const now = new Date()

    let taskId = existingTask?.id

    if (!existingTask) {
      // 3. Create a new task for this risk mitigation if it doesn't exist
      // We do this outside the transaction so we have the ID to exclude from updates,
      // or we can just filter it out from tasksToUpdate memory array.
      // Since it's a new task, it wouldn't be in tasksToUpdate anyway.
      const newTask = await prisma.task.create({
        data: {
          userId: user.id,
          projectId: risk.projectId,
          riskId: risk.id,
          title: `Mitigation: ${risk.title}`,
          notes: `Tracking risk mitigation for: ${risk.title}\nLikelihood: ${risk.likelihood}, Impact: ${risk.impact}\n\nPlan: ${risk.mitigationPlan}`,
          startedAt: now,
          isRunning: true,
          lastResumedAt: now,
          isCurrent: true
        }
      })
      taskId = newTask.id
    }

    // 4. Switch to this task (handles pausing others if necessary)
    
    // Process all other tasks that need updates (not the target task)
    for (const t of tasksToUpdate) {
      if (t.id === taskId) continue; // Skip target task

      const updateData: any = { isCurrent: false }

      if (t.isRunning) {
        updateData.isRunning = false
        if (t.lastResumedAt) {
          const sessionDuration = Math.floor((now.getTime() - t.lastResumedAt.getTime()) / 1000)
          updateData.totalDuration = t.totalDuration + sessionDuration
        }
      }

      updateOperations.push(prisma.task.update({
        where: { id: t.id },
        data: updateData
      }))
    }

    // If task already existed, add its update to the transaction
    // If it was newly created, it's already set up correctly, but returning it via transaction ensures consistency
    updateOperations.push(prisma.task.update({
      where: { id: taskId! },
      data: {
        isCurrent: true,
        isRunning: true,
        lastResumedAt: now
      }
    }))

    // ⚡ Bolt Performance Optimization:
    // Execute multiple sequential database updates using a single transaction to reduce network and database round-trips.
    // The target task is always pushed last, allowing us to easily retrieve it from the results array.
    const results = await prisma.$transaction(updateOperations)
    const updatedTask = results[results.length - 1]

    return NextResponse.json({ task: updatedTask })
  } catch (error) {
    console.error('Track risk error:', error)
    return NextResponse.json({ error: 'Failed to start tracking risk' }, { status: 500 })
  }
}
