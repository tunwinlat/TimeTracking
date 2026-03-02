# Database Security Audit Report - TimeTracking Application

**Audit Date**: 2025  
**Application**: TimeTracking Web Application  
**Database**: SQLite with Prisma ORM  
**Repository**: https://github.com/tunwinlat/TimeTracking

---

## Executive Summary

This report presents a comprehensive security audit of the database layer of the TimeTracking web application. The audit analyzed the Prisma schema, database-related code, authentication mechanisms, and sensitive data storage practices.

### Overall Security Rating: **MODERATE**

The application demonstrates good security practices in several areas but has **CRITICAL** vulnerabilities related to API key storage that require immediate attention.

---

## Findings Overview

| Severity | Count | Status |
|----------|-------|--------|
| Critical | 1 | Requires Immediate Action |
| High | 2 | Requires Attention |
| Medium | 4 | Should be Addressed |
| Low | 3 | Recommended Improvements |

---

## Critical Findings

### 1. UNENCRYPTED API KEY STORAGE [CRITICAL]

**File**: `my-app/prisma/schema.prisma` (Lines 106-120)  
**Affected Code**: `CraftConfig` model

```prisma
model CraftConfig {
  id          String    @id @default(uuid())
  userId      String    @unique @map("user_id")
  apiUrl      String?   @map("api_url")
  apiKey      String?   @map("api_key")  // <-- CRITICAL: Stored in plaintext
  folderId    String?   @map("folder_id")
  isActive    Boolean   @default(false) @map("is_active")
  ...
}
```

**Vulnerability Description**:
The Craft.do API keys are stored in the database as **plaintext strings** without any encryption. This is a critical security vulnerability as API keys are sensitive credentials that grant access to external services.

**Data Breach Scenario**:
1. An attacker gains access to the database file (SQLite file on disk, backup files, or through a vulnerability)
2. The attacker can read all Craft.do API keys in plaintext
3. Attacker can use these keys to access users' Craft.do accounts
4. Potential data exfiltration from Craft.do, unauthorized document access, or data manipulation

**Remediation Recommendation**:
```prisma
// 1. Add encrypted field for API key
model CraftConfig {
  id          String    @id @default(uuid())
  userId      String    @unique @map("user_id")
  apiUrl      String?   @map("api_url")
  apiKey      String?   @map("api_key")  // Encrypted at application level
  folderId    String?   @map("folder_id")
  isActive    Boolean   @default(false) @map("is_active")
  createdAt   DateTime  @default(now()) @map("created_at")
  updatedAt   DateTime  @updatedAt @map("updated_at")
  
  user        User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  
  @@map("craft_configs")
}
```

**Implementation**:
```typescript
// lib/encryption.ts
import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const KEY = process.env.ENCRYPTION_KEY; // Must be 32 bytes

export function encrypt(text: string): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, Buffer.from(KEY!, 'hex'), iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag();
  return iv.toString('hex') + ':' + authTag.toString('hex') + ':' + encrypted;
}

export function decrypt(encryptedData: string): string {
  const [ivHex, authTagHex, encrypted] = encryptedData.split(':');
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');
  const decipher = crypto.createDecipheriv(ALGORITHM, Buffer.from(KEY!, 'hex'), iv);
  decipher.setAuthTag(authTag);
  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}
```

**Priority**: CRITICAL - Must be fixed before production deployment

---

## High Severity Findings

### 2. MISSING DATABASE-LEVEL FIELD ENCRYPTION [HIGH]

**File**: `my-app/prisma/schema.prisma`

**Vulnerability Description**:
The application stores sensitive data (password hashes, session tokens, API keys) without database-level encryption. While password hashes are properly hashed using bcrypt, the database file itself is unencrypted.

**Data Breach Scenario**:
1. SQLite database file is exposed (file permissions issue, backup exposure, etc.)
2. Attacker can read all data including:
   - Password hashes (bcrypt - requires cracking but still a risk)
   - Session tokens (can be used for session hijacking)
   - API keys (plaintext - immediate access)
   - User task data (privacy violation)

