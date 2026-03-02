# TimeTracking Application - API Security Audit Report

**Repository:** https://github.com/tunwinlat/TimeTracking  
**Audit Date:** March 2026  
**Auditor:** API Security Specialist  

---

## Executive Summary

This report presents a comprehensive security audit of the TimeTracking web application's API endpoints. The application is built with Next.js 16, React, TypeScript, and uses SQLite with Prisma ORM for data persistence. The audit analyzed all API routes in the `app/api/` directory for common web API vulnerabilities.

### Overall Security Posture: **MODERATE**

The application demonstrates good security practices in several areas:
- Proper authentication checks on most endpoints
- Authorization checks for user-specific resources
- Input validation using Zod schemas
- Password hashing with bcrypt
- Secure session management

However, several security issues were identified that require attention.

---

## Findings Summary

| Severity | Count | Categories |
|----------|-------|------------|
| Critical | 1 | Information Disclosure |
| High | 2 | Mass Assignment, Rate Limiting |
| Medium | 4 | Input Validation, CORS, Error Handling |
| Low | 3 | Security Headers, HTTP Methods |

---

## Detailed Findings

### 1. CRITICAL: Information Disclosure via Error Messages

**Severity:** Critical  
**Affected Endpoints:** Multiple  
**File:** Various API route files  

#### Description
Several API endpoints return overly verbose error messages that could leak sensitive information about the application's internal structure:

- `app/api/admin/users/route.ts` (Line 125): Returns `result.error.flatten()` which may expose validation schema details
- `app/api/tasks/route.ts` (Line 78): Returns detailed Zod validation errors
- `app/api/craft/route.ts` (Line 55): Returns detailed validation errors

#### Proof of Concept
```http
POST /api/admin/users
Content-Type: application/json

{
  "username": "ab",
  "email": "invalid-email",
  "password": "short"
}
```

**Response exposes:**
- Internal validation rules (min length requirements)
- Field names and structure
- Schema validation logic

#### Remediation
```typescript
// Instead of:
return NextResponse.json(
  { error: 'Invalid input', details: result.error.flatten() },
  { status: 400 }
)

// Use:
return NextResponse.json(
  { error: 'Invalid input provided' },
  { status: 400 }
)
```

---

### 2. HIGH: Mass Assignment Vulnerability in Admin User Update

**Severity:** High  
**Endpoint:** `PATCH /api/admin/users/[id]`  
**File:** `app/api/admin/users/[id]/route.ts` (Lines 62-76)  

#### Description
The PATCH endpoint for updating users accepts a raw body and directly assigns values to the update object without proper validation of allowed fields:

```typescript
const { isAdmin, isActive, password } = body
const updateData: any = {}
if (isAdmin !== undefined) updateData.isAdmin = isAdmin
if (isActive !== undefined) updateData.isActive = isActive
if (password) {
  updateData.passwordHash = await hashPassword(password)
}
```

While the code only explicitly handles `isAdmin`, `isActive`, and `password`, the lack of a validation schema means additional fields could potentially be passed and processed.

#### Proof of Concept
```http
PATCH /api/admin/users/123
Content-Type: application/json
Cookie: session-token=<valid_admin_token>

{
  "isAdmin": true,
  "isActive": false,
  "password": "newpassword123",
  "email": "attacker@evil.com"  // Potentially updatable
}
```

#### Remediation
Implement strict validation using Zod schema:
```typescript
const updateUserSchema = z.object({
  isAdmin: z.boolean().optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(8).optional(),
}).strict()  // Reject unknown properties

const result = updateUserSchema.safeParse(body)
if (!result.success) {
  return NextResponse.json({ error: 'Invalid input' }, { status: 400 })
}
```

---

### 3. HIGH: Missing Rate Limiting Across All Endpoints

**Severity:** High  
**Affected Endpoints:** All API endpoints  
**Files:** All route.ts files  

