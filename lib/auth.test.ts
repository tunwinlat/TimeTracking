import { describe, it, expect, mock, beforeEach } from 'bun:test'

// Mock bcryptjs before importing auth
mock.module('bcryptjs', () => ({
  default: {
    hash: mock((password: string) => Promise.resolve(`hashed-${password}`)),
    compare: mock((password: string, hash: string) => Promise.resolve(hash === `hashed-${password}`)),
  }
}))

// Mock prisma
mock.module('./db', () => ({
  prisma: {
    session: {
      create: mock(() => Promise.resolve({ token: 'new-token' })),
      deleteMany: mock(() => Promise.resolve({ count: 1 })),
      findUnique: mock(() => Promise.resolve(null)),
      delete: mock(() => Promise.resolve()),
    },
    $transaction: mock((operations) => {
      // Simulate executing the transaction operations
      return Promise.all(operations)
    }),
  },
}))

import { hashPassword, verifyPassword, generateToken, regenerateSession, validateSession } from './auth'
import { prisma } from './db'

describe('Auth Utilities', () => {
  describe('hashPassword and verifyPassword', () => {
    it('should hash a password and verify it correctly', async () => {
      const password = 'mySecretPassword123!'
      const hash = await hashPassword(password)

      expect(hash).toBeDefined()
      expect(hash).toBe(`hashed-${password}`)

      const isMatch = await verifyPassword(password, hash)
      expect(isMatch).toBe(true)
    })

    it('should fail to verify with an incorrect password', async () => {
      const password = 'mySecretPassword123!'
      const incorrectPassword = 'wrongPassword456!'
      const hash = await hashPassword(password)

      const isMatch = await verifyPassword(incorrectPassword, hash)
      expect(isMatch).toBe(false)
    })
  })

  describe('generateToken', () => {
    it('should generate a valid 64-character hex string', () => {
      const token = generateToken()
      expect(typeof token).toBe('string')
      expect(token).toHaveLength(64)
      expect(/^[0-9a-f]{64}$/i.test(token)).toBe(true)
    })

    it('should generate unique tokens on subsequent calls', () => {
      const token1 = generateToken()
      const token2 = generateToken()
      expect(token1).not.toBe(token2)
    })
  })

  describe('validateSession', () => {
    beforeEach(() => {
      mock.restore()
    })

    it('should return null if session does not exist', async () => {
      prisma.session.findUnique = mock(() => Promise.resolve(null))
      const user = await validateSession('invalid-token')
      expect(user).toBeNull()
    })

    it('should return null and delete session if it is expired', async () => {
      const expiredDate = new Date()
      expiredDate.setDate(expiredDate.getDate() - 1)

      const mockSession = {
        id: 'session-123',
        expiresAt: expiredDate,
        user: { id: 'user-123', isActive: true }
      }

      prisma.session.findUnique = mock(() => Promise.resolve(mockSession))
      prisma.session.delete = mock(() => Promise.resolve())

      const user = await validateSession('expired-token')

      expect(user).toBeNull()
      expect(prisma.session.delete).toHaveBeenCalledWith({ where: { id: 'session-123' } })
    })

    it('should return null if the user is deactivated', async () => {
      const futureDate = new Date()
      futureDate.setDate(futureDate.getDate() + 1)

      const mockSession = {
        id: 'session-123',
        expiresAt: futureDate,
        user: { id: 'user-123', isActive: false }
      }

      prisma.session.findUnique = mock(() => Promise.resolve(mockSession))

      const user = await validateSession('valid-token')

      expect(user).toBeNull()
    })

    it('should return the user if the session is valid and user is active', async () => {
      const futureDate = new Date()
      futureDate.setDate(futureDate.getDate() + 1)

      const mockSession = {
        id: 'session-123',
        expiresAt: futureDate,
        user: { id: 'user-123', isActive: true }
      }

      prisma.session.findUnique = mock(() => Promise.resolve(mockSession))

      const user = await validateSession('valid-token')

      expect(user).toEqual(mockSession.user)
    })
  })

  describe('regenerateSession', () => {
    beforeEach(() => {
      mock.restore()
    })

    it('should create a new session', async () => {
      const userId = 'user-123'
      const token = await regenerateSession(userId)

      expect(token).toBeDefined()
      expect(prisma.session.create).toHaveBeenCalled()
    })

    it('should delete old session if token provided', async () => {
      const userId = 'user-123'
      const oldToken = 'old-token'
      await regenerateSession(userId, oldToken)

      expect(prisma.$transaction).toHaveBeenCalled()
      expect(prisma.session.deleteMany).toHaveBeenCalledWith({
        where: { token: oldToken }
      })
      expect(prisma.session.create).toHaveBeenCalled()
    })
  })
})
