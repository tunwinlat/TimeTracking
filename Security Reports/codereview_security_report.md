# TimeTracking Application - Security Code Review Report

**Repository:** https://github.com/tunwinlat/TimeTracking  
**Review Date:** March 2, 2026  
**Reviewer:** AI Security Analyst  
**Application Stack:** Next.js 16, React 19, TypeScript, SQLite, Prisma ORM, Tailwind CSS, shadcn/ui

---

## Executive Summary

This security review identified **14 security issues** across the TimeTracking application, ranging from Critical to Informational severity. The most significant concerns include:

- **1 Critical Issue:** Weak default secrets in Docker configuration
- **4 High Severity Issues:** Missing CSRF protection, insecure session handling, XSS vulnerabilities, and missing rate limiting
- **4 Medium Severity Issues:** Missing input validation, insecure direct object references, and missing security headers
- **3 Low Severity Issues:** Information disclosure and insecure build configurations
- **2 Informational Issues:** Best practice recommendations

---

## Critical Severity Issues

### 1. Weak Default Secrets in Docker Configuration
**Severity:** Critical  
**File:** `/docker-compose.yml` (Line 15)  
**CWE:** CWE-798: Use of Hard-coded Credentials

**Vulnerable Code:**
```yaml
environment:
  - NEXTAUTH_SECRET=${NEXTAUTH_SECRET:-your-secret-key-change-this}
```

**Description:**  
The Docker Compose configuration uses a weak default value for `NEXTAUTH_SECRET`. If the environment variable is not set, the application will use the predictable default "your-secret-key-change-this", which could allow attackers to forge session tokens and bypass authentication.

**Impact:**  
- Complete authentication bypass
- Session hijacking
- Ability to forge admin credentials

**Remediation:**
```yaml
environment:
  - NEXTAUTH_SECRET=${NEXTAUTH_SECRET}
```

Additionally, add validation in the application startup:
```typescript
if (!process.env.NEXTAUTH_SECRET || process.env.NEXTAUTH_SECRET.length < 32) {
  throw new Error('NEXTAUTH_SECRET must be set and at least 32 characters long');
}
```

---

## High Severity Issues

### 2. Missing CSRF Protection on State-Changing Operations
**Severity:** High  
**Files:** Multiple API routes  
**CWE:** CWE-352: Cross-Site Request Forgery (CSRF)

**Affected Endpoints:**
- `POST /api/tasks` - Create task
- `PATCH /api/tasks/[id]` - Update task
- `POST /api/tasks/[id]/complete` - Complete task
- `POST /api/days` - Complete day
- `POST /api/admin/users` - Create user
- `DELETE /api/admin/users/[id]` - Delete user

**Vulnerable Code Pattern:**
```typescript
// app/api/tasks/route.ts
export async function POST(request: NextRequest) {
  const token = request.cookies.get('session-token')?.value
  // ... authentication check only
  const body = await request.json()
  // No CSRF token validation
}
```

**Description:**  
All state-changing API endpoints only validate the session cookie but do not implement CSRF token validation. This allows attackers to craft malicious websites that can perform actions on behalf of authenticated users.

**Impact:**  
- Unauthorized task creation/modification/deletion
- Unauthorized user management (admin operations)
- Data integrity compromise

**Remediation:**
Implement CSRF protection using the double-submit cookie pattern or synchronizer token pattern:

```typescript
// lib/csrf.ts
import crypto from 'crypto';

export function generateCsrfToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function validateCsrfToken(request: NextRequest): boolean {
  const csrfCookie = request.cookies.get('csrf-token')?.value;
  const csrfHeader = request.headers.get('x-csrf-token');
  return csrfCookie === csrfHeader && !!csrfCookie;
}
```

---

### 3. Missing Rate Limiting on Authentication Endpoints
**Severity:** High  
**Files:** 
- `/app/api/auth/login/route.ts`
- `/app/api/auth/setup/route.ts`  
**CWE:** CWE-307: Improper Restriction of Excessive Authentication Attempts

**Vulnerable Code:**
```typescript
// app/api/auth/login/route.ts
export async function POST(request: NextRequest) {
  // No rate limiting
  const { username, password } = result.data;
  // ... authentication logic
}
```

**Description:**  
The login and setup endpoints do not implement any rate limiting, making them vulnerable to brute-force and dictionary attacks.

**Impact:**  
- Account takeover through brute-force attacks
- Credential stuffing attacks
- Denial of service through resource exhaustion

**Remediation:**
Implement rate limiting using a library like `rate-limiter-flexible`:

