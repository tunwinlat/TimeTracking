import { LibsqlError } from '@libsql/client'
import { PrismaLibSql } from '@prisma/adapter-libsql'
import { PrismaClient } from '@prisma/client'

function createDatabaseClient(): PrismaClient {
  const tursoUrl = process.env.TURSO_DATABASE_URL
  const tursoToken = process.env.TURSO_AUTH_TOKEN

  if (tursoUrl) {
    if (!tursoToken) {
      throw new Error(
        'TURSO_DATABASE_URL is set but TURSO_AUTH_TOKEN is missing. ' +
          'Provide TURSO_AUTH_TOKEN or remove TURSO_DATABASE_URL to use the local SQLite database.'
      )
    }

    try {
      const adapter = new PrismaLibSql({ url: tursoUrl, authToken: tursoToken })
      return new PrismaClient({ adapter })
    } catch (error) {
      const message =
        error instanceof LibsqlError
          ? error.message
          : error instanceof Error
            ? error.message
            : String(error)
      throw new Error(`Failed to connect to LibSQL database: ${message}`)
    }
  }

  const databaseUrl = process.env.DATABASE_URL || 'file:./dev.db'
  return new PrismaClient({ datasources: { db: { url: databaseUrl } } })
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const prisma = globalForPrisma.prisma ?? createDatabaseClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma
