-- CreateIndex
CREATE INDEX "projects_user_id_is_active_idx" ON "projects"("user_id", "is_active");

-- CreateIndex
CREATE INDEX "tasks_user_id_status_idx" ON "tasks"("user_id", "status");

-- CreateIndex
CREATE INDEX "tasks_user_id_is_current_idx" ON "tasks"("user_id", "is_current");
