import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateSession, hashPassword } from '@/lib/auth'
import { updateUserSchema } from '@/lib/validation'

// Middleware to check if user is admin
async function requireAdmin(request: NextRequest) {
  const token = request.cookies.get('session-token')?.value
  if (!token) {
    return { error: 'Not authenticated', status: 401 }
  }

  const user = await validateSession(token)
  if (!user) {
    return { error: 'Invalid session', status: 401 }
  }

  if (!user.isAdmin) {
    return { error: 'Admin access required', status: 403 }
  }

  return { user }
}

// Update user (admin only)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request)
  if ('error' in auth) {
    return NextResponse.json(
      { error: auth.error },
      { status: auth.status }
    )
  }

  try {
    const { id: userId } = await params
    const body = await request.json()
    const result = updateUserSchema.safeParse(body)

    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid input', details: result.error.flatten() },
        { status: 400 }
      )
    }

    const { username, email, isAdmin, isActive, password } = result.data

    // Prevent self-lockout
    if (userId === auth.user.id) {
      if (isAdmin === false) {
        return NextResponse.json(
          { error: 'Cannot remove admin role from your own account' },
          { status: 400 }
        )
      }
      if (isActive === false) {
        return NextResponse.json(
          { error: 'Cannot deactivate your own account' },
          { status: 400 }
        )
      }
    }

    const updateData: any = {}
    if (username !== undefined) updateData.username = username
    if (email !== undefined) updateData.email = email
    if (isAdmin !== undefined) updateData.isAdmin = isAdmin
    if (isActive !== undefined) updateData.isActive = isActive
    if (password) {
      updateData.passwordHash = await hashPassword(password)
    }

    let user
    if (password) {
      // Invalidate all sessions when password is changed
      const results = await prisma.$transaction([
        prisma.user.update({
          where: { id: userId },
          data: updateData,
          select: {
            id: true,
            username: true,
            email: true,
            isAdmin: true,
            isActive: true,
            createdAt: true,
            updatedAt: true,
          },
        }),
        prisma.session.deleteMany({
          where: { userId },
        }),
      ])
      user = results[0]
    } else {
      user = await prisma.user.update({
        where: { id: userId },
        data: updateData,
        select: {
          id: true,
          username: true,
          email: true,
          isAdmin: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
        },
      })
    }

    return NextResponse.json({ user })
  } catch (error) {
    console.error('Update user error:', error)
    return NextResponse.json(
      { error: 'Failed to update user' },
      { status: 500 }
    )
  }
}

// Delete user (admin only)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request)
  if ('error' in auth) {
    return NextResponse.json(
      { error: auth.error },
      { status: auth.status }
    )
  }

  try {
    const { id: userId } = await params

    // Prevent deleting yourself
    if (userId === auth.user.id) {
      return NextResponse.json(
        { error: 'Cannot delete your own account' },
        { status: 400 }
      )
    }

    await prisma.user.delete({
      where: { id: userId },
    })

    return NextResponse.json({ message: 'User deleted successfully' })
  } catch (error) {
    console.error('Delete user error:', error)
    return NextResponse.json(
      { error: 'Failed to delete user' },
      { status: 500 }
    )
  }
}
