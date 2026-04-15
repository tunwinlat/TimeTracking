'use client'

import React from 'react'
import { cn } from '@/lib/utils'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'

interface Risk {
  id: string
  title: string
  likelihood: number
  impact: number
  color?: string
}

interface RiskMatrixProps {
  risks: Risk[]
  onCellClick?: (likelihood: number, impact: number) => void
  onRiskClick?: (riskId: string) => void
}

const getCellColor = (likelihood: number, impact: number) => {
  const score = likelihood * impact
  if (score >= 16) return 'bg-red-500 hover:bg-red-600 text-white'
  if (score >= 10) return 'bg-orange-400 hover:bg-orange-500 text-white'
  if (score >= 5) return 'bg-yellow-300 hover:bg-yellow-400 text-slate-900'
  return 'bg-green-400 hover:bg-green-500 text-white'
}

export function RiskMatrix({ risks, onCellClick, onRiskClick }: RiskMatrixProps) {
  const levels = [5, 4, 3, 2, 1]
  const impacts = [1, 2, 3, 4, 5]

  return (
    <div className="flex flex-col w-full max-w-lg mx-auto">
      <div className="flex">
        {/* Y-axis label */}
        <div className="relative w-8 flex items-center justify-center">
          <div className="absolute -rotate-90 whitespace-nowrap text-xs font-bold text-slate-500 tracking-wider">
            LIKELIHOOD
          </div>
        </div>

        <div className="flex-1">
          {/* Matrix Grid */}
          <div className="grid grid-cols-5 border-2 border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden shadow-sm">
            {levels.map((l) => (
              <React.Fragment key={`l-${l}`}>
                {impacts.map((i) => {
                  const cellRisks = risks.filter((r) => r.likelihood === l && r.impact === i)
                  return (
                    <div
                      key={`cell-${l}-${i}`}
                      onClick={() => onCellClick?.(l, i)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          onCellClick?.(l, i)
                        }
                      }}
                      role="button"
                      tabIndex={0}
                      aria-label={`Add risk at likelihood ${l} and impact ${i}`}
                      className={cn(
                        'aspect-square border-[0.5px] border-black/5 dark:border-white/5 flex flex-wrap items-center justify-center p-1 relative transition-colors cursor-pointer group focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-500 outline-none',
                        getCellColor(l, i)
                      )}
                    >
                      {/* Cell Coordinate Hint (hover) */}
                      <span className="absolute top-0.5 right-1 text-[8px] opacity-0 group-hover:opacity-40 font-mono">
                        {l},{i}
                      </span>
                      
                      <div className="flex flex-wrap gap-0.5 justify-center">
                        {cellRisks.map((risk) => (
                          <Tooltip key={risk.id} delayDuration={300}>
                            <TooltipTrigger asChild>
                              <div
                                onClick={(e) => {
                                  e.stopPropagation()
                                  onRiskClick?.(risk.id)
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault()
                                    e.stopPropagation()
                                    onRiskClick?.(risk.id)
                                  }
                                }}
                                role="button"
                                tabIndex={0}
                                className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-white/30 dark:bg-black/20 border border-white/40 flex items-center justify-center text-[8px] sm:text-[10px] font-bold shadow-sm hover:scale-110 hover:bg-white/50 transition-transform cursor-pointer focus-visible:ring-2 focus-visible:ring-white outline-none"
                              >
                                <span className="sr-only">Edit risk: </span>
                                {risk.title.charAt(0).toUpperCase()}
                              </div>
                            </TooltipTrigger>
                            <TooltipContent side="top">
                              <p className="text-xs">{risk.title}</p>
                            </TooltipContent>
                          </Tooltip>
                        ))}
                      </div>
                    </div>
                  )
                })}
              </React.Fragment>
            ))}
          </div>
          
          {/* X-axis labels */}
          <div className="grid grid-cols-5 mt-2">
            {impacts.map((i) => (
              <div key={`xi-${i}`} className="text-[10px] text-center font-bold text-slate-400">
                {i}
              </div>
            ))}
          </div>
          <div className="text-center text-xs font-bold text-slate-500 mt-1 tracking-wider">
            IMPACT
          </div>
        </div>
      </div>
      
      {/* Legend */}
      <div className="flex justify-center gap-4 mt-6 flex-wrap">
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded-full bg-green-400" />
          <span className="text-[10px] font-medium text-slate-500">Low</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded-full bg-yellow-300" />
          <span className="text-[10px] font-medium text-slate-500">Medium</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded-full bg-orange-400" />
          <span className="text-[10px] font-medium text-slate-500">High</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded-full bg-red-500" />
          <span className="text-[10px] font-medium text-slate-500">Critical</span>
        </div>
      </div>
    </div>
  )
}
