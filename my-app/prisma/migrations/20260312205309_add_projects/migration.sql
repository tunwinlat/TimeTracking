-- CreateTable
CREATE TABLE "projects" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "color" TEXT NOT NULL DEFAULT '#6366f1',
    "craft_folder_id" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "projects_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_tasks" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "notes" TEXT NOT NULL DEFAULT '',
    "project_id" TEXT,
    "started_at" DATETIME NOT NULL,
    "ended_at" DATETIME,
    "total_duration" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "pause_on_switch" BOOLEAN NOT NULL DEFAULT true,
    "is_current" BOOLEAN NOT NULL DEFAULT false,
    "is_running" BOOLEAN NOT NULL DEFAULT true,
    "last_resumed_at" DATETIME,
    "day_id" TEXT,
    "craft_doc_id" TEXT,
    "craft_doc_url" TEXT,
    "craft_folder_id" TEXT,
    "craft_synced_at" DATETIME,
    "craft_sync_error" TEXT,
    "craft_sync_status" TEXT NOT NULL DEFAULT 'pending',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "tasks_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "tasks_day_id_fkey" FOREIGN KEY ("day_id") REFERENCES "days" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "tasks_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_tasks" ("craft_doc_id", "craft_doc_url", "craft_folder_id", "craft_sync_error", "craft_sync_status", "craft_synced_at", "created_at", "day_id", "ended_at", "id", "is_current", "is_running", "last_resumed_at", "notes", "pause_on_switch", "started_at", "status", "title", "total_duration", "updated_at", "user_id") SELECT "craft_doc_id", "craft_doc_url", "craft_folder_id", "craft_sync_error", "craft_sync_status", "craft_synced_at", "created_at", "day_id", "ended_at", "id", "is_current", "is_running", "last_resumed_at", "notes", "pause_on_switch", "started_at", "status", "title", "total_duration", "updated_at", "user_id" FROM "tasks";
DROP TABLE "tasks";
ALTER TABLE "new_tasks" RENAME TO "tasks";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
