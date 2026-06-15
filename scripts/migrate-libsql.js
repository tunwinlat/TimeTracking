"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@libsql/client");
const promises_1 = require("fs/promises");
const path_1 = require("path");
const crypto_1 = __importDefault(require("crypto"));
function generateId() {
    return crypto_1.default.randomUUID();
}
async function computeChecksum(sql) {
    const hash = crypto_1.default.createHash('sha256');
    hash.update(sql);
    return hash.digest('hex');
}
async function main() {
    const url = process.env.TURSO_DATABASE_URL;
    const authToken = process.env.TURSO_AUTH_TOKEN;
    if (!url || !authToken) {
        console.log('LibSQL migration runner: TURSO_DATABASE_URL or TURSO_AUTH_TOKEN not set. Skipping.');
        return;
    }
    const client = (0, client_1.createClient)({ url, authToken });
    try {
        // Ensure the migrations tracking table exists.
        await client.execute(`
      CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "checksum" TEXT NOT NULL,
        "finished_at" DATETIME,
        "migration_name" TEXT NOT NULL,
        "logs" TEXT,
        "rolled_back_at" DATETIME,
        "started_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "applied_steps_count" INTEGER NOT NULL DEFAULT 0
      )
    `);
        // Get already applied migrations.
        const appliedResult = await client.execute('SELECT "migration_name" FROM "_prisma_migrations"');
        const appliedNames = new Set(appliedResult.rows.map((row) => String(row.migration_name)));
        // Read migration directories and sort them chronologically.
        const migrationsDir = (0, path_1.join)(process.cwd(), 'prisma', 'migrations');
        const entries = await (0, promises_1.readdir)(migrationsDir, { withFileTypes: true });
        const migrationNames = entries
            .filter((entry) => entry.isDirectory() && /^\d{14}_.+$/.test(entry.name))
            .map((entry) => entry.name)
            .sort();
        let appliedCount = 0;
        for (const migrationName of migrationNames) {
            if (appliedNames.has(migrationName)) {
                console.log(`Migration already applied: ${migrationName}`);
                continue;
            }
            const sqlPath = (0, path_1.join)(migrationsDir, migrationName, 'migration.sql');
            let sql;
            try {
                sql = await (0, promises_1.readFile)(sqlPath, 'utf-8');
            }
            catch (error) {
                throw new Error(`Could not read migration ${migrationName}: ${error instanceof Error ? error.message : String(error)}`);
            }
            const checksum = await computeChecksum(sql);
            const id = generateId();
            const startedAt = new Date().toISOString();
            // Record that we started this migration.
            await client.execute({
                sql: `INSERT INTO "_prisma_migrations" ("id", "checksum", "started_at", "migration_name", "applied_steps_count")
              VALUES (?, ?, ?, ?, ?)`,
                args: [id, checksum, startedAt, migrationName, 0],
            });
            // Run the migration statements.
            try {
                // Strip comments before splitting on semicolons so SQL comments don't
                // create spurious statements.
                const stripped = sql
                    .replace(/--[^\n]*/g, '')
                    .replace(/\/\*[\s\S]*?\*\//g, '');
                const statements = stripped
                    .split(';')
                    .map((s) => s.trim())
                    .filter((s) => s.length > 0);
                for (const statement of statements) {
                    await client.execute(`${statement};`);
                }
                const finishedAt = new Date().toISOString();
                await client.execute({
                    sql: `UPDATE "_prisma_migrations"
                SET "finished_at" = ?, "applied_steps_count" = ?
                WHERE "id" = ?`,
                    args: [finishedAt, 1, id],
                });
                console.log(`Applied migration: ${migrationName}`);
                appliedCount++;
            }
            catch (error) {
                const message = error instanceof Error ? error.message : String(error);
                await client.execute({
                    sql: `UPDATE "_prisma_migrations" SET "logs" = ? WHERE "id" = ?`,
                    args: [message, id],
                });
                throw new Error(`Migration ${migrationName} failed: ${message}`);
            }
        }
        if (appliedCount === 0) {
            console.log('No pending LibSQL migrations.');
        }
        else {
            console.log(`Applied ${appliedCount} migration(s).`);
        }
    }
    finally {
        await client.close();
    }
}
main().catch((error) => {
    console.error('LibSQL migration failed:', error instanceof Error ? error.message : String(error));
    process.exit(1);
});
