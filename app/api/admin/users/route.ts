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

    // Fast path check to prevent CPU DoS before hashing password
    const existingUserFast = await prisma.user.findFirst({
      where: {
        OR: [{ username }, { email }],
      },
    })

    if (existingUserFast) {
      return NextResponse.json(
        { error: 'Username or email already exists' },
        { status: 409 }
      )
    }

    // Hash password (expensive operation)
    const passwordHash = await hashPassword(password)

    // Execute strict check and creation in a transaction to prevent TOCTOU
    const user = await prisma.$transaction(async (tx) => {
      const existingUserStrict = await tx.user.findFirst({
        where: {
          OR: [{ username }, { email }],
        },
      })

      if (existingUserStrict) {
        throw new Error('Username or email already exists')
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
  } catch (error) {
    if (error instanceof Error && error.message === 'Username or email already exists') {
      return NextResponse.json(
        { error: error.message },
        { status: 409 }
      )
    }
    console.error('Create user error:', error)
    return NextResponse.json(
      { error: 'Failed to create user' },
      { status: 500 }
    )
  }
}
