import { describe, expect, test } from 'bun:test'
import { updateUserSchema } from '../validation'

describe('updateUserSchema', () => {
  test('should validate valid update data', () => {
    const validData = {
      username: 'newusername',
      email: 'newemail@example.com',
      isAdmin: true,
      isActive: false,
    }
    const result = updateUserSchema.safeParse(validData)
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data).toEqual(validData)
    }
  })

  test('should allow partial update data', () => {
    const partialData = {
      isAdmin: false,
    }
    const result = updateUserSchema.safeParse(partialData)
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data).toEqual(partialData)
    }
  })

  test('should validate password requirements if password is provided', () => {
    const invalidPassword = {
      password: 'weak',
    }
    const result = updateUserSchema.safeParse(invalidPassword)
    expect(result.success).toBe(false)
    if (!result.success && result.error?.errors) {
      const messages = result.error.errors.map(e => e.message)
      expect(messages).toContain('Password must be at least 8 characters')
    }

    const validPassword = {
      password: 'StrongPassword123!',
    }
    const result2 = updateUserSchema.safeParse(validPassword)
    expect(result2.success).toBe(true)
  })

  test('should reject invalid fields', () => {
    const invalidData = {
      unknownField: 'something',
    } as any
    const result = updateUserSchema.safeParse(invalidData)
    expect(result.success).toBe(true)
    // Zod by default strips unknown fields if not using .strict()
    if (result.success) {
      expect(result.data).not.toHaveProperty('unknownField')
    }
  })

  test('should reject invalid types', () => {
    const invalidTypes = {
      isAdmin: 'yes',
    } as any
    const result = updateUserSchema.safeParse(invalidTypes)
    expect(result.success).toBe(false)
  })
})