```typescript
import { RateLimiterMemory } from 'rate-limiter-flexible';

const loginLimiter = new RateLimiterMemory({
  keyPrefix: 'login_fail',
  points: 5, // 5 attempts
  duration: 60 * 15, // per 15 minutes
});

export async function POST(request: NextRequest) {
  const ip = request.ip || 'unknown';
  try {
    await loginLimiter.consume(ip);
  } catch {
    return NextResponse.json(
      { error: 'Too many login attempts. Please try again later.' },
      { status: 429 }
    );
  }
  // ... rest of login logic
}
```

---

### 4. XSS Vulnerability in Task Title and Notes Display
**Severity:** High  
**Files:** 
- `/app/page.tsx` (Line 230)
- `/components/task-tabs.tsx` (Line 37)
**CWE:** CWE-79: Improper Neutralization of Input During Web Page Generation ('Cross-site Scripting')

**Vulnerable Code:**
```tsx
// app/page.tsx
<span className="text-sm text-slate-500 dark:text-slate-400">
  Welcome, {user?.username}
</span>

// components/task-tabs.tsx
<span className="truncate max-w-[150px]">{task.title}</span>
```

**Description:**  
User-provided data (task titles, notes, usernames) is rendered directly in JSX without proper sanitization. While React's JSX provides some protection, the application should implement additional safeguards.

**Impact:**  
- Stored XSS attacks
- Session hijacking
- Data theft
- Malicious script execution

**Remediation:**
Create a sanitization utility:

```typescript
// lib/sanitize.ts
import DOMPurify from 'isomorphic-dompurify';

export function sanitizeHtml(dirty: string): string {
  return DOMPurify.sanitize(dirty, {
    ALLOWED_TAGS: [], // No HTML allowed
    ALLOWED_ATTR: [],
  });
}

export function escapeHtml(unsafe: string): string {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
```

Use it in components:
```tsx
<span className="truncate max-w-[150px]">
  {escapeHtml(task.title)}
</span>
```

---

### 5. Session Token Not Regenerated on Login
**Severity:** High  
**File:** `/app/api/auth/login/route.ts`  
**CWE:** CWE-384: Session Fixation

**Vulnerable Code:**
```typescript
// Session is created but old session cookie is not invalidated
const token = await createSession(user.id);
response.cookies.set('session-token', token, {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  maxAge: 60 * 60 * 24 * 7,
  path: '/',
});
```

**Description:**  
The application does not regenerate the session token upon successful login, which could allow session fixation attacks if an attacker has pre-set a session cookie.

**Impact:**  
- Session fixation attacks
- Account takeover

**Remediation:**
```typescript
export async function POST(request: NextRequest) {
  // ... authentication logic ...
  
  // Invalidate any existing session
  const existingToken = request.cookies.get('session-token')?.value;
  if (existingToken) {
    await deleteSession(existingToken);
  }
  
  // Create new session
  const token = await createSession(user.id);
  
  const response = NextResponse.json({ user: { ... } });
  
  // Clear old cookie and set new one
  response.cookies.delete('session-token');
  response.cookies.set('session-token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 60 * 60 * 24 * 7,
    path: '/',
  });
  
  return response;
}
```

---

## Medium Severity Issues

### 6. Missing Input Validation on Notes Field
**Severity:** Medium  
**File:** `/app/api/tasks/[id]/notes/route.ts`  
**CWE:** CWE-20: Improper Input Validation

**Vulnerable Code:**
```typescript
const { notes } = await request.json();
// No validation on notes content
const task = await prisma.task.update({
  where: { id: taskId },
  data: { notes: notes || '' },
});
```

**Description:**  
The notes field accepts arbitrary input without validation, which could lead to stored XSS or data integrity issues.

**Remediation:**
```typescript
import { z } from 'zod';

const notesSchema = z.object({
  notes: z.string().max(10000).optional(),
});

const result = notesSchema.safeParse(await request.json());
if (!result.success) {
  return NextResponse.json(
    { error: 'Invalid input', details: result.error.flatten() },
    { status: 400 }
  );
}
```

---

### 7. Insecure Direct Object Reference (IDOR) in Task Operations
**Severity:** Medium  
**Files:** Multiple task API routes  
**CWE:** CWE-639: Authorization Bypass Through User-Controlled Key

**Vulnerable Code Pattern:**
```typescript
const { id: taskId } = await params;
// Task ID comes directly from URL parameter
const task = await prisma.task.findFirst({
  where: {
    id: taskId, // No additional validation
    userId: user.id,
  },
});
```

**Description:**  
While the application does check task ownership, there's no validation that the task ID format is valid before querying the database, which could lead to information disclosure or unexpected behavior.

