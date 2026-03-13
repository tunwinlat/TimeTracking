'use client'

import { useEffect, useState, useCallback } from 'react'
import { toast } from 'sonner'
import { ArchiveRestore, FolderOpen, AlertTriangle } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'

interface ArchivedProject {
  id: string
  name: string
  color: string
  updatedAt: string
  _count: { risks: number }
}

interface ArchivedProjectsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onRestored: () => void
}

export function ArchivedProjectsDialog({
  open,
  onOpenChange,
  onRestored,
}: ArchivedProjectsDialogProps) {
  const [projects, setProjects] = useState<ArchivedProject[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [restoringId, setRestoringId] = useState<string | null>(null)

  const fetchArchived = useCallback(async () => {
    setIsLoading(true)
    try {
      const res = await fetch('/api/projects/archived')
      if (!res.ok) throw new Error('Failed to fetch')
      const data = await res.json()
      setProjects(data.projects)
    } catch {
      toast.error('Failed to load archived projects')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (open) fetchArchived()
  }, [open, fetchArchived])

  const handleRestore = async (project: ArchivedProject) => {
    setRestoringId(project.id)
    try {
      const res = await fetch(`/api/projects/${project.id}/restore`, { method: 'POST' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to restore')
      toast.success(`Project "${project.name}" restored`)
      setProjects((prev) => prev.filter((p) => p.id !== project.id))
      onRestored()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to restore project')
    } finally {
      setRestoringId(null)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArchiveRestore className="w-5 h-5" />
            Archived Projects
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-2 max-h-96 overflow-y-auto">
          {isLoading ? (
            <p className="text-sm text-slate-500 py-4 text-center">Loading...</p>
          ) : projects.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-8 text-slate-400">
              <FolderOpen className="w-8 h-8" />
              <p className="text-sm">No archived projects</p>
            </div>
          ) : (
            projects.map((project) => (
              <div
                key={project.id}
                className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-3 h-3 rounded-full flex-shrink-0"
                    style={{ backgroundColor: project.color }}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{project.name}</p>
                    {project._count.risks > 0 && (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {project._count.risks} risk{project._count.risks !== 1 ? 's' : ''} will be restored
                      </p>
                    )}
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleRestore(project)}
                  disabled={restoringId === project.id}
                  className="flex-shrink-0"
                >
                  <ArchiveRestore className="w-3.5 h-3.5 mr-1.5" />
                  {restoringId === project.id ? 'Restoring...' : 'Restore'}
                </Button>
              </div>
            ))
          )}
        </div>

        {projects.length > 0 && (
          <p className="text-xs text-slate-500 dark:text-slate-400 flex items-start gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
            Restoring brings back the project and its risks. Past tasks remain in history — you&apos;ll need to create new ones.
          </p>
        )}
      </DialogContent>
    </Dialog>
  )
}
