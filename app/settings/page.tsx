'use client'

import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { ArrowLeft } from 'lucide-react'
import { ChangePasswordSection } from './components/change-password-section'
import { CraftIntegrationSection } from './components/craft-integration-section'
import { TimeZoneSection } from './components/timezone-section'

export default function SettingsPage() {
  const router = useRouter()

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Header */}
      <header className="bg-white dark:bg-slate-900 border-b dark:border-slate-800 px-4 py-3 flex items-center gap-4">
        <Button variant="outline" size="sm" onClick={() => router.push('/')}>
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </Button>
        <h1 className="text-xl font-bold">Settings</h1>
      </header>

      {/* Content */}
      <main className="p-4 max-w-2xl mx-auto space-y-6">
        <TimeZoneSection />
        <ChangePasswordSection />
        <CraftIntegrationSection />
      </main>
    </div>
  )
}
