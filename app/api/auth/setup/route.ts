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

    // Fast-path check for existing username/email before expensive hashing to prevent CPU DoS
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

    // Hash password AFTER fast checks but BEFORE transaction to avoid keeping tx open during expensive operation
    const passwordHash = await hashPassword(password)

    // Use transaction with Serializable isolation level to prevent TOCTOU race conditions.
    // However, Prisma SQLite does not support setting transaction isolation levels dynamically.
    // Instead, since it is a single creation and we need strict correctness:
    // We execute standard read checks followed by the write within the transaction block.
    // Due to the synchronous file lock nature of SQLite, standard sequential transactions
    // generally serialize safely.
    const user = await prisma.$transaction(async (tx) => {
      // Strict check inside transaction
      const txUserCount = await tx.user.count()
      if (txUserCount > 0) {
        throw new Error('Setup already completed')
      }

      // Check if username or email already exists
      const existingUser = await tx.user.findFirst({
        where: {
          OR: [{ username }, { email }],
        },
      })

      if (existingUser) {
        throw new Error('Username or email already exists')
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

    // Handle specific errors thrown from within the transaction
    if (error instanceof Error) {
      if (error.message === 'Setup already completed') {
        return NextResponse.json(
          { error: 'Setup already completed' },
          { status: 403 }
        )
      }
      if (error.message === 'Username or email already exists') {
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