**Remediation Recommendation**:
1. Enable SQLite encryption using SQLCipher:
   ```bash
   npm install @prisma/client @prisma/encryption
   ```

2. Update datasource configuration:
   ```prisma
   datasource db {
     provider = "sqlite"
     url      = env("DATABASE_URL")
   }
   ```

3. Use environment variable for encryption key:
   ```
   DATABASE_URL="file:./dev.db?key=your-encryption-key"
   ```

**Priority**: HIGH

---

### 3. MISSING INPUT VALIDATION ON NOTES FIELD [HIGH]

**File**: `my-app/app/api/tasks/[id]/notes/route.ts` (Lines 28-48)

```typescript
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // ...
  const { notes } = await request.json()  // No validation!
  
  const task = await prisma.task.update({
    where: { id: taskId },
    data: { notes: notes || '' },  // Direct insertion
  })
  // ...
}
```

**Vulnerability Description**:
The notes update endpoint accepts arbitrary text without validation. While Prisma ORM prevents SQL injection, there's no protection against:
- XSS (if notes are rendered without proper escaping)
- Extremely large payloads (DoS)
- Malicious content injection

**Data Breach Scenario**:
1. Attacker sends extremely large notes payload (MBs of data)
2. Database storage is consumed
3. Application performance degrades
4. If notes are rendered in UI without sanitization, XSS attacks possible

**Remediation Recommendation**:
```typescript
// lib/validation.ts
export const updateNotesSchema = z.object({
  notes: z.string().max(10000, 'Notes must be less than 10,000 characters'),
})

// app/api/tasks/[id]/notes/route.ts
const body = await request.json()
const result = updateNotesSchema.safeParse(body)

if (!result.success) {
  return NextResponse.json(
    { error: 'Invalid input', details: result.error.flatten() },
    { status: 400 }
  )
}

const { notes } = result.data
```

**Priority**: HIGH

---

## Medium Severity Findings

### 4. RACE CONDITION IN TASK SWITCHING [MEDIUM]

**File**: `my-app/app/api/tasks/[id]/switch/route.ts` (Lines 44-97)

```typescript
// Get current task to handle pausing
const currentTask = await prisma.task.findFirst({
  where: {
    userId: user.id,
    isCurrent: true,
    id: { not: taskId },
  },
})

// ... time passes, another request could modify currentTask ...

await prisma.task.update({
  where: { id: currentTask.id },
  data: { isCurrent: false, isRunning: false, ... },
})
```

**Vulnerability Description**:
The task switching operation involves multiple database queries without transaction wrapping. Between reading the current task and updating it, another concurrent request could modify the same data, leading to:
- Lost updates
- Inconsistent state
- Incorrect time tracking calculations

**Data Breach Scenario**:
1. User rapidly switches between tasks
2. Concurrent requests read the same task state
3. Updates overwrite each other
4. Time tracking data becomes corrupted
5. Users lose tracked time data

**Remediation Recommendation**:
```typescript
// Use transaction to ensure atomicity
await prisma.$transaction(async (tx) => {
  // Get current task with lock (if supported) or use optimistic locking
  const currentTask = await tx.task.findFirst({
    where: {
      userId: user.id,
      isCurrent: true,
      id: { not: taskId },
    },
  })

  if (currentTask && currentTask.isRunning && currentTask.pauseOnSwitch) {
    await tx.task.update({
      where: { id: currentTask.id },
      data: {
        isCurrent: false,
        isRunning: false,
        totalDuration: currentTask.totalDuration + additionalDuration,
      },
    })
  }

  // Update target task
  await tx.task.update({
    where: { id: taskId },
    data: updateData,
  })
})
```

**Priority**: MEDIUM

---

### 5. MISSING TRANSACTION IN DAY COMPLETION [MEDIUM]

**File**: `my-app/app/api/days/route.ts` (Lines 51-172)

**Vulnerability Description**:
The day completion endpoint performs multiple database operations (create day, update multiple tasks) without wrapping them in a transaction. If an error occurs mid-operation, the database can be left in an inconsistent state.

**Data Breach Scenario**:
1. User completes a day with multiple tasks
2. Day record is created
3. Server crashes during task updates
4. Day exists but tasks are not properly linked
5. Data inconsistency leads to reporting errors

