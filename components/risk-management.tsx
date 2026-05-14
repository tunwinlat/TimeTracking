'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { RiskMatrix } from './risk-matrix'
import { RiskTable, type Risk } from './risk-table'
import { NewRiskDialog } from './new-risk-dialog'
import { Button } from '@/components/ui/button'
import { Plus, ShieldAlert, Table as TableIcon, LayoutGrid, Info, Share2, ExternalLink, CheckCircle2, FileDown } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { exportRisksToPDF } from '@/lib/risk-pdf-export'

interface RiskManagementProps {
  projectId: string
  projectName?: string
  onTasksChanged?: () => void
}

export function RiskManagement({ projectId, projectName = 'Project', onTasksChanged }: RiskManagementProps) {
  const [risks, setRisks] = useState<Risk[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingRisk, setEditingRisk] = useState<Risk | null>(null)
  const [initialCoords, setInitialCoords] = useState<{ likelihood: number; impact: number } | undefined>()
  const [viewMode, setViewMode] = useState<'both' | 'matrix' | 'table'>('both')
  const [isSyncing, setIsSyncing] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [craftUrl, setCraftUrl] = useState<string | null>(null)

  const fetchRisks = useCallback(async () => {
    try {
      setIsLoading(true)
      const res = await fetch(`/api/risks?projectId=${projectId}`)
      if (!res.ok) throw new Error('Failed to fetch risks')
      const data = await res.json()
      setRisks(data.risks)
    } catch (error) {
      toast.error('Failed to load risk data')
    } finally {
      setIsLoading(false)
    }
  }, [projectId])

  useEffect(() => {
    fetchRisks()
  }, [fetchRisks, projectId])

  const handleCellClick = (likelihood: number, impact: number) => {
    setEditingRisk(null)
    setInitialCoords({ likelihood, impact })
    setIsDialogOpen(true)
  }

  const handleRiskClick = (riskId: string) => {
    const risk = risks.find(r => r.id === riskId)
    if (risk) {
      setEditingRisk(risk)
      setIsDialogOpen(true)
    }
  }

  const handleDelete = async (riskId: string) => {
    if (!confirm('Are you sure you want to remove this risk?')) return
    
    try {
      const res = await fetch(`/api/risks/${riskId}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Failed to delete risk')
      toast.success('Risk removed')
      fetchRisks()
    } catch {
      toast.error('Failed to delete risk')
    }
  }

  const handleToggleStatus = async (riskId: string, currentStatus: string) => {
    const nextStatus = currentStatus === 'mitigated' ? 'open' : 'mitigated'
    try {
      const res = await fetch(`/api/risks/${riskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus })
      })
      if (!res.ok) throw new Error('Failed to update status')
      fetchRisks()
    } catch {
      toast.error('Failed to update status')
    }
  }

  const handleTrackTime = async (riskId: string) => {
    try {
      const res = await fetch(`/api/risks/${riskId}/track`, { method: 'POST' })
      if (!res.ok) throw new Error('Failed to start tracking')
      const data = await res.json()
      
      toast.success(`Started tracking mitigation: ${data.task.title}`)
      
      // Notify parent to refresh tasks
      if (onTasksChanged) {
        onTasksChanged()
      }
      
      fetchRisks()
    } catch (error) {
      toast.error('Failed to start time tracking for this risk')
    }
  }

  const handleSyncToCraft = async () => {
    if (risks.length === 0) {
      toast.error('Add some risks before syncing to Craft')
      return
    }

    setIsSyncing(true)
    try {
      const res = await fetch(`/api/projects/${projectId}/sync-risks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone })
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Sync failed')

      setCraftUrl(data.docUrl)
      toast.success('Risk Management synced to Craft')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to sync with Craft')
    } finally {
      setIsSyncing(false)
    }
  }

  const handleExportPDF = async () => {
    if (risks.length === 0) {
      toast.error('Add some risks before exporting')
      return
    }

    setIsExporting(true)
    try {
      await exportRisksToPDF({
        projectName: projectName,
        risks: risks
      })
      toast.success('Risk Report generated')
    } catch (error) {
      toast.error('Failed to generate PDF')
    } finally {
      setIsExporting(false)
    }
  }

  if (isLoading && risks.length === 0) {
    return <div className="text-center py-12 text-slate-500">Loading risk management...</div>
  }

  return (
    <div className="space-y-8 pb-12">
      {/* Risk Management Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-500">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold">Risk Management</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Assess potential project threats and mitigation strategies</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border dark:border-slate-700" role="tablist" aria-label="Risk views">
            <button
              role="tab"
              aria-selected={viewMode === 'both'}
              onClick={() => setViewMode('both')}
              className={cn(
                "focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none",
                "p-1.5 rounded-md text-xs font-medium transition-all flex items-center gap-1.5",
                viewMode === 'both' ? "bg-white dark:bg-slate-700 shadow-sm text-indigo-600 dark:text-indigo-400" : "text-slate-500 hover:text-slate-700"
              )}
              aria-label="Split View"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Split</span>
            </button>
            <button
              role="tab"
              aria-selected={viewMode === 'matrix'}
              onClick={() => setViewMode('matrix')}
              className={cn(
                "focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none",
                "p-1.5 rounded-md text-xs font-medium transition-all flex items-center gap-1.5",
                viewMode === 'matrix' ? "bg-white dark:bg-slate-700 shadow-sm text-indigo-600 dark:text-indigo-400" : "text-slate-500 hover:text-slate-700"
              )}
              aria-label="Matrix View"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Matrix</span>
            </button>
            <button
              role="tab"
              aria-selected={viewMode === 'table'}
              onClick={() => setViewMode('table')}
              className={cn(
                "focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none",
                "p-1.5 rounded-md text-xs font-medium transition-all flex items-center gap-1.5",
                viewMode === 'table' ? "bg-white dark:bg-slate-700 shadow-sm text-indigo-600 dark:text-indigo-400" : "text-slate-500 hover:text-slate-700"
              )}
              aria-label="Table View"
            >
              <TableIcon className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Table</span>
            </button>
          </div>

          <Button
            variant="outline"
            onClick={handleSyncToCraft}
            disabled={isSyncing}
            className="hidden sm:flex border-indigo-200 text-indigo-700 hover:bg-indigo-50 dark:border-indigo-900 dark:text-indigo-400 dark:hover:bg-indigo-900/30"
          >
            <Share2 className={cn("w-4 h-4 mr-2", isSyncing && "animate-spin")} />
            {isSyncing ? 'Syncing...' : 'Sync to Craft'}
          </Button>

          <Button
            variant="outline"
            onClick={handleExportPDF}
            disabled={isExporting}
            className="hidden sm:flex border-indigo-200 text-indigo-700 hover:bg-indigo-50 dark:border-indigo-900 dark:text-indigo-400 dark:hover:bg-indigo-900/30"
          >
            <FileDown className={cn("w-4 h-4 mr-2", isExporting && "animate-spin")} />
            {isExporting ? 'Exporting...' : 'Export PDF'}
          </Button>

          <Button 
            onClick={() => {
              setEditingRisk(null)
              setInitialCoords(undefined)
              setIsDialogOpen(true)
            }}
            className="bg-indigo-600 hover:bg-indigo-700 text-white"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Risk
          </Button>
        </div>
      </div>

      {craftUrl && (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-900/50 rounded-lg flex items-center justify-between animate-in fade-in slide-in-from-top-2">
          <div className="flex items-center gap-2 text-xs text-emerald-800 dark:text-emerald-400 font-medium">
            <CheckCircle2 className="w-4 h-4" />
            Risk report is available in Craft
          </div>
          <Button variant="link" size="sm" className="h-auto p-0 text-xs gap-1" asChild>
            <a href={craftUrl} target="_blank" rel="noopener noreferrer">
              Open Document <ExternalLink className="w-3 h-3" />
            </a>
          </Button>
        </div>
      )}

      <div className={cn(
        "grid gap-8",
        viewMode === 'both' ? "grid-cols-1 lg:grid-cols-12" : "grid-cols-1"
      )}>
        {/* Visual Matrix Section */}
        {(viewMode === 'both' || viewMode === 'matrix') && (
          <div className={cn(
            "space-y-4",
            viewMode === 'both' ? "lg:col-span-5" : ""
          )}>
            <div className="bg-white dark:bg-slate-900 border rounded-xl p-6 shadow-sm">
              <div className="flex items-center justify-between mb-6">
                <h3 className="font-bold text-sm text-slate-700 dark:text-slate-300 flex items-center gap-2">
                  5x5 Heatmap Matrix
                </h3>
                <div className="text-[10px] text-slate-400 bg-slate-50 dark:bg-slate-800 px-2 py-1 rounded border dark:border-slate-700">
                  Click a cell to add a risk there
                </div>
              </div>
              <RiskMatrix 
                risks={risks} 
                onCellClick={handleCellClick}
                onRiskClick={handleRiskClick}
              />
            </div>
            
            <div className="p-4 bg-indigo-50/50 dark:bg-indigo-900/10 border border-indigo-100 dark:border-indigo-900/50 rounded-lg flex gap-3">
              <Info className="w-5 h-5 text-indigo-500 flex-shrink-0" />
              <p className="text-xs text-indigo-700/80 dark:text-indigo-300 line-height-relaxed">
                Plotting risks here helps prioritize mitigation. High IMPACT with high LIKELIHOOD (top-right) requires immediate attention.
              </p>
            </div>
          </div>
        )}

        {/* Mitigation Table Section */}
        {(viewMode === 'both' || viewMode === 'table') && (
          <div className={cn(
            "space-y-4",
            viewMode === 'both' ? "lg:col-span-7" : ""
          )}>
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-bold text-sm text-slate-700 dark:text-slate-300">
                Risk Mitigation Register
              </h3>
              <div className="text-[10px] font-mono text-slate-400">
                TOTAL RISKS: {risks.length} | MITIGATED: {risks.filter(r => r.status === 'mitigated' || r.status === 'closed').length}
              </div>
            </div>
            <RiskTable 
              risks={risks}
              onEdit={(risk) => {
                setEditingRisk(risk)
                setIsDialogOpen(true)
              }}
              onDelete={handleDelete}
              onToggleStatus={handleToggleStatus}
              onTrackTime={handleTrackTime}
            />
          </div>
        )}
      </div>

      <NewRiskDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        onRiskCreated={fetchRisks}
        projectId={projectId}
        editingRisk={editingRisk}
        initialCoordinates={initialCoords}
      />
    </div>
  )
}
