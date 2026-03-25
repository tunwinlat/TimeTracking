import { describe, it, expect } from 'bun:test'
import { generateToken } from './auth'

describe('auth', () => {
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