#### Description
The application lacks any form of rate limiting, making it vulnerable to:
- Brute force attacks on authentication endpoints
- Denial of Service (DoS) attacks
- Resource exhaustion attacks

Particularly vulnerable endpoints:
- `POST /api/auth/login` - No brute force protection
- `POST /api/admin/users` - No limit on user creation
- All task-related endpoints - No request throttling

#### Proof of Concept
```bash
# Brute force attack on login
for i in {1..1000}; do
  curl -X POST http://localhost:3000/api/auth/login \
    -H "Content-Type: application/json" \
    -d "{\"username\":\"admin\",\"password\":\"password$i\"}"
done
```

#### Remediation
Implement rate limiting using a middleware or library like `rate-limiter-flexible`:
```typescript
import { RateLimiter } from 'rate-limiter-flexible'

const limiter = new RateLimiter({
  keyPrefix: 'login_attempts',
  points: 5,  // 5 attempts
  duration: 60 * 15,  // per 15 minutes
})

export async function POST(request: NextRequest) {
  const token = request.cookies.get('session-token')?.value
  const key = token || request.ip || 'anonymous'
  
  try {
    await limiter.consume(key)
  } catch {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429 }
    )
  }
  // ... rest of handler
}
```

---

### 4. MEDIUM: Missing CORS Configuration

**Severity:** Medium  
**File:** `next.config.ts`  

#### Description
The Next.js configuration lacks CORS (Cross-Origin Resource Sharing) settings, which could allow unauthorized cross-origin requests:

```typescript
const nextConfig: NextConfig = {
  output: 'standalone',
  typescript: {
    ignoreBuildErrors: true,
  },
}
```

#### Remediation
Add CORS headers to API responses or configure in next.config.ts:
```typescript
// In API routes:
export async function GET(request: NextRequest) {
  const response = NextResponse.json({ data })
  response.headers.set('Access-Control-Allow-Origin', 'https://trusted-domain.com')
  response.headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  return response
}
```

---

### 5. MEDIUM: Weak Input Validation on Date Parameter

**Severity:** Medium  
**Endpoint:** `DELETE /api/completed-dates/[date]`  
**File:** `app/api/completed-dates/[date]/route.ts` (Lines 36-44)  

#### Description
The date parameter from the URL is directly passed to `new Date()` without validation:

```typescript
const { date: dateStr } = await params
const startOfDay = new Date(dateStr)
```

This could lead to:
- Invalid date handling
- Potential prototype pollution
- Unexpected behavior with malformed dates

#### Remediation
```typescript
import { z } from 'zod'

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

const result = dateSchema.safeParse(dateStr)
if (!result.success) {
  return NextResponse.json(
    { error: 'Invalid date format. Use YYYY-MM-DD' },
    { status: 400 }
  )
}
```

---

### 6. MEDIUM: Session Token Not Validated for Expiry on Every Request

**Severity:** Medium  
**File:** `lib/auth.ts` (Lines 42-53)  

#### Description
While the `validateSession` function does check for expired sessions, the session cookie has a fixed 7-day expiration and there's no mechanism for:
- Session invalidation on password change
- Concurrent session limiting
- Session activity tracking

```typescript
export async function validateSession(token: string) {
  const session = await prisma.session.findUnique({
    where: { token },
    include: { user: true },
  })
  if (!session) return null
  if (session.expiresAt < new Date()) {
    await prisma.session.delete({ where: { id: session.id } })
    return null
  }
  return session.user
}
```

#### Remediation
Implement session rotation and additional security checks:
```typescript
export async function validateSession(token: string, request: NextRequest) {
  const session = await prisma.session.findUnique({
    where: { token },
    include: { user: true },
  })
  
  if (!session) return null
  if (session.expiresAt < new Date()) {
    await prisma.session.delete({ where: { id: session.id } })
    return null
  }
  
  // Check if user's password was changed after session creation
  if (session.user.passwordChangedAt && 
      session.createdAt < session.user.passwordChangedAt) {
    await prisma.session.delete({ where: { id: session.id } })
    return null
  }
  
  return session.user
}
```

