import bcrypt from 'bcryptjs'
import { prisma } from './db'
import crypto from 'crypto'

const SALT_ROUNDS = 12

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS)
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash)
}

export function generateToken(): string {
  return crypto.randomBytes(32).toString('hex')
}

export async function createSession(userId: string): Promise<string> {
  const token = generateToken()
  const expiresAt = new Date()
  expiresAt.setDate(expiresAt.getDate() + 7) // 7 days

  await prisma.session.create({
    data: {
      userId,
      token,
      expiresAt,
    },
  })

  return token
}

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

  if (!session.user.isActive) return null

  return session.user
}

export async function deleteSession(token: string): Promise<void> {
  await prisma.session.deleteMany({
    where: { token },
  })
}

/**
 * Regenerates a session token for a user to prevent session fixation.
 * If an old token is provided, it is invalidated before creating a new one.
 */
export async function regenerateSession(userId: string, oldToken?: string): Promise<string> {
  const token = generateToken()
  const expiresAt = new Date()
  expiresAt.setDate(expiresAt.getDate() + 7) // 7 days

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const operations: any[] = []

  if (oldToken) {
    operations.push(
      prisma.session.deleteMany({
        where: { token: oldToken },
      })
    )
  }

  operations.push(
    prisma.session.create({
      data: {
        userId,
        token,
        expiresAt,
      },
    })
  )

  await prisma.$transaction(operations)

  return token
}
