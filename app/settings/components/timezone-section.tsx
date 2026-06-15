'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/components/auth-provider'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Globe } from 'lucide-react'
import { toast } from 'sonner'

function getTimeZones(): string[] {
  try {
    return Intl.supportedValuesOf('timeZone')
  } catch {
    return ['UTC']
  }
}

export function TimeZoneSection() {
  const { user, checkAuth } = useAuth()
  const [timeZone, setTimeZone] = useState(user?.timeZone || 'UTC')
  const [isSaving, setIsSaving] = useState(false)
  const timeZones = getTimeZones()

  useEffect(() => {
    if (user?.timeZone) {
      setTimeZone(user.timeZone)
    }
  }, [user?.timeZone])

  const handleSave = async () => {
    setIsSaving(true)
    try {
      const response = await fetch('/api/user', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ timeZone }),
      })
      if (!response.ok) throw new Error('Failed to update timezone')
      toast.success('Timezone updated')
      await checkAuth()
    } catch {
      toast.error('Failed to update timezone')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Globe className="w-5 h-5 text-sky-500" />
          Time Zone
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="timezone">Your time zone</Label>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Deadlines are stored in UTC and displayed in your selected time zone.
          </p>
          <Select value={timeZone} onValueChange={setTimeZone}>
            <SelectTrigger id="timezone" className="w-full">
              <SelectValue placeholder="Select time zone" />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              {timeZones.map((tz) => (
                <SelectItem key={tz} value={tz}>
                  {tz}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button onClick={handleSave} disabled={isSaving || timeZone === user?.timeZone}>
          {isSaving ? 'Saving...' : 'Save Time Zone'}
        </Button>
      </CardContent>
    </Card>
  )
}