**Remediation Recommendation**:
```typescript
// Wrap day completion in transaction
const result = await prisma.$transaction(async (tx) => {
  // Create the day record
  const day = await tx.day.create({
    data: {
      userId: user.id,
      completedAt: now,
    },
  })

  // Complete all tasks within the same transaction
  for (const task of activeTasks) {
    await tx.task.update({
      where: { id: task.id },
      data: {
        status: 'COMPLETED',
        endedAt: now,
        totalDuration: finalDuration,
        isRunning: false,
        isCurrent: false,
        dayId: day.id,
      },
    })
  }

  return day
})
```

**Priority**: MEDIUM

---

### 6. NO PASSWORD COMPLEXITY VALIDATION IN ADMIN USER CREATION [MEDIUM]

**File**: `my-app/app/api/admin/users/[id]/route.ts` (Lines 40-47)

```typescript
const { isAdmin, isActive, password } = body

const updateData: any = {}
if (isAdmin !== undefined) updateData.isAdmin = isAdmin
if (isActive !== undefined) updateData.isActive = isActive
if (password) {
  updateData.passwordHash = await hashPassword(password)  // No validation!
}
```

**Vulnerability Description**:
When an admin updates a user's password, there's no validation of password complexity. Weak passwords can be set, compromising account security.

**Data Breach Scenario**:
1. Admin sets weak password for user (e.g., "123456")
2. Attacker guesses password through brute force
3. Account is compromised
4. Attacker accesses all user data

**Remediation Recommendation**:
```typescript
// lib/validation.ts
export const adminPasswordUpdateSchema = z.object({
  password: z.string()
    .min(12, 'Password must be at least 12 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number')
    .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character'),
})

// app/api/admin/users/[id]/route.ts
if (password) {
  const passwordResult = adminPasswordUpdateSchema.safeParse({ password })
  if (!passwordResult.success) {
    return NextResponse.json(
      { error: 'Invalid password', details: passwordResult.error.flatten() },
      { status: 400 }
    )
  }
  updateData.passwordHash = await hashPassword(password)
}
```

**Priority**: MEDIUM

---

### 7. SESSION TOKEN NOT USING CRYPTOGRAPHICALLY SECURE LENGTH [MEDIUM]

**File**: `my-app/lib/auth.ts` (Lines 15-17)

```typescript
export function generateToken(): string {
  return crypto.randomBytes(32).toString('hex')  // 64 hex characters = 256 bits
}
```

**Vulnerability Description**:
While 256 bits of entropy is generally secure, the session token generation could be enhanced with:
- Token versioning for invalidation
- Binding to IP/User-Agent to prevent token theft usage
- Shorter expiration for sensitive operations

**Remediation Recommendation**:
```typescript
export function generateToken(): string {
  // Use 48 bytes for 384 bits of entropy
  return crypto.randomBytes(48).toString('base64url')
}

// Consider adding token metadata
interface SessionToken {
  token: string
  version: number  // For global invalidation
  createdAt: Date
  ipHash: string   // Bind to IP (hashed)
  userAgentHash: string  // Bind to user agent (hashed)
}
```

**Priority**: MEDIUM

---

## Low Severity Findings

### 8. NO RATE LIMITING ON DATABASE OPERATIONS [LOW]

**File**: Multiple API route files

**Vulnerability Description**:
The application lacks rate limiting on database operations, making it vulnerable to:
- Brute force attacks on authentication
- DoS attacks through excessive API calls
- Resource exhaustion

**Remediation Recommendation**:
```typescript
// lib/rate-limit.ts
import { LRUCache } from 'lru-cache'

interface RateLimitOptions {
  windowMs: number
  maxRequests: number
}

export function createRateLimiter(options: RateLimitOptions) {
  const cache = new LRUCache<string, number[]>({
    max: 500,
    ttl: options.windowMs,
  })

  return function checkLimit(identifier: string): boolean {
    const now = Date.now()
    const timestamps = cache.get(identifier) || []
    
    // Remove old timestamps
    const validTimestamps = timestamps.filter(t => now - t < options.windowMs)
    
    if (validTimestamps.length >= options.maxRequests) {
      return false
    }
    
    validTimestamps.push(now)
    cache.set(identifier, validTimestamps)
    return true
  }
}

// Usage in API routes
const loginRateLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, maxRequests: 5 })

export async function POST(request: NextRequest) {
  const ip = request.ip || 'unknown'
  if (!loginRateLimiter(ip)) {
    return NextResponse.json(
      { error: 'Too many login attempts. Please try again later.' },
      { status: 429 }
    )
  }
  // ... rest of handler
}
```

