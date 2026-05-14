'use client'

import { useState, useCallback, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { FileText, Check, Sparkles, Copy, CheckCheck } from 'lucide-react'
import { debounce } from '@/lib/debounce'
import { toast } from 'sonner'

interface TaskNotesProps {
  taskId: string
  notes: string
  onNotesChange?: (newNotes: string) => void
}

// Quick note templates
const NOTE_TEMPLATES = [
  { label: 'Meeting', template: 'Attendees:\n\nAgenda:\n\nKey decisions:\n\nAction items:\n' },
  { label: 'Bug Fix', template: 'Issue:\n\nRoot cause:\n\nSolution:\n\nTesting:\n' },
  { label: 'Feature', template: 'Objective:\n\nImplementation:\n\nChallenges:\n\nResults:\n' },
  { label: 'Research', template: 'Topic:\n\nFindings:\n\nSources:\n\nNext steps:\n' },
]

export function TaskNotes({ taskId, notes: initialNotes, onNotesChange }: TaskNotesProps) {
  const [notes, setNotes] = useState(initialNotes)
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'idle'>('saved')
  const [copied, setCopied] = useState(false)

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
        if (onNotesChange) onNotesChange(newNotes)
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

  const insertTemplate = (template: string) => {
    const newNotes = notes ? `${notes}\n\n${template}` : template
    setNotes(newNotes)
    setSaveStatus('idle')
    saveNotes(newNotes)
    toast.success('Template inserted')
  }

  const handleCopy = () => {
    navigator.clipboard.writeText(notes)
    setCopied(true)
    toast.success('Notes copied to clipboard')
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <Card className="flex-1 flex flex-col min-h-[400px]">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5" />
            Notes
          </div>
          <div className="flex items-center gap-2">
            {/* Quick Templates */}
            <div className="hidden sm:flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-slate-400 mr-1" />
              {NOTE_TEMPLATES.map((t) => (
                <button
                  key={t.label}
                  onClick={() => insertTemplate(t.template)}
                  className="text-xs px-2 py-1 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                  aria-label={`Insert ${t.label} template`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1 text-sm ml-2">
              {saveStatus === 'saved' && (
                <>
                  <Check className="w-4 h-4 text-green-500" />
                  <span className="text-green-600 hidden sm:inline mr-2">Saved</span>
                </>
              )}
              {saveStatus === 'saving' && (
                <span className="text-slate-400 mr-2">Saving...</span>
              )}
              <div className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-1 hidden sm:block" />
              <button
                onClick={handleCopy}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                aria-label="Copy notes to clipboard"
                title="Copy notes"
              >
                {copied ? <CheckCheck className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col">
        <Textarea
          value={notes}
          onChange={handleChange}
          placeholder="Enter your notes here... They will be auto-saved as you type.&#10;&#10;Use the templates above for common note structures, or write freely."
          className="flex-1 min-h-[300px] resize-none text-base leading-relaxed"
        />
        {/* Mobile templates */}
        <div className="flex sm:hidden flex-wrap items-center gap-1 mt-3">
          <span className="text-xs text-slate-400">Templates:</span>
          {NOTE_TEMPLATES.map((t) => (
            <button
              key={t.label}
              onClick={() => insertTemplate(t.template)}
              className="text-xs px-2 py-1 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
              aria-label={`Insert ${t.label} template`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
