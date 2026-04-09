'use client'

import React from 'react'
import { Button } from '@/components/ui/button'
import { Play, Pencil, Trash2, CheckCircle2, AlertTriangle, Info } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface Risk {
  id: string
  title: string
  description: string
  likelihood: number
  impact: number
  mitigationPlan: string
  status: string
  tasks?: Array<{ id: string; totalDuration: number; isRunning: boolean }>
}

interface RiskTableProps {
  risks: Risk[]
  onEdit: (risk: Risk) => void
  onDelete: (riskId: string) => void
  onToggleStatus: (riskId: string, currentStatus: string) => void
  onTrackTime: (riskId: string) => void
}

const getScoreBadge = (likelihood: number, impact: number) => {
  const score = likelihood * impact
  let bgColor = 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
  let label = 'Low'

  if (score >= 16) {
    bgColor = 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
    label = 'Critical'
  } else if (score >= 10) {
    bgColor = 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400'
    label = 'High'
  } else if (score >= 5) {
    bgColor = 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400'
    label = 'Medium'
  }

  return (
    <div className={cn("px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider", bgColor)}>
      {label} ({score})
    </div>
  )
}

const formatDuration = (seconds: number) => {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}

export function RiskTable({ risks, onEdit, onDelete, onToggleStatus, onTrackTime }: RiskTableProps) {
  if (risks.length === 0) {
    return (
      <div className="text-center py-12 bg-white dark:bg-slate-900 border border-dashed rounded-lg">
        <div className="flex justify-center mb-3">
          <Info className="w-8 h-8 text-slate-300" />
        </div>
        <p className="text-sm text-slate-500">No risks documented yet for this project.</p>
      </div>
    )
  }

  return (
    <div className="rounded-lg border bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-800/50 border-b dark:border-slate-800">
              <th className="px-4 py-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Risk / Mitigation</th>
              <th className="px-4 py-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">L x I</th>
              <th className="px-4 py-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">Time Tracked</th>
              <th className="px-4 py-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y dark:divide-slate-800">
            {risks.map((risk) => {
              const totalSeconds = risk.tasks?.reduce((sum, t) => sum + t.totalDuration, 0) || 0
              const isAnyRunning = risk.tasks?.some(t => t.isRunning) || false

              return (
                <tr key={risk.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                  <td className="px-4 py-4 min-w-[280px]">
                    <div className="flex items-start gap-3">
                      <button 
                        onClick={() => onToggleStatus(risk.id, risk.status)}
                        className={cn(
                          "focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none rounded-full",
                          "mt-0.5 flex-shrink-0 transition-colors",
                          risk.status === 'mitigated' || risk.status === 'closed'
                            ? "text-emerald-500" 
                            : "text-slate-300 hover:text-slate-400"
                        )}
                        aria-label={risk.status === 'mitigated' || risk.status === 'closed' ? `Mark risk "${risk.title}" as open` : `Mark risk "${risk.title}" as mitigated`}
                      >
                        {risk.status === 'mitigated' || risk.status === 'closed' ? <CheckCircle2 className="w-5 h-5" /> : <div className="w-5 h-5 rounded-full border-2 border-current" />}
                      </button>
                      <div className="space-y-1">
                        <div className="font-semibold text-sm flex items-center gap-2">
                          {risk.title}
                          {risk.status === 'open' && (risk.likelihood * risk.impact >= 10) && (
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                          )}
                        </div>
                        {risk.description && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 italic">
                            {risk.description}
                          </p>
                        )}
                        {risk.mitigationPlan && (
                          <div className="mt-2 p-2 rounded bg-slate-50 dark:bg-slate-800/80 border dark:border-slate-700">
                            <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase block mb-1">Mitigation Plan</span>
                            <p className="text-xs text-slate-700 dark:text-slate-300">
                              {risk.mitigationPlan}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex flex-col gap-1">
                      <div className="text-[10px] font-mono text-slate-400">
                        L:{risk.likelihood} I:{risk.impact}
                      </div>
                      {getScoreBadge(risk.likelihood, risk.impact)}
                    </div>
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap">
                    <div className="flex flex-col">
                      <span className="text-sm font-medium tabular-nums">
                        {totalSeconds > 0 ? formatDuration(totalSeconds) : '--'}
                      </span>
                      {isAnyRunning && (
                        <span className="text-[10px] text-emerald-500 font-bold animate-pulse uppercase tracking-tighter">
                          Tracking now
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-4 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onTrackTime(risk.id)}
                        className={cn(
                          "h-8 w-8 p-0 rounded-full",
                          isAnyRunning ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400" : ""
                        )}
                        title="Track mitigation time"
                        aria-label={`Track mitigation time for ${risk.title}`}
                      >
                        <Play className={cn("w-4 h-4", isAnyRunning ? "fill-current" : "")} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onEdit(risk)}
                        className="h-8 w-8 p-0 rounded-full text-slate-400 hover:text-slate-600"
                        aria-label={`Edit risk ${risk.title}`}
                      >
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onDelete(risk.id)}
                        className="h-8 w-8 p-0 rounded-full text-slate-400 hover:text-red-500"
                        aria-label={`Delete risk ${risk.title}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