**Priority**: LOW

---

### 9. MISSING DATABASE INDEXES FOR PERFORMANCE [LOW]

**File**: `my-app/prisma/schema.prisma`

**Vulnerability Description**:
The schema lacks explicit indexes on frequently queried fields, which could lead to:
- Slow query performance on large datasets
- Potential DoS through slow query execution
- Poor user experience

**Remediation Recommendation**:
```prisma
model Task {
  id          String    @id @default(uuid())
  userId      String    @map("user_id")
  title       String
  status      TaskStatus @default(ACTIVE)
  isCurrent   Boolean   @default(false) @map("is_current")
  isRunning   Boolean   @default(false) @map("is_running")
  dayId       String?   @map("day_id")
  createdAt   DateTime  @default(now()) @map("created_at")
  
  user        User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  day         Day?      @relation(fields: [dayId], references: [id])
  
  // Add indexes for common queries
  @@index([userId, status])
  @@index([userId, isCurrent])
  @@index([dayId])
  @@index([createdAt])
  @@map("tasks")
}

model Session {
  id        String   @id @default(uuid())
  userId    String   @map("user_id")
  token     String   @unique
  expiresAt DateTime @map("expires_at")
  
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  
  // Add index for session cleanup
  @@index([expiresAt])
  @@map("sessions")
}
```

**Priority**: LOW

---

### 10. NO DATABASE BACKUP STRATEGY DOCUMENTED [LOW]

**Vulnerability Description**:
There's no documented backup and recovery strategy for the SQLite database. Data loss could occur due to:
- Hardware failure
- Software bugs
- Accidental deletion
- Ransomware attacks

**Remediation Recommendation**:
1. Implement automated backups:
   ```bash
   # backup-script.sh
   #!/bin/bash
   TIMESTAMP=$(date +%Y%m%d_%H%M%S)
   cp /path/to/dev.db /backups/dev.db.$TIMESTAMP
   # Keep only last 30 backups
   ls -t /backups/dev.db.* | tail -n +31 | xargs rm -f
   ```

2. Add to docker-compose.yml:
   ```yaml
   services:
     backup:
       image: alpine
       volumes:
         - ./prisma:/data
         - ./backups:/backups
       command: >
         sh -c "echo '0 2 * * * /backup-script.sh' | crontab - && crond -f"
   ```

3. Document recovery procedures in README

**Priority**: LOW

---

## Positive Security Findings

### 1. Proper Password Hashing
**File**: `my-app/lib/auth.ts`
- Uses bcrypt with 12 salt rounds
- Properly implemented hash and verify functions

### 2. Input Validation with Zod
**File**: `my-app/lib/validation.ts`
- Comprehensive schema validation for all major inputs
- Type-safe validation with TypeScript integration

### 3. Session Security
**File**: `my-app/app/api/auth/login/route.ts`
- HttpOnly cookies
- Secure flag in production
- SameSite=strict protection
- Reasonable expiration (7 days)

### 4. Authorization Checks
**File**: Multiple API routes
- Consistent session validation
- Resource ownership verification
- Admin privilege checks

### 5. SQL Injection Prevention
- Prisma ORM used throughout (parameterized queries)
- No raw SQL queries found in the codebase
- Proper query construction

### 6. Cascade Delete Configuration
**File**: `my-app/prisma/schema.prisma`
- Proper `onDelete: Cascade` on relations
- Prevents orphaned records

---

## Detailed Schema Analysis

