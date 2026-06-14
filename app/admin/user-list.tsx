import { Switch } from '@/components/ui/switch'
import { Button } from '@/components/ui/button'
import { Trash2, Shield } from 'lucide-react'
import { User } from './types'

interface UserListProps {
  users: User[]
  currentUser: { id: string } | null | undefined
  onToggleActive: (userId: string, isActive: boolean) => void
  onToggleAdmin: (userId: string, isAdmin: boolean) => void
  onDelete: (userId: string) => void
}

export function UserList({ users, currentUser, onToggleActive, onToggleAdmin, onDelete }: UserListProps) {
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
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-slate-400" aria-hidden="true" />
              <Switch
                checked={u.isAdmin}
                onCheckedChange={(checked) =>
                  onToggleAdmin(u.id, checked)
                }
                disabled={u.id === currentUser?.id}
                aria-label={`${u.isAdmin ? 'Remove admin role from' : 'Make admin'} ${u.username}`}
              />
            </div>
            <Switch
              checked={u.isActive}
              onCheckedChange={(checked) =>
                onToggleActive(u.id, checked)
              }
              disabled={u.id === currentUser?.id}
              aria-label={`${u.isActive ? 'Deactivate' : 'Activate'} ${u.username}`}
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => onDelete(u.id)}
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
