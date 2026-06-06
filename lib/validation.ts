import { z } from 'zod'

export const isExternalUrl = (urlStr: string) => {
  try {
    const url = new URL(urlStr)
    const hostname = url.hostname
    if (hostname === 'localhost') return false
    if (hostname.startsWith('127.')) return false // covers 127.0.0.0/8
    if (hostname === '0.0.0.0') return false
    if (hostname === '[::1]' || hostname === '[::]') return false // IPv6
    if (hostname.startsWith('10.') || hostname.startsWith('192.168.') || hostname.startsWith('169.254.')) return false
    if (/^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(hostname)) return false

    // IPv4-mapped IPv6 loopback (127.0.0.0/8)
    if (/^\[::(?:ffff:)?(7f[0-9a-f]{2}:|127\.)/i.test(hostname)) return false

    // IPv4-mapped IPv6 private (10.0.0.0/8)
    if (/^\[::(?:ffff:)?(0?a[0-9a-f]{2}:|10\.)/i.test(hostname)) return false

    // IPv4-mapped IPv6 private (172.16.0.0/12)
    if (/^\[::(?:ffff:)?(ac1[0-9a-f]:|172\.(1[6-9]|2[0-9]|3[0-1])\.)/i.test(hostname)) return false

    // IPv4-mapped IPv6 private (192.168.0.0/16)
    if (/^\[::(?:ffff:)?(c0a8:|192\.168\.)/i.test(hostname)) return false

    // IPv4-mapped IPv6 link-local (169.254.0.0/16)
    if (/^\[::(?:ffff:)?(a9fe:|169\.254\.)/i.test(hostname)) return false

    // IPv4-mapped IPv6 unspecified (0.0.0.0)
    if (/^\[::(?:ffff:)?(0:0|0\.)/i.test(hostname)) return false

    if (hostname.endsWith('.local') || hostname.endsWith('.internal')) return false
    return true
  } catch {
    return false
  }
}

export const loginSchema = z.object({
  username: z.string().min(1, 'Username is required'),
  password: z.string().min(1, 'Password is required').max(72, 'Password must be 72 characters or less'),
})

const passwordSchema = z.string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be 72 characters or less')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number')
  .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character')

export const registerSchema = z.object({
  username: z.string().min(3, 'Username must be at least 3 characters'),
  email: z.string().email('Invalid email address'),
  password: passwordSchema,
})

export const createUserSchema = z.object({
  username: z.string().min(3, 'Username must be at least 3 characters'),
  email: z.string().email('Invalid email address'),
  password: passwordSchema,
  isAdmin: z.boolean().optional(),
})

export const updateUserSchema = z.object({
  username: z.string().min(3, 'Username must be at least 3 characters').optional(),
  email: z.string().email('Invalid email address').optional(),
  password: passwordSchema.optional(),
  isAdmin: z.boolean().optional(),
  isActive: z.boolean().optional(),
})

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required').max(72, 'Password must be 72 characters or less'),
  newPassword: passwordSchema,
})

export const taskSchema = z.object({
  title: z.string().min(1, 'Title is required').max(100, 'Title must be 100 characters or less'),
})

export const updateTaskSchema = z.object({
  title: z.string().min(1).max(100, 'Title must be 100 characters or less').optional(),
  notes: z.string().max(10000, 'Notes must be 10000 characters or less').optional(),
  startedAt: z.string().datetime().optional(),
  endedAt: z.string().datetime().optional(),
  totalDuration: z.number().int().min(0).optional(),
  pauseOnSwitch: z.boolean().optional(),
})

export const notesSchema = z.object({
  notes: z.string().max(10000, 'Notes must be 10000 characters or less').optional(),
})

export const craftConfigSchema = z.object({
  apiUrl: z.string().url().refine(isExternalUrl, 'Invalid URL: must be an external URL').optional().or(z.literal('')),
  apiKey: z.string().optional(),
  folderId: z.string().optional(),
  isActive: z.boolean(),
})

export const dateStringSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format. Use YYYY-MM-DD')

export type LoginInput = z.infer<typeof loginSchema>
export type RegisterInput = z.infer<typeof registerSchema>
export type CreateUserInput = z.infer<typeof createUserSchema>
export type UpdateUserInput = z.infer<typeof updateUserSchema>
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>
export type TaskInput = z.infer<typeof taskSchema>
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>
export type CraftConfigInput = z.infer<typeof craftConfigSchema>