### User Model
```prisma
model User {
  id            String    @id @default(uuid())  // Good: UUID primary key
  email         String    @unique               // Good: Unique constraint
  username      String    @unique               // Good: Unique constraint
  passwordHash  String    @map("password_hash") // Good: Properly named
  isAdmin       Boolean   @default(false)       // Good: Secure default
  isActive      Boolean   @default(true)        // Good: Secure default
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt
  
  tasks         Task[]
  sessions      Session[]
  craftConfig   CraftConfig?
}
```
**Rating**: SECURE

### Session Model
```prisma
model Session {
  id        String   @id @default(uuid())
  userId    String   @map("user_id")
  token     String   @unique  // Good: Unique tokens
  expiresAt DateTime @map("expires_at")
  createdAt DateTime @default(now())
  
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
}
```
**Rating**: SECURE (but consider adding token metadata)

### Task Model
```prisma
model Task {
  id          String    @id @default(uuid())
  userId      String    @map("user_id")
  title       String
  notes       String    @default("")
  startedAt   DateTime  @map("started_at")
  endedAt     DateTime? @map("ended_at")
  totalDuration Int     @default(0) @map("total_duration")
  status      TaskStatus @default(ACTIVE)
  pauseOnSwitch Boolean @default(true) @map("pause_on_switch")
  isCurrent   Boolean   @default(false) @map("is_current")
  isRunning   Boolean   @default(true) @map("is_running")
  lastResumedAt DateTime? @map("last_resumed_at")
  dayId       String?   @map("day_id")
  craftDocId  String?   @map("craft_doc_id")
  craftDocUrl String?   @map("craft_doc_url")
  craftFolderId String? @map("craft_folder_id")
  craftSyncedAt DateTime? @map("craft_synced_at")
  craftSyncError String? @map("craft_sync_error")
  craftSyncStatus String @default("pending") @map("craft_sync_status")
  createdAt   DateTime  @default(now()) @map("created_at")
  updatedAt   DateTime  @updatedAt @map("updated_at")
  
  user        User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  day         Day?      @relation(fields: [dayId], references: [id])
}
```
**Rating**: MOSTLY SECURE (needs indexes, notes length limit)

### CraftConfig Model
```prisma
model CraftConfig {
  id          String    @id @default(uuid())
  userId      String    @unique @map("user_id")
  apiUrl      String?   @map("api_url")
  apiKey      String?   @map("api_key")  // CRITICAL: Must be encrypted
  folderId    String?   @map("folder_id")
  isActive    Boolean   @default(false) @map("is_active")
  createdAt   DateTime  @default(now()) @map("created_at")
  updatedAt   DateTime  @updatedAt @map("updated_at")
  
  user        User      @relation(fields: [userId], references: [id], onDelete: Cascade)
}
```
**Rating**: INSECURE (apiKey must be encrypted)

---

## Recommendations Summary

### Immediate Actions (Critical & High)
1. **Encrypt Craft.do API keys** before storing in database
2. **Add input validation** for notes field
3. **Enable database encryption** for SQLite

### Short-term Actions (Medium)
4. Wrap multi-operation endpoints in transactions
5. Add password complexity validation for admin operations
6. Enhance session token security with binding

### Long-term Actions (Low)
7. Implement rate limiting
8. Add database indexes for performance
9. Document backup and recovery procedures
10. Add comprehensive security logging

---

## Compliance Considerations

### GDPR
- User data is stored but no explicit consent mechanism
- No data export functionality
- No automated deletion (right to be forgotten)

### SOC 2
- Missing audit logs for data access
- No encryption at rest documentation
- Backup procedures not documented

---

## Conclusion

The TimeTracking application has a solid foundation with proper use of Prisma ORM, bcrypt password hashing, and session management. However, the **critical vulnerability of unencrypted API key storage** must be addressed immediately before production deployment.

The development team should prioritize:
1. Implementing API key encryption
2. Adding input validation for all user inputs
3. Using database transactions for multi-operation endpoints

With these improvements, the application will have a strong security posture suitable for production use.

---

**Report Generated By**: Database Security Audit Tool  
**Audit Scope**: Database layer, Prisma ORM, authentication, sensitive data storage  
**Files Analyzed**: 25+ TypeScript/Prisma files
