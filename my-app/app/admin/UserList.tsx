'use client'

import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Trash2 } from 'lucide-react'
import { User } from './types'

interface UserListProps {
  users: User[]
  currentUser: any
  onToggleActive: (userId: string, isActive: boolean) => void
  onDeleteUser: (userId: string) => void
}

export function UserList({ users, currentUser, onToggleActive, onDeleteUser }: UserListProps) {
  return (
    <div className="space-y-4">
      {users.map((u) => (
        <div
          key={u.id}
          className="flex items-center justify-between p-4 border rounded-lg"
        >
          <div>
            <div className="font-medium">
              {u.username}
              {u.id === currentUser?.id && (
                <span className="ml-2 text-sm text-slate-400">(You)</span>
              )}
            </div>
            <div className="text-sm text-slate-500">{u.email}</div>
            <div className="flex items-center gap-2 mt-1">
              {u.isAdmin && (
                <span className="text-xs bg-slate-900 text-white px-2 py-0.5 rounded">
                  Admin
                </span>
              )}
              <span
                className={`text-xs px-2 py-0.5 rounded ${
                  u.isActive
                    ? 'bg-green-100 text-green-700'
                    : 'bg-red-100 text-red-700'
                }`}
              >
                {u.isActive ? 'Active' : 'Inactive'}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Switch
              checked={u.isActive}
              onCheckedChange={(checked) =>
                onToggleActive(u.id, checked)
              }
              disabled={u.id === currentUser?.id}
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => onDeleteUser(u.id)}
              disabled={u.id === currentUser?.id}
              aria-label={`Delete user ${u.username}`}
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        </div>
      ))}
    </div>
  )
}