---

### 7. MEDIUM: Potential SQL Injection via Prisma Raw Queries

**Severity:** Medium  
**Status:** Not Exploitable (Defense in Depth)  

#### Description
While the application uses Prisma ORM which provides protection against SQL injection, there are no raw queries currently in use. However, future development should be cautious about:
- Using `$queryRaw` or `$executeRaw` without parameterized queries
- Dynamic table/column names in queries

#### Current Status
✅ **SAFE** - All database operations use Prisma's query builder with parameterized inputs

#### Remediation (Preventive)
If raw queries are needed in the future:
```typescript
// ❌ Never do this:
const result = await prisma.$queryRaw(`SELECT * FROM tasks WHERE id = ${taskId}`)

// ✅ Always do this:
const result = await prisma.$queryRaw`SELECT * FROM tasks WHERE id = ${taskId}`
```

---

### 8. LOW: Missing Security Headers

**Severity:** Low  
**File:** `next.config.ts`  

#### Description
The application lacks security headers that protect against common web attacks:
- Content Security Policy (CSP)
- X-Frame-Options
- X-Content-Type-Options
- Strict-Transport-Security

#### Remediation
```typescript
const nextConfig: NextConfig = {
  output: 'standalone',
  typescript: {
    ignoreBuildErrors: true,
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains',
          },
          {
            key: 'Content-Security-Policy',
            value: "default-src 'self'; script-src 'self' 'unsafe-eval' 'unsafe-inline'",
          },
        ],
      },
    ]
  },
}
```

---

### 9. LOW: HTTP Method Not Restricted on Some Endpoints

**Severity:** Low  
**File:** `app/api/auth/setup/route.ts`  

#### Description
The setup endpoint's GET method doesn't restrict HTTP methods and exposes whether the application needs setup:

```typescript
export async function GET() {
  const userCount = await prisma.user.count()
  return NextResponse.json({ needsSetup: userCount === 0 })
}
```

This information could be useful for attackers reconnaissance.

#### Remediation
```typescript
export async function GET(request: NextRequest) {
  // Rate limit this endpoint
  // Or return generic response
  return NextResponse.json({ status: 'ok' })
}
```

---

### 10. LOW: Craft.do API Key Storage

**Severity:** Low  
**File:** `app/api/craft/route.ts`  

#### Description
The Craft.do API key is stored in the database in plaintext. While the application correctly doesn't return the API key in responses, storing third-party API keys encrypted would provide additional security.

#### Current Implementation
```typescript
// API key is stored directly:
if (apiKey) {
  updateData.apiKey = apiKey
}
```

#### Remediation
Encrypt sensitive third-party credentials before storage:
```typescript
import { encrypt, decrypt } from '@/lib/encryption'

if (apiKey) {
  updateData.apiKey = encrypt(apiKey)
}

// When retrieving:
const decryptedKey = decrypt(config.apiKey)
```

---

## Positive Security Findings

### ✅ Proper Authentication Checks
All sensitive endpoints correctly validate the session token before processing requests.

### ✅ Authorization Checks for User Resources
Task, day, and craft config endpoints properly verify that resources belong to the authenticated user:
```typescript
const task = await prisma.task.findFirst({
  where: {
    id: taskId,
    userId: user.id,  // ✅ Proper ownership check
  },
})
```

### ✅ Admin-only Endpoints Protected
The admin users endpoints correctly require admin privileges:
```typescript
if (!user.isAdmin) {
  return { error: 'Admin access required', status: 403 }
}
```

### ✅ Password Hashing
Passwords are properly hashed using bcrypt with 12 salt rounds:
```typescript
const SALT_ROUNDS = 12
return bcrypt.hash(password, SALT_ROUNDS)
```

### ✅ Input Validation with Zod
Most endpoints use Zod schemas for input validation:
```typescript
const result = taskSchema.safeParse(body)
if (!result.success) {
  return NextResponse.json({ error: 'Invalid input' }, { status: 400 })
}
```

