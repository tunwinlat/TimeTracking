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
    // Check if users already exist
    const userCount = await prisma.user.count()
    if (userCount > 0) {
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

    // Fast path: Check if username or email already exists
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

    // Hash password (expensive operation)
    const passwordHash = await hashPassword(password)

    // Strict check and write in a single transaction
    const user = await prisma.$transaction(async (tx) => {
      // Re-check user count to prevent concurrent setups
      const txUserCount = await tx.user.count()
      if (txUserCount > 0) {
        throw new Error('SETUP_ALREADY_COMPLETED')
      }

      // Re-check for conflicting username or email
      const txExistingUser = await tx.user.findFirst({
        where: {
          OR: [{ username }, { email }],
        },
      })

      if (txExistingUser) {
        throw new Error('USER_ALREADY_EXISTS')
      }

      // Create admin user
      return tx.user.create({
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
    })

    return NextResponse.json({
      message: 'Admin user created successfully',
      user,
    })
  } catch (error) {
    console.error('Setup error:', error instanceof Error ? error.message : 'Unknown error')

    if (error instanceof Error) {
      if (error.message === 'SETUP_ALREADY_COMPLETED') {
        return NextResponse.json(
          { error: 'Setup already completed' },
          { status: 403 }
        )
      }
      if (error.message === 'USER_ALREADY_EXISTS') {
        return NextResponse.json(
          { error: 'Username or email already exists' },
          { status: 409 }
        )
      }
    }

    return NextResponse.json(
      { error: 'Failed to create admin user' },
      { status: 500 }
    )
  }
}
