'use client'

import { FolderPlus, Folder, X, Inbox } from 'lucide-react'
import { Button } from '@/components/ui/button'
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
import { MoreHorizontal, Pencil, Trash2, AlertTriangle } from 'lucide-react'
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

  const handleDelete = async () => {
    if (!projectToDelete) return
    const { id: projectId, name: projectName } = projectToDelete
    
    setDeletingId(projectId)
    setProjectToDelete(null)
    
    try {
      const res = await fetch(`/api/projects/${projectId}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Failed to archive project')
      toast.success(`Project "${projectName}" archived`)
      // If we were viewing this project, switch to no-project view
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
    <div className="flex items-center gap-1.5 overflow-x-auto pb-0" style={{ scrollbarWidth: 'none' }}>
      {/* "No Project" / Inbox tab */}
      <Tooltip delayDuration={300}>
        <TooltipTrigger asChild>
          <button
            onClick={() => onSelectProject('none')}
            className={cn(
              'flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-all flex-shrink-0 border',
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
                  onClick={() => onSelectProject(project.id)}
                  className={cn(
                    'flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-all border',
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
                  className="p-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors flex-shrink-0"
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

      {/* Add project button */}
      <button
        onClick={onNewProject}
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-all flex-shrink-0 text-slate-500 hover:text-slate-700 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-300 dark:hover:bg-slate-800 border border-dashed border-slate-300 dark:border-slate-600 hover:border-slate-400 dark:hover:border-slate-500"
        aria-label="Add new project"
      >
        <FolderPlus className="w-3.5 h-3.5" />
        <span>New Project</span>
      </button>

      {/* Archive Confirmation Dialog */}
      <AlertDialog open={!!projectToDelete} onOpenChange={(open) => !open && setProjectToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-red-500" />
              Archive Project?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to archive <strong>"{projectToDelete?.name}"</strong>? 
              This will remove the project from your list, but all associated tasks will remain intact.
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
    </div>
  )
}
