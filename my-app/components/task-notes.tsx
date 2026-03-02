'use client'

import { useState, useCallback, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { FileText, Check } from 'lucide-react'
import { debounce } from '@/lib/debounce'
import { toast } from 'sonner'

interface TaskNotesProps {
  taskId: string
  notes: string
  onNotesChange: () => void
}

export function TaskNotes({ taskId, notes: initialNotes, onNotesChange }: TaskNotesProps) {
  const [notes, setNotes] = useState(initialNotes)
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'idle'>('saved')

  // Update local notes when prop changes
  useEffect(() => {
    setNotes(initialNotes)
  }, [initialNotes, taskId])

  // Auto-save notes with debounce
  const saveNotes = useCallback(
    debounce(async (newNotes: string) => {
      setSaveStatus('saving')
      try {
        const response = await fetch(`/api/tasks/${taskId}/notes`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ notes: newNotes }),
        })

        if (!response.ok) throw new Error('Failed to save notes')

        setSaveStatus('saved')
        onNotesChange()
      } catch (error) {
        setSaveStatus('idle')
        toast.error('Failed to save notes')
      }
    }, 1000),
    [taskId, onNotesChange]
  )

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newNotes = e.target.value
    setNotes(newNotes)
    setSaveStatus('idle')
    saveNotes(newNotes)
  }

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5" />
            Notes
          </div>
          <div className="flex items-center gap-1 text-sm">
            {saveStatus === 'saved' && (
              <>
                <Check className="w-4 h-4 text-green-500" />
                <span className="text-green-600">Saved</span>
              </>
            )}
            {saveStatus === 'saving' && (
              <span className="text-slate-400">Saving...</span>
            )}
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Textarea
          value={notes}
          onChange={handleChange}
          placeholder="Enter your notes here... They will be auto-saved as you type."
          className="min-h-[300px] resize-none"
        />
      </CardContent>
    </Card>
  )
}
