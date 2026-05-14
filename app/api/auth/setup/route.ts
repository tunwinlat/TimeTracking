import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { hashPassword } from '@/lib/auth'
import { registerSchema } from '@/lib/validation'

// Check if setup is needed (no users exist)
export async function GET() {
  try {
    const userCount = await prisma.user.count()
    return NextResponse.json({ needsSetup: userCount === 0 })
  } catch (error) {
    console.error('Setup check error:', error instanceof Error ? error.message : 'Unknown error')
    return NextResponse.json(
      { error: 'Failed to check setup status' },
      { status: 500 }
    )
  }
}

// Create admin user during setup
export async function POST(request: NextRequest) {
  try {
    // Fast path: Check if users already exist to prevent DoS via expensive hashing
    const initialUserCount = await prisma.user.count()
    if (initialUserCount > 0) {
      return NextResponse.json(
        { error: 'Setup already completed' },
        { status: 403 }
      )
    }

    const body = await request.json()
    const result = registerSchema.safeParse(body)

    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid input', details: result.error.flatten() },
        { status: 400 }
      )
    }

    const { username, email, password } = result.data

    // Wrap in a Serializable transaction to prevent TOCTOU race conditions
    const user = await prisma.$transaction(async (tx) => {
      // Check again inside transaction to prevent race conditions
      const userCount = await tx.user.count()
      if (userCount > 0) {
        throw new Error('SETUP_COMPLETED')
      }

      // Check if username or email already exists
      const existingUser = await tx.user.findFirst({
        where: {
          OR: [{ username }, { email }],
        },
      })

      if (existingUser) {
        throw new Error('USER_EXISTS')
      }

      // Hash password only after confirming we will create the user
      const passwordHash = await hashPassword(password)

      // Create admin user
      return await tx.user.create({
        data: {
          username,
          email,
          passwordHash,
          isAdmin: true,
        },
        select: {
          id: true,
          username: true,
          email: true,
          isAdmin: true,
        },
      })
    }, {
      isolationLevel: 'Serializable'
    })

    return NextResponse.json({
      message: 'Admin user created successfully',
      user,
    })
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    console.error('Setup error:', errorMessage)

    if (errorMessage === 'SETUP_COMPLETED') {
      return NextResponse.json(
        { error: 'Setup already completed' },
        { status: 403 }
      )
    }

    if (errorMessage === 'USER_EXISTS') {
      return NextResponse.json(
        { error: 'Username or email already exists' },
        { status: 409 }
      )
    }

    return NextResponse.json(
      { error: 'Failed to create admin user' },
      { status: 500 }
    )
  }
}