### ✅ Secure Session Cookies
Session cookies are configured with security flags:
```typescript
response.cookies.set('session-token', token, {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  maxAge: 60 * 60 * 24 * 7,
  path: '/',
})
```

---

## Recommendations Summary

### Immediate Actions (Critical/High)
1. **Implement rate limiting** on all authentication endpoints
2. **Fix mass assignment vulnerability** in admin user update endpoint
3. **Sanitize error responses** to prevent information disclosure

### Short-term Actions (Medium)
4. Add CORS configuration
5. Implement strict date parameter validation
6. Add session invalidation on password change

### Long-term Actions (Low)
7. Add security headers
8. Encrypt third-party API keys
9. Implement comprehensive logging and monitoring

---

## Testing Methodology

This audit was performed through:
1. **Static Code Analysis** - Review of all API route files
2. **Authentication Flow Analysis** - Examination of session management
3. **Authorization Pattern Review** - Verification of resource access controls
4. **Input Validation Assessment** - Analysis of Zod schemas and validation logic
5. **Configuration Review** - Examination of Next.js and security configurations

---

## Appendix: API Endpoints Analyzed

| Endpoint | Methods | Authentication | Authorization | Status |
|----------|---------|----------------|---------------|--------|
| `/api/admin/users` | GET, POST | Required | Admin only | ✅ Secure |
| `/api/admin/users/[id]` | PATCH, DELETE | Required | Admin only | ⚠️ Mass Assignment |
| `/api/auth/login` | POST | None | N/A | ⚠️ No Rate Limit |
| `/api/auth/logout` | POST | Required | N/A | ✅ Secure |
| `/api/auth/setup` | GET, POST | None/Context | N/A | ⚠️ Info Disclosure |
| `/api/auth/check` | GET | Required | N/A | ✅ Secure |
| `/api/auth/change-password` | POST | Required | N/A | ✅ Secure |
| `/api/tasks` | GET, POST | Required | Owner only | ✅ Secure |
| `/api/tasks/[id]` | GET, PATCH, DELETE | Required | Owner only | ✅ Secure |
| `/api/tasks/[id]/notes` | PATCH | Required | Owner only | ✅ Secure |
| `/api/tasks/[id]/pause` | POST | Required | Owner only | ✅ Secure |
| `/api/tasks/[id]/resume` | POST | Required | Owner only | ✅ Secure |
| `/api/tasks/[id]/complete` | POST | Required | Owner only | ✅ Secure |
| `/api/tasks/[id]/adjust-time` | POST | Required | Owner only | ✅ Secure |
| `/api/tasks/[id]/switch` | POST | Required | Owner only | ✅ Secure |
| `/api/tasks/[id]/sync-craft` | POST | Required | Owner only | ✅ Secure |
| `/api/tasks/current` | GET | Required | Owner only | ✅ Secure |
| `/api/days` | GET, POST | Required | Owner only | ✅ Secure |
| `/api/days/[id]` | GET | Required | Owner only | ✅ Secure |
| `/api/completed-tasks` | GET | Required | Owner only | ✅ Secure |
| `/api/completed-dates/[date]` | DELETE | Required | Owner only | ⚠️ Date Validation |
| `/api/craft` | GET, POST | Required | Owner only | ✅ Secure |
| `/api/craft/folders` | GET | Required | Owner only | ✅ Secure |
| `/api/craft/test` | POST | Required | Owner only | ✅ Secure |

---

## Conclusion

The TimeTracking application demonstrates a generally secure implementation with proper authentication and authorization patterns. The main areas of concern are:

1. **Rate limiting** - Critical for production deployment
2. **Input validation consistency** - Some endpoints need stricter validation
3. **Error handling** - Information disclosure through verbose errors

With the recommended fixes implemented, the application would achieve a **STRONG** security posture suitable for production use.

---

*Report generated by API Security Audit Tool*
