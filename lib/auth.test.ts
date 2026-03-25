import { describe, it, expect } from 'bun:test'
import { hashPassword, verifyPassword, generateToken } from './auth'

describe('Auth Utilities', () => {
  describe('hashPassword and verifyPassword', () => {
    it('should hash a password and verify it correctly', async () => {
      const password = 'mySecretPassword123!'
      const hash = await hashPassword(password)

      expect(hash).toBeDefined()
      expect(hash).not.toBe(password)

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
})
