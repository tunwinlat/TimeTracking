import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { apiRateLimiter, strictRateLimiter } from './lib/rate-limiter'

// Paths that require stricter rate limiting
const strictPaths = [
  '/api/auth/login',
  '/api/auth/setup',
  '/api/admin/users',
  '/api/auth/change-password',
]

export async function middleware(request: NextRequest) {
  // Only apply rate limiting to API routes
  if (!request.nextUrl.pathname.startsWith('/api/')) {
    return NextResponse.next()
  }

  // Get client IP. Prefer Cloudflare's verified header when behind Cloudflare,
  // otherwise fall back to Next.js verified request.ip to prevent spoofing.
  const ip = request.headers.get('cf-connecting-ip') || request.ip || 'unknown'

  const path = request.nextUrl.pathname

  try {
    // Use stricter rate limiting for sensitive endpoints
    if (strictPaths.some(p => path.startsWith(p))) {
      await strictRateLimiter.consume(ip)
    } else {
      await apiRateLimiter.consume(ip)
    }
    
    return NextResponse.next()
  } catch {
    return NextResponse.json(
      { error: 'Too many requests. Please try again later.' },
      { status: 429 }
    )
  }
}

export const config = {
  matcher: '/api/:path*',
}
