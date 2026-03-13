import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateSession } from '@/lib/auth'

async function requireAdmin(request: NextRequest) {
  const token = request.cookies.get('session-token')?.value
  if (!token) return { error: 'Not authenticated', status: 401 }

  const user = await validateSession(token)
  if (!user) return { error: 'Invalid session', status: 401 }
  if (!user.isAdmin) return { error: 'Admin access required', status: 403 }

  return { user }
}

// Update site settings (admin only)
export async function PATCH(request: NextRequest) {
  const auth = await requireAdmin(request)
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status })
  }

  try {
    const body = await request.json()
    const { siteTitle } = body

    if (typeof siteTitle !== 'string' || siteTitle.trim().length === 0) {
      return NextResponse.json({ error: 'Invalid site title' }, { status: 400 })
    }

    const setting = await prisma.appSetting.upsert({
      where: { key: 'site_title' },
      update: { value: siteTitle.trim() },
      create: { key: 'site_title', value: siteTitle.trim() },
    })

    return NextResponse.json({ siteTitle: setting.value })
  } catch (error) {
    console.error('Update settings error:', error)
    return NextResponse.json({ error: 'Failed to update settings' }, { status: 500 })
  }
}