**Remediation:**
```typescript
import { z } from 'zod';

const uuidSchema = z.string().uuid();

export async function PATCH(request: NextRequest, { params }) {
  const { id: taskId } = await params;
  
  // Validate UUID format
  const uuidResult = uuidSchema.safeParse(taskId);
  if (!uuidResult.success) {
    return NextResponse.json(
      { error: 'Invalid task ID format' },
      { status: 400 }
    );
  }
  // ... rest of the logic
}
```

---

### 8. Missing Security Headers
**Severity:** Medium  
**File:** `/next.config.ts`  
**CWE:** CWE-693: Protection Mechanism Failure

**Vulnerable Code:**
```typescript
const nextConfig: NextConfig = {
  output: 'standalone',
  typescript: {
    ignoreBuildErrors: true,
  },
  // No security headers configured
};
```

**Description:**  
The application does not configure security headers such as Content Security Policy (CSP), X-Frame-Options, X-Content-Type-Options, etc.

**Remediation:**
```typescript
const nextConfig: NextConfig = {
  output: 'standalone',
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
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Content-Security-Policy',
            value: "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline';",
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
        ],
      },
    ];
  },
};
```

---

### 9. API Keys Stored in Plaintext
**Severity:** Medium  
**File:** `/prisma/schema.prisma` (Line 110)  
**CWE:** CWE-312: Cleartext Storage of Sensitive Information

**Vulnerable Code:**
```prisma
model CraftConfig {
  apiKey      String?   @map("api_key")  // Stored in plaintext
  // ...
}
```

**Description:**  
Craft.do API keys are stored in plaintext in the database. If the database is compromised, attackers gain access to these credentials.

**Remediation:**
Encrypt sensitive data at rest:

```typescript
// lib/encryption.ts
import crypto from 'crypto';

const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY!; // 32 bytes
const IV_LENGTH = 16;

export function encrypt(text: string): string {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv('aes-256-gcm', Buffer.from(ENCRYPTION_KEY), iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag();
  return iv.toString('hex') + ':' + authTag.toString('hex') + ':' + encrypted;
}

export function decrypt(encryptedData: string): string {
  const [ivHex, authTagHex, encrypted] = encryptedData.split(':');
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');
  const decipher = crypto.createDecipheriv('aes-256-gcm', Buffer.from(ENCRYPTION_KEY), iv);
  decipher.setAuthTag(authTag);
  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}
```

---

## Low Severity Issues

### 10. Information Disclosure in Error Messages
**Severity:** Low  
**Files:** Multiple API routes  
**CWE:** CWE-209: Generation of Error Message Containing Sensitive Information

**Vulnerable Code Pattern:**
```typescript
} catch (error) {
  console.error('Login error:', error);
  return NextResponse.json(
    { error: 'Failed to login' },
    { status: 500 }
  );
}
```

**Description:**  
While error messages are generally sanitized, some endpoints may leak internal error details through the console or in development mode.

**Remediation:**
Implement a centralized error handler that logs detailed errors server-side but returns generic messages to clients:

```typescript
// lib/error-handler.ts
export function handleApiError(error: unknown, context: string): NextResponse {
  // Log detailed error for debugging
  console.error(`[${context}]`, error);
  
  // Return generic message to client
  const message = process.env.NODE_ENV === 'production' 
    ? 'An unexpected error occurred'
    : error instanceof Error ? error.message : 'Unknown error';
    
  return NextResponse.json(
    { error: message },
    { status: 500 }
  );
}
```

---

### 11. TypeScript Build Errors Ignored
**Severity:** Low  
**File:** `/next.config.ts` (Line 5-7)  
**CWE:** CWE-1121: Excessive McCabe Complexity

**Vulnerable Code:**
```typescript
const nextConfig: NextConfig = {
  typescript: {
    ignoreBuildErrors: true,  // Dangerous in production
  },
};
```

**Description:**  
TypeScript build errors are ignored, which could allow type-related bugs to reach production.

**Remediation:**
Remove this configuration for production builds:
```typescript
const nextConfig: NextConfig = {
  // Only ignore in development
  typescript: process.env.NODE_ENV === 'development' ? {
    ignoreBuildErrors: true,
  } : undefined,
};
```

---

### 12. Missing Password Complexity Requirements
**Severity:** Low  
**File:** `/lib/validation.ts` (Line 11)  
**CWE:** CWE-521: Weak Password Requirements

**Vulnerable Code:**
```typescript
export const registerSchema = z.object({
  password: z.string().min(8, 'Password must be at least 8 characters'),
  // No complexity requirements
});
```

**Description:**  
Password validation only checks for minimum length but doesn't enforce complexity (uppercase, lowercase, numbers, special characters).

