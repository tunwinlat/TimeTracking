import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

const DEFAULT_SITE_TITLE = 'Professional Services Dashboard'

// Public endpoint to get app settings
export async function GET() {
  try {
    const setting = await prisma.appSetting.findUnique({
      where: { key: 'site_title' },
    })

    return NextResponse.json({
      siteTitle: setting?.value ?? DEFAULT_SITE_TITLE,
    })
  } catch (error) {
    console.error('Get settings error:', error)
    return NextResponse.json({ siteTitle: DEFAULT_SITE_TITLE })
  }
}
