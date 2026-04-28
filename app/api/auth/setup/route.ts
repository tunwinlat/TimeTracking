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
    if (error instanceof Error && error.message === 'Username or email already exists') {
      return NextResponse.json(
        { error: error.message },
        { status: 409 }
      )
    }
    console.error('Setup error:', error instanceof Error ? error.message : 'Unknown error')
    return NextResponse.json(
      { error: 'Failed to create admin user' },
      { status: 500 }
    )
  }
}