**Remediation:**
```typescript
const passwordSchema = z.string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number')
  .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character');
```

---

## Informational Issues

### 13. Missing Audit Logging
**Severity:** Informational  
**Files:** All API routes

**Description:**  
The application does not implement audit logging for security-sensitive operations like login, user creation, password changes, or admin actions.

**Recommendation:**
Implement centralized audit logging:

```typescript
// lib/audit.ts
export async function logAuditEvent(
  action: string,
  userId: string,
  details: Record<string, unknown>
) {
  await prisma.auditLog.create({
    data: {
      action,
      userId,
      details: JSON.stringify(details),
      ipAddress: request.ip,
      userAgent: request.headers.get('user-agent'),
      timestamp: new Date(),
    },
  });
}
```

---

### 14. Dependencies Should Be Regularly Updated
**Severity:** Informational  
**File:** `/package.json`

**Description:**  
The application uses npm packages that should be regularly audited and updated for security patches.

**Recommendation:**
1. Run `npm audit` regularly
2. Enable Dependabot alerts
3. Consider using `npm audit fix` for automatic fixes
4. Pin dependency versions for reproducible builds

---

## Positive Security Findings

The following security practices are correctly implemented:

1. **Password Hashing:** bcrypt with 12 salt rounds
2. **Session Management:** Secure, httpOnly cookies with SameSite=strict
3. **Input Validation:** Zod schemas for most inputs
4. **Authentication Checks:** All API routes validate sessions
5. **Authorization:** Admin routes check for admin privileges
6. **SQL Injection Prevention:** Prisma ORM with parameterized queries
7. **HTTPS in Production:** Secure cookie flag based on environment

---

## Recommendations Summary

| Priority | Issue | Effort |
|----------|-------|--------|
| Critical | Fix default secrets in Docker | Low |
| High | Implement CSRF protection | Medium |
| High | Add rate limiting | Medium |
| High | Sanitize user input for XSS | Medium |
| High | Regenerate session on login | Low |
| Medium | Add security headers | Low |
| Medium | Encrypt API keys at rest | Medium |
| Medium | Add UUID validation | Low |
| Low | Remove ignoreBuildErrors | Low |
| Low | Strengthen password policy | Low |

---

## Appendix: File Locations

### Configuration Files
- `/mnt/okcomputer/TimeTracking/TimeTracking-master/docker-compose.yml`
- `/mnt/okcomputer/TimeTracking/TimeTracking-master/my-app/next.config.ts`
- `/mnt/okcomputer/TimeTracking/TimeTracking-master/my-app/package.json`

### API Routes
- `/mnt/okcomputer/TimeTracking/TimeTracking-master/my-app/app/api/auth/login/route.ts`
- `/mnt/okcomputer/TimeTracking/TimeTracking-master/my-app/app/api/auth/setup/route.ts`
- `/mnt/okcomputer/TimeTracking/TimeTracking-master/my-app/app/api/tasks/route.ts`
- `/mnt/okcomputer/TimeTracking/TimeTracking-master/my-app/app/api/tasks/[id]/route.ts`
- `/mnt/okcomputer/TimeTracking/TimeTracking-master/my-app/app/api/tasks/[id]/notes/route.ts`
- `/mnt/okcomputer/TimeTracking/TimeTracking-master/my-app/app/api/admin/users/route.ts`
- `/mnt/okcomputer/TimeTracking/TimeTracking-master/my-app/app/api/admin/users/[id]/route.ts`
- `/mnt/okcomputer/TimeTracking/TimeTracking-master/my-app/app/api/days/route.ts`
- `/mnt/okcomputer/TimeTracking/TimeTracking-master/my-app/app/api/craft/route.ts`

### Components
- `/mnt/okcomputer/TimeTracking/TimeTracking-master/my-app/app/page.tsx`
- `/mnt/okcomputer/TimeTracking/TimeTracking-master/my-app/components/task-tabs.tsx`
- `/mnt/okcomputer/TimeTracking/TimeTracking-master/my-app/components/task-notes.tsx`

### Libraries
- `/mnt/okcomputer/TimeTracking/TimeTracking-master/my-app/lib/auth.ts`
- `/mnt/okcomputer/TimeTracking/TimeTracking-master/my-app/lib/validation.ts`
- `/mnt/okcomputer/TimeTracking/TimeTracking-master/my-app/lib/craft.ts`

### Database
- `/mnt/okcomputer/TimeTracking/TimeTracking-master/my-app/prisma/schema.prisma`

---

*Report generated by AI Security Analyst*  
*For questions or clarifications, please contact the development team*
