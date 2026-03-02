'use client'

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { AlertTriangle, Loader2 } from 'lucide-react'

interface CompleteDayDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
  taskCount: number
  runningTaskCount?: number
  isLoading?: boolean
}

export function CompleteDayDialog({
  open,
  onOpenChange,
  onConfirm,
  taskCount,
  runningTaskCount = 0,
  isLoading = false,
}: CompleteDayDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-500" />
            Complete Day
          </DialogTitle>
          <DialogDescription className="space-y-2">
            Are you sure you want to complete the day? This will close all {taskCount} active task
            {taskCount !== 1 ? 's' : ''} and save them to your history.
            {runningTaskCount > 0 && (
              <span className="block text-amber-600 font-medium">
                {runningTaskCount} task{runningTaskCount !== 1 ? 's are' : ' is'} currently running and will be stopped.
              </span>
            )}
            <span className="block text-sm text-slate-500">
              This action cannot be undone. Each task will be saved individually to Craft (if configured).
            </span>
            {isLoading && (
              <span className="block text-amber-600">
                Completing day... Please wait.
              </span>
            )}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button 
            variant="outline" 
            onClick={() => onOpenChange(false)}
            disabled={isLoading}
          >
            Cancel
          </Button>
          <Button 
            variant="destructive" 
            onClick={onConfirm}
            disabled={isLoading}
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Completing...
              </>
            ) : (
              'Complete Day'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
