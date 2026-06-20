'use client'

import React, { useState, useEffect } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { type Risk } from './risk-table'
import { cn } from '@/lib/utils'

interface NewRiskDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onRiskCreated: () => void
  projectId: string
  editingRisk: Risk | null
  initialCoordinates?: { likelihood: number; impact: number }
}

export function NewRiskDialog({
  open,
  onOpenChange,
  onRiskCreated,
  projectId,
  editingRisk,
  initialCoordinates
}: NewRiskDialogProps) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [likelihood, setLikelihood] = useState(3)
  const [impact, setImpact] = useState(3)
  const [mitigationPlan, setMitigationPlan] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (editingRisk) {
      setTitle(editingRisk.title)
      setDescription(editingRisk.description || '')
      setLikelihood(editingRisk.likelihood)
      setImpact(editingRisk.impact)
      setMitigationPlan(editingRisk.mitigationPlan || '')
    } else if (open) {
      setTitle('')
      setDescription('')
      setLikelihood(initialCoordinates?.likelihood || 3)
      setImpact(initialCoordinates?.impact || 3)
      setMitigationPlan('')
    }
  }, [editingRisk, open, initialCoordinates])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return

    setIsSubmitting(true)
    try {
      const url = editingRisk ? `/api/risks/${editingRisk.id}` : '/api/risks'
      const method = editingRisk ? 'PATCH' : 'POST'
      
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId,
          title,
          description,
          likelihood,
          impact,
          mitigationPlan,
        }),
      })

      if (!res.ok) throw new Error('Failed to save risk')
      
      toast.success(editingRisk ? 'Risk updated' : 'Risk added up matrix')
      onRiskCreated()
      onOpenChange(false)
    } catch (error) {
      toast.error('Failed to save risk')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>{editingRisk ? 'Edit Risk' : 'Add New Risk to Matrix'}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="title">Risk Title</Label>
            <Input
              id="title"
              placeholder="What is the potential risk?"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Event Description (optional)</Label>
            <Textarea
              id="description"
              placeholder="Describe the trigger or potential impact..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-3">
              <Label htmlFor="likelihood" className="text-xs uppercase font-bold text-slate-500">Likelihood (1-5)</Label>
              <div className="flex items-center gap-3">
                <input 
                  id="likelihood"
                  type="range" min="1" max="5" step="1" 
                  value={likelihood} 
                  onChange={(e) => setLikelihood(Number(e.target.value))}
                  className="flex-1 accent-indigo-500 h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer"
                />
                <span className="w-8 h-8 flex items-center justify-center rounded-md bg-slate-100 dark:bg-slate-800 font-bold border tabular-nums">
                  {likelihood}
                </span>
              </div>
            </div>
            <div className="space-y-3">
              <Label htmlFor="impact" className="text-xs uppercase font-bold text-slate-500">Impact (1-5)</Label>
              <div className="flex items-center gap-3">
                <input 
                  id="impact"
                  type="range" min="1" max="5" step="1" 
                  value={impact} 
                  onChange={(e) => setImpact(Number(e.target.value))}
                  className="flex-1 accent-indigo-500 h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer"
                />
                <span className="w-8 h-8 flex items-center justify-center rounded-md bg-slate-100 dark:bg-slate-800 font-bold border tabular-nums">
                  {impact}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 mb-1">
              <Label htmlFor="mitigation" className="text-indigo-600 dark:text-indigo-400 font-semibold">Mitigation Plan</Label>
            </div>
            <Textarea
              id="mitigation"
              placeholder="How will we prevent or respond to this risk?"
              value={mitigationPlan}
              onChange={(e) => setMitigationPlan(e.target.value)}
              rows={3}
              className="border-indigo-100 dark:border-indigo-900/50 focus-visible:ring-indigo-500"
            />
          </div>

          <DialogFooter className="pt-4">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button 
              type="submit" 
              className="bg-indigo-600 hover:bg-indigo-700 text-white"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Saving...' : editingRisk ? 'Update Risk' : 'Add to Matrix'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
