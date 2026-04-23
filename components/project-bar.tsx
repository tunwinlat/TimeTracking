'use client'

import { FolderPlus, Inbox, MoreHorizontal, Trash2, AlertTriangle, ArchiveRestore } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { ArchivedProjectsDialog } from '@/components/archived-projects-dialog'

export interface Project {
  id: string
  name: string
  color: string
}

// 'none' = no project context (inbox), undefined = all tasks (no filter), project id = that project
export type ProjectFilter = 'none' | string | null

interface ProjectBarProps {
  projects: Project[]
  selectedProjectId: ProjectFilter  // null = all, 'none' = no-project tasks, '<id>' = project
  onSelectProject: (projectId: ProjectFilter) => void
  onNewProject: () => void
  onProjectsChanged: () => void
}

export function ProjectBar({
  projects,
  selectedProjectId,
  onSelectProject,
  onNewProject,
  onProjectsChanged,
}: ProjectBarProps) {
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [projectToDelete, setProjectToDelete] = useState<{ id: string; name: string } | null>(null)
  const [isArchivedOpen, setIsArchivedOpen] = useState(false)

  const handleDelete = async () => {
    if (!projectToDelete) return
    const { id: projectId, name: projectName } = projectToDelete

    setDeletingId(projectId)
    setProjectToDelete(null)

    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
      })
      if (!res.ok) throw new Error('Failed to archive project')
      const data = await res.json()
      const completedMsg = data.completedTasks > 0
        ? ` ${data.completedTasks} task${data.completedTasks !== 1 ? 's' : ''} completed.`
        : ''
      toast.success(`Project "${projectName}" archived.${completedMsg}`)
      if (selectedProjectId === projectId) {
        onSelectProject('none')
      }
      onProjectsChanged()
    } catch {
      toast.error('Failed to archive project')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div role="tablist" aria-label="Projects" className="flex items-center gap-1.5 overflow-x-auto pb-0" style={{ scrollbarWidth: 'none' }}>
      {/* "No Project" / Inbox tab */}
      <Tooltip delayDuration={300}>
        <TooltipTrigger asChild>
          <button
            role="tab"
            aria-selected={selectedProjectId === 'none'}
            onClick={() => onSelectProject('none')}
            className={cn(
              'flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-all flex-shrink-0 border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
              selectedProjectId === 'none'
                ? 'bg-slate-800 text-white border-slate-800 dark:bg-slate-200 dark:text-slate-900 dark:border-slate-200'
                : 'bg-transparent text-slate-600 border-slate-200 hover:bg-slate-50 dark:text-slate-400 dark:border-slate-700 dark:hover:bg-slate-800'
            )}
          >
            <Inbox className="w-3.5 h-3.5 flex-shrink-0" />
            <span>No Project</span>
          </button>
        </TooltipTrigger>
        <TooltipContent side="bottom">Tasks without a project</TooltipContent>
      </Tooltip>

      {/* Divider */}
      {projects.length > 0 && (
        <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 flex-shrink-0" />
      )}

      {/* Project tabs */}
      {projects.map((project) => {
        const isSelected = selectedProjectId === project.id
        return (
          <div key={project.id} className="flex items-center gap-0.5 flex-shrink-0">
            <Tooltip delayDuration={300}>
              <TooltipTrigger asChild>
                <button
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => onSelectProject(project.id)}
                  className={cn(
                    'flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-all border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
                    isSelected
                      ? 'text-white border-transparent shadow-sm'
                      : 'bg-transparent text-slate-600 border-slate-200 hover:bg-slate-50 dark:text-slate-400 dark:border-slate-700 dark:hover:bg-slate-800'
                  )}
                  style={isSelected ? { backgroundColor: project.color, borderColor: project.color } : {}}
                >
                  <span
                    className="w-2 h-2 rounded-full flex-shrink-0"
                    style={{ backgroundColor: isSelected ? 'rgba(255,255,255,0.7)' : project.color }}
                  />
                  <span className="max-w-[120px] truncate">{project.name}</span>
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom">{project.name}</TooltipContent>
            </Tooltip>

            {/* Project actions dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className="p-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors flex-shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                  aria-label={`Options for ${project.name}`}
                >
                  <MoreHorizontal className="w-3.5 h-3.5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-40">
                <DropdownMenuItem
                  className="text-red-600 dark:text-red-400 cursor-pointer"
                  onSelect={() => {
                    setProjectToDelete({ id: project.id, name: project.name })
                  }}
                  disabled={deletingId === project.id}
                >
                  <Trash2 className="w-3.5 h-3.5 mr-2" />
                  {deletingId === project.id ? 'Archiving...' : 'Archive'}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )
      })}

      {/* New Project button */}
      <button
        onClick={onNewProject}
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-all flex-shrink-0 text-slate-500 hover:text-slate-700 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-300 dark:hover:bg-slate-800 border border-dashed border-slate-300 dark:border-slate-600 hover:border-slate-400 dark:hover:border-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        aria-label="Add new project"
      >
        <FolderPlus className="w-3.5 h-3.5" />
        <span>New Project</span>
      </button>

      {/* Archived Projects button */}
      <Tooltip delayDuration={300}>
        <TooltipTrigger asChild>
          <button
            onClick={() => setIsArchivedOpen(true)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-all flex-shrink-0 text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:text-slate-500 dark:hover:text-slate-300 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            aria-label="View archived projects"
          >
            <ArchiveRestore className="w-3.5 h-3.5" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="bottom">Archived projects</TooltipContent>
      </Tooltip>

      {/* Archive Confirmation Dialog */}
      <AlertDialog open={!!projectToDelete} onOpenChange={(open) => !open && setProjectToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
              Archive Project?
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
                <p>
                  Are you sure you want to archive <strong className="text-slate-900 dark:text-slate-100">"{projectToDelete?.name}"</strong>?
                </p>
                <p>All active tasks in this project will be <strong>automatically completed</strong> and saved to history. The project can be restored later from the archived projects list.</p>
                <p className="text-slate-500">Risks associated with this project will be preserved and restored when you bring the project back.</p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              Archive Project
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Archived Projects Dialog */}
      <ArchivedProjectsDialog
        open={isArchivedOpen}
        onOpenChange={setIsArchivedOpen}
        onRestored={() => {
          onProjectsChanged()
        }}
      />
    </div>
  )
}
