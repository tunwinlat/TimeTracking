import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateSession } from '@/lib/auth'
import { updateUserSchema } from '@/lib/validation'

// PATCH /api/user — update the current user's profile
export async function PATCH(request: NextRequest) {
  try {
    const token = request.cookies.get('session-token')?.value
    if (!token) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    const user = await validateSession(token)
    if (!user) {
      return NextResponse.json({ error: 'Invalid session' }, { status: 401 })
    }

    const body = await request.json()
    const result = updateUserSchema.safeParse(body)

    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid input', details: result.error.flatten() },
        { status: 400 }
      )
    }

    const { timeZone } = result.data
    const updateData: any = {}
    if (timeZone !== undefined) updateData.timeZone = timeZone

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: updateData,
      select: { id: true, username: true, email: true, isAdmin: true, timeZone: true },
    })

    return NextResponse.json({ user: updated })
  } catch (error) {
    console.error('Update user error:', error)
    return NextResponse.json({ error: 'Failed to update user' }, { status: 500 })
  }
}
