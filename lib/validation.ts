import { z } from 'zod'

export const isExternalUrl = (urlStr: string) => {
  try {
    const url = new URL(urlStr)
    const hostname = url.hostname.toLowerCase()

    if (hostname === 'localhost') return false

    if (hostname.startsWith('127.') || /^\[::(?:ffff:)?(7f[0-9a-f]{2}:|127\.)/i.test(hostname)) return false
    if (hostname === '0.0.0.0' || /^\[::(?:ffff:)?(0:0|0\.0\.0\.0)\]/i.test(hostname)) return false
    if (hostname === '[::1]' || hostname === '[::]') return false

    if (hostname.startsWith('10.') || /^\[::(?:ffff:)?(0?a[0-9a-f]{2}:|10\.)/i.test(hostname)) return false
    if (hostname.startsWith('192.168.') || /^\[::(?:ffff:)?(c0a8:|192\.168\.)/i.test(hostname)) return false
    if (hostname.startsWith('169.254.') || /^\[::(?:ffff:)?(a9fe:|169\.254\.)/i.test(hostname)) return false
    if (/^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(hostname) || /^\[::(?:ffff:)?(ac1[0-9a-f]:|172\.(1[6-9]|2[0-9]|3[0-1])\.)/i.test(hostname)) return false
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
  timeZone: z.string().min(1).max(64).optional(),
})

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required').max(72, 'Password must be 72 characters or less'),
  newPassword: passwordSchema,
})

export const taskSchema = z.object({
  title: z.string().min(1, 'Title is required').max(100, 'Title must be 100 characters or less'),
  projectId: z.string().optional(),
})

export const createKanbanTaskSchema = z.object({
  projectId: z.string().min(1, 'Project is required'),
  title: z.string().min(1, 'Title is required').max(100, 'Title must be 100 characters or less'),
  description: z.string().max(5000, 'Description must be 5000 characters or less').optional(),
  status: z.enum(['TODO', 'IN_PROGRESS', 'DONE']).default('TODO'),
  deadlineAt: z.string().datetime().optional().or(z.literal('')),
  assigneeId: z.string().optional().or(z.literal('')),
})

export const updateKanbanTaskSchema = z.object({
  title: z.string().min(1).max(100, 'Title must be 100 characters or less').optional(),
  description: z.string().max(5000, 'Description must be 5000 characters or less').optional(),
  status: z.enum(['TODO', 'IN_PROGRESS', 'DONE']).optional(),
  deadlineAt: z.string().datetime().optional().or(z.literal('')),
  assigneeId: z.string().optional().or(z.literal('')),
})

export const mergeKanbanTaskSchema = z.object({
  targetTaskId: z.string().min(1, 'Target task is required'),
  title: z.string().min(1, 'Title is required').max(100, 'Title must be 100 characters or less'),
})

export const moveTimeEntrySchema = z.object({
  targetKanbanTaskId: z.string().min(1, 'Target task is required'),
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
export type CreateKanbanTaskInput = z.infer<typeof createKanbanTaskSchema>
export type UpdateKanbanTaskInput = z.infer<typeof updateKanbanTaskSchema>
export type MergeKanbanTaskInput = z.infer<typeof mergeKanbanTaskSchema>
export type MoveTimeEntryInput = z.infer<typeof moveTimeEntrySchema>
export type CraftConfigInput = z.infer<typeof craftConfigSchema>
