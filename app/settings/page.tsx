'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ArrowLeft, Key, Link2, Check } from 'lucide-react'
import { toast } from 'sonner'

interface CraftFolder {
  id: string
  name: string
  documentCount: number
}

interface CraftConfig {
  apiUrl: string
  folderId: string
  isActive: boolean
  hasApiKey: boolean
}

export default function SettingsPage() {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [craftConfig, setCraftConfig] = useState<CraftConfig>({
    apiUrl: '',
    folderId: '',
    isActive: false,
    hasApiKey: false,
  })
  const [craftApiKey, setCraftApiKey] = useState('')
  const [craftFolders, setCraftFolders] = useState<CraftFolder[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [isTestingConnection, setIsTestingConnection] = useState(false)
  const [isFetchingFolders, setIsFetchingFolders] = useState(false)
  const router = useRouter()

  useEffect(() => {
    fetchCraftConfig()
  }, [])

  const fetchCraftConfig = async () => {
    try {
      const response = await fetch('/api/craft')
      if (!response.ok) throw new Error('Failed to fetch Craft config')
      const data = await response.json()
      if (data.config) {
        setCraftConfig(data.config)
      }
    } catch (error) {
      console.error('Error fetching Craft config:', error)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()

    if (newPassword !== confirmPassword) {
      toast.error('New passwords do not match')
      return
    }

    if (newPassword.length < 8) {
      toast.error('New password must be at least 8 characters')
      return
    }

    setIsLoading(true)
    try {
      const response = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to change password')
      }

      toast.success('Password changed successfully')
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to change password')
    } finally {
      setIsLoading(false)
    }
  }

  const handleTestConnection = async () => {
    if (!craftConfig.apiUrl || !craftApiKey) {
      toast.error('Please enter both API URL and API Key')
      return
    }

    setIsTestingConnection(true)
    try {
      const response = await fetch('/api/craft/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiUrl: craftConfig.apiUrl,
          apiKey: craftApiKey,
        }),
      })

      const data = await response.json()

      if (data.success) {
        toast.success('Connection successful!')
      } else {
        toast.error(data.error || 'Connection failed')
      }
    } catch (error) {
      toast.error('Failed to test connection')
    } finally {
      setIsTestingConnection(false)
    }
  }

  const handleFetchFolders = async () => {
    if (!craftConfig.apiUrl || !craftApiKey) {
      toast.error('Please enter both API URL and API Key')
      return
    }

    setIsFetchingFolders(true)
    try {
      const response = await fetch('/api/craft/folders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiUrl: craftConfig.apiUrl,
          apiKey: craftApiKey,
        }),
      })

      const data = await response.json()

      if (data.success) {
        setCraftFolders(data.folders || [])
        toast.success('Folders fetched successfully')
      } else {
        toast.error(data.error || 'Failed to fetch folders')
      }
    } catch (error) {
      toast.error('Failed to fetch folders')
    } finally {
      setIsFetchingFolders(false)
    }
  }

  const handleSaveCraftConfig = async () => {
    setIsLoading(true)
    try {
      const response = await fetch('/api/craft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...craftConfig,
          apiKey: craftApiKey || undefined,
        }),
      })

      if (!response.ok) throw new Error('Failed to save Craft config')

      toast.success('Craft configuration saved')
      fetchCraftConfig()
      setCraftApiKey('') // Clear the API key input after saving
    } catch (error) {
      toast.error('Failed to save Craft configuration')
    } finally {
      setIsLoading(false)
    }
  }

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
        {/* Change Password */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Key className="w-5 h-5" />
              Change Password
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleChangePassword} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="current-password">Current Password</Label>
                <Input
                  id="current-password"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-password">New Password</Label>
                <Input
                  id="new-password"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  minLength={8}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm-password">Confirm New Password</Label>
                <Input
                  id="confirm-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" disabled={isLoading}>
                {isLoading ? 'Changing...' : 'Change Password'}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Craft Integration */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Link2 className="w-5 h-5" />
              Craft.do Integration
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="craft-api-url">API URL</Label>
              <Input
                id="craft-api-url"
                type="url"
                placeholder="https://connect.craft.do/links/.../api/v1"
                value={craftConfig.apiUrl}
                onChange={(e) =>
                  setCraftConfig({ ...craftConfig, apiUrl: e.target.value })
                }
              />
              <p className="text-sm text-slate-500">
                Your Craft.do API connection URL from the Imagine tab
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="craft-api-key">
                API Key
                {craftConfig.hasApiKey && (
                  <span className="ml-2 text-green-600 text-xs flex items-center gap-1 inline-flex">
                    <Check className="w-3 h-3" />
                    Already configured
                  </span>
                )}
              </Label>
              <Input
                id="craft-api-key"
                type="password"
                placeholder="pdk_..."
                value={craftApiKey}
                onChange={(e) => setCraftApiKey(e.target.value)}
              />
              <p className="text-sm text-slate-500">
                Your Craft.do API key (starts with pdk_)
              </p>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={handleTestConnection}
                disabled={isTestingConnection || !craftConfig.apiUrl}
              >
                {isTestingConnection ? 'Testing...' : 'Test Connection'}
              </Button>
              <Button
                variant="outline"
                onClick={handleFetchFolders}
                disabled={isFetchingFolders || !craftConfig.apiUrl}
              >
                {isFetchingFolders ? 'Fetching...' : 'Fetch Folders'}
              </Button>
            </div>

            {craftFolders.length > 0 && (
              <div className="space-y-2">
                <Label htmlFor="craft-folder">Folder (Optional)</Label>
                <Select
                  value={craftConfig.folderId}
                  onValueChange={(value) =>
                    setCraftConfig({ ...craftConfig, folderId: value === '__none__' ? '' : value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a folder (optional)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">No folder (Unsorted)</SelectItem>
                    {craftFolders.map((folder) => (
                      <SelectItem key={folder.id} value={folder.id}>
                        {folder.name} ({folder.documentCount} docs)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-sm text-slate-500">
                  Select a folder to save time tracking documents to
                </p>
              </div>
            )}

            <div className="flex items-center gap-2">
              <Switch
                id="craft-active"
                checked={craftConfig.isActive}
                onCheckedChange={(checked) =>
                  setCraftConfig({ ...craftConfig, isActive: checked })
                }
              />
              <Label htmlFor="craft-active">Enable Craft integration</Label>
            </div>

            <Button
              onClick={handleSaveCraftConfig}
              disabled={isLoading || !craftConfig.apiUrl}
            >
              {isLoading ? 'Saving...' : 'Save Configuration'}
            </Button>
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
