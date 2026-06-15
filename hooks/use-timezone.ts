import { useAuth } from '@/components/auth-provider'
import { getUserTimeZone } from '@/lib/timezone'

export function useTimeZone(): string {
  const { user } = useAuth()
  return getUserTimeZone(user?.timeZone)
}
