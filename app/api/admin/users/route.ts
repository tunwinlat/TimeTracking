import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateSession, hashPassword } from '@/lib/auth'
import { createUserSchema } from '@/lib/validation'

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

// Get all users (admin only)
export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request)
  if ('error' in auth) {
    return NextResponse.json(
      { error: auth.error },
      { status: auth.status }
    )
  }

  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        username: true,
        email: true,
        isAdmin: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    })

    return NextResponse.json({ users })
  } catch (error) {
    console.error('Get users error:', error)
    return NextResponse.json(
      { error: 'Failed to get users' },
      { status: 500 }
    )
  }
}

// Create new user (admin only)
export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request)
  if ('error' in auth) {
    return NextResponse.json(
      { error: auth.error },
      { status: auth.status }
    )
  }

  try {
    const body = await request.json()
    const result = createUserSchema.safeParse(body)

    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid input', details: result.error.flatten() },
        { status: 400 }
      )
    }

    const { username, email, password, isAdmin = false } = result.data

    // Check if username or email already exists
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [{ username }, { email }],
      },
    })

    if (existingUser) {
      return NextResponse.json(
        { error: 'Username or email already exists' },
        { status: 409 }
      )
    }

    // Create user
    // Expensive operation is performed outside the transaction
    const passwordHash = await hashPassword(password)

    // Strict check and write in transaction to prevent TOCTOU race condition
    try {
      const user = await prisma.$transaction(async (tx) => {
        const strictExisting = await tx.user.findFirst({
          where: { OR: [{ username }, { email }] }
        })
        if (strictExisting) {
          throw new Error('USER_ALREADY_EXISTS')
        }

        return await tx.user.create({
          data: {
            username,
            email,
            passwordHash,
            isAdmin,
          },
          select: {
            id: true,
            username: true,
            email: true,
            isAdmin: true,
            isActive: true,
            createdAt: true,
          },
        })
      })

      return NextResponse.json({ user })
    } catch (txError) {
      if (txError instanceof Error && txError.message === 'USER_ALREADY_EXISTS') {
        return NextResponse.json(
          { error: 'Username or email already exists' },
          { status: 409 }
        )
      }
      throw txError
    }
  } catch (error) {
    console.error('Create user error:', error)
    return NextResponse.json(
      { error: 'Failed to create user' },
      { status: 500 }
    )
  }
}
