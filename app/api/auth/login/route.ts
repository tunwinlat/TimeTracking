import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { verifyPassword, createSession, deleteSession } from '@/lib/auth'
import { loginSchema } from '@/lib/validation'
import { loginRateLimiter, loginIpRateLimiter } from '@/lib/rate-limiter'
import crypto from 'crypto'

// Dummy hash for timing attack prevention
const DUMMY_HASH = '$2a$12$abcdefghijklmnopqrstuuxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx'

export async function POST(request: NextRequest) {
  try {
    // Get client IP for rate limiting
    // Prioritize request.ip, then the last IP in x-forwarded-for (appended by proxy), then x-real-ip
    const forwardedFor = request.headers.get('x-forwarded-for')
    const ip = request.ip ||
               (forwardedFor ? forwardedFor.split(',').pop()?.trim() : undefined) ||
               request.headers.get('x-real-ip') ||
               'unknown'

    // Check IP-based rate limit first
    try {
      await loginIpRateLimiter.consume(ip)
    } catch {
      return NextResponse.json(
        { error: 'Too many requests from this IP. Please try again later.' },
        { status: 429 }
      )
    }

    const body = await request.json()
    const result = loginSchema.safeParse(body)

    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid input' },
        { status: 400 }
      )
    }

    const { username, password } = result.data

    // Check username-based rate limit
    try {
      await loginRateLimiter.consume(username)
    } catch {
      return NextResponse.json(
        { error: 'Too many failed attempts. Please try again later.' },
        { status: 429 }
      )
    }

    // Find user
    const user = await prisma.user.findUnique({
      where: { username },
    })

    // Use dummy hash for non-existent users to prevent timing attacks
    const hashToCompare = user?.passwordHash || DUMMY_HASH
    
    // Always perform bcrypt comparison (prevents timing attacks)
    const isValid = await verifyPassword(password, hashToCompare)

    // Now check if user exists and is active
    if (!user || !user.isActive || !isValid) {
      // Add small random delay to further prevent timing analysis
      await new Promise(resolve => setTimeout(resolve, crypto.randomInt(50, 100)))
      return NextResponse.json(
        { error: 'Invalid credentials' },
        { status: 401 }
      )
    }

    // Reset rate limit on successful login
    await loginRateLimiter.delete(username)

    // CRITICAL: Clear any existing session token to prevent session fixation
    const existingToken = request.cookies.get('session-token')?.value
    if (existingToken) {
      await deleteSession(existingToken)
    }

    // Create new session with fresh token
    const token = await createSession(user.id)

    // Set cookie
    const response = NextResponse.json({
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        isAdmin: user.isAdmin,
      },
    })

    // Check if request is coming through HTTPS (including via proxy)
    const forwardedProto = request.headers.get('x-forwarded-proto')
    const isHttps = forwardedProto === 'https' || request.url.startsWith('https://')
    
    // For HTTPS or proxied HTTPS, we need sameSite='none' and secure=true
    // For HTTP, we use sameSite='lax' and secure=false
    const useSecure = isHttps
    const sameSite = useSecure ? 'none' as const : 'lax' as const
    
    response.cookies.set('session-token', token, {
      httpOnly: true,
      secure: useSecure,
      sameSite: sameSite,
      maxAge: 60 * 60 * 24 * 7, // 7 days
      path: '/',
    })

    return response
  } catch (error) {
    console.error('Login error:', error)
    return NextResponse.json(
      { error: 'Failed to login' },
      { status: 500 }
    )
  }
}
