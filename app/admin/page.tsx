'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/auth-provider'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ArrowLeft, Plus, UserCog, Settings2 } from 'lucide-react'
import { toast } from 'sonner'
import { User } from './types'
import { UserList } from './user-list'
import { CreateUserDialog } from './create-user-dialog'

export default function AdminPage() {
  const { user } = useAuth()
  const [users, setUsers] = useState<User[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [siteTitle, setSiteTitle] = useState('')
  const [isSavingTitle, setIsSavingTitle] = useState(false)
  const router = useRouter()

  const fetchUsers = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/users')
      if (!response.ok) throw new Error('Failed to fetch users')
      const data = await response.json()
      setUsers(data.users)
    } catch (error) {
      toast.error('Failed to load users')
    } finally {
      setIsLoading(false)
    }
  }, [])

  const fetchSiteTitle = useCallback(async () => {
    try {
      const response = await fetch('/api/settings')
      const data = await response.json()
      setSiteTitle(data.siteTitle ?? '')
    } catch {
      // ignore
    }
  }, [])

  const handleSaveTitle = async () => {
    if (!siteTitle.trim()) return
    setIsSavingTitle(true)
    try {
      const response = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ siteTitle }),
      })
      if (!response.ok) throw new Error('Failed to save')
      toast.success('Site title updated')
    } catch {
      toast.error('Failed to update site title')
    } finally {
      setIsSavingTitle(false)
    }
  }

  useEffect(() => {
    if (user && !user.isAdmin) {
      router.push('/')
      return
    }
    fetchUsers()
    fetchSiteTitle()
  }, [user, router, fetchUsers, fetchSiteTitle])

  const handleToggleActive = async (userId: string, isActive: boolean) => {
    try {
      const response = await fetch(`/api/admin/users/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive }),
      })

      if (!response.ok) throw new Error('Failed to update user')

      toast.success(`User ${isActive ? 'activated' : 'deactivated'}`)
      fetchUsers()
    } catch (error) {
      toast.error('Failed to update user')
    }
  }

  const handleToggleAdmin = async (userId: string, isAdmin: boolean) => {
    try {
      const response = await fetch(`/api/admin/users/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isAdmin }),
      })

      if (!response.ok) throw new Error('Failed to update user')

      toast.success(`User ${isAdmin ? 'promoted to admin' : 'removed from admin role'}`)
      fetchUsers()
    } catch (error) {
      toast.error('Failed to update user')
    }
  }

  const handleDeleteUser = async (userId: string) => {
    if (!confirm('Are you sure you want to delete this user?')) return

    try {
      const response = await fetch(`/api/admin/users/${userId}`, {
        method: 'DELETE',
      })

      if (!response.ok) throw new Error('Failed to delete user')

      toast.success('User deleted successfully')
      fetchUsers()
    } catch (error) {
      toast.error('Failed to delete user')
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-lg">Loading...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Header */}
      <header className="bg-white dark:bg-slate-900 border-b dark:border-slate-800 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="sm" onClick={() => router.push('/')}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
          <h1 className="text-xl font-bold">Admin Panel</h1>
        </div>
        <Button onClick={() => setIsCreateOpen(true)}>
          <Plus className="w-4 h-4 mr-2" />
          Add User
        </Button>
      </header>

      {/* Content */}
      <main className="p-4 max-w-4xl mx-auto space-y-4">
        {/* Site Settings */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings2 className="w-5 h-5" />
              Site Settings
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-end gap-3 max-w-md">
              <div className="flex-1 space-y-2">
                <Label htmlFor="site-title">Site Title</Label>
                <Input
                  id="site-title"
                  value={siteTitle}
                  onChange={(e) => setSiteTitle(e.target.value)}
                  placeholder="Professional Services Dashboard"
                />
              </div>
              <Button onClick={handleSaveTitle} disabled={isSavingTitle || !siteTitle.trim()}>
                {isSavingTitle ? 'Saving...' : 'Save'}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Users */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserCog className="w-5 h-5" />
              Users
            </CardTitle>
          </CardHeader>
          <CardContent>
            <UserList
              users={users}
              currentUser={user}
              onToggleActive={handleToggleActive}
              onToggleAdmin={handleToggleAdmin}
              onDelete={handleDeleteUser}
            />
          </CardContent>
        </Card>
      </main>

      {/* Create User Dialog */}
      <CreateUserDialog
        isOpen={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        onSuccess={fetchUsers}
      />
    </div>
  )
}
