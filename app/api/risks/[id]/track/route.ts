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

    // 1. & 2. Get the risk, project info, and any existing active task concurrently
    const [risk, existingTask] = await Promise.all([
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
      })
    ])

    if (!risk) {
      return NextResponse.json({ error: 'Risk not found' }, { status: 404 })
    }

    let task = existingTask

    if (!task) {
      // 3. Create a new task for this risk mitigation
      task = await prisma.task.create({
        data: {
          userId: user.id,
          projectId: risk.projectId,
          riskId: risk.id,
          title: `Mitigation: ${risk.title}`,
          notes: `Tracking risk mitigation for: ${risk.title}\nLikelihood: ${risk.likelihood}, Impact: ${risk.impact}\n\nPlan: ${risk.mitigationPlan}`,
          startedAt: new Date(),
          isRunning: true,
          lastResumedAt: new Date(),
          isCurrent: true
        }
      })
    }

    // 4. Switch to this task (handles pausing others if necessary)
    // We can call our switch logic directly here or via internal helper
    
    // Deactivate all other "current" tasks for this user
    await prisma.task.updateMany({
      where: { userId: user.id, id: { not: task.id }, isCurrent: true },
      data: { isCurrent: false }
    })

    // If another task is running, we should pause it.
    // However, our standard logic is often that only one task is running.
    // Let's pause any other running tasks.
    const runningTasks = await prisma.task.findMany({
      where: { userId: user.id, isRunning: true, id: { not: task.id } }
    })

    if (runningTasks.length > 0) {
      const now = new Date()
      await prisma.$transaction(
        runningTasks.map((rt) => {
          const sessionDuration = Math.floor((now.getTime() - rt.lastResumedAt!.getTime()) / 1000)
          return prisma.task.update({
            where: { id: rt.id },
            data: {
              isRunning: false,
              totalDuration: rt.totalDuration + sessionDuration
            }
          })
        })
      )
    }

    // Now set our target task to running and current
    const updatedTask = await prisma.task.update({
      where: { id: task.id },
      data: {
        isCurrent: true,
        isRunning: true,
        lastResumedAt: new Date()
      }
    })

    return NextResponse.json({ task: updatedTask })
  } catch (error) {
    console.error('Track risk error:', error)
    return NextResponse.json({ error: 'Failed to start tracking risk' }, { status: 500 })
  }
}
