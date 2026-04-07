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
    },
  },
}))

import { hashPassword, verifyPassword, generateToken, regenerateSession } from './auth'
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

      expect(prisma.session.deleteMany).toHaveBeenCalledWith({
        where: { token: oldToken }
      })
      expect(prisma.session.create).toHaveBeenCalled()
    })
  })
})
