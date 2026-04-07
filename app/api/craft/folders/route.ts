import { NextRequest, NextResponse } from 'next/server'
import { validateSession } from '@/lib/auth'
import { getCraftFolders } from '@/lib/craft'
import { isExternalUrl } from '@/lib/validation'
import { z } from 'zod'

const foldersSchema = z.object({
  apiUrl: z.string().url().refine(isExternalUrl, 'Invalid URL: must be an external URL'),
  apiKey: z.string().min(1),
})

export async function POST(request: NextRequest) {
  try {
    const token = request.cookies.get('session-token')?.value
    if (!token) {
      return NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401 }
      )
    }

    const user = await validateSession(token)
    if (!user) {
      return NextResponse.json(
        { error: 'Invalid session' },
        { status: 401 }
      )
    }

    const body = await request.json()
    const result = foldersSchema.safeParse(body)

    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid input', details: result.error.flatten() },
        { status: 400 }
      )
    }

    const { apiUrl, apiKey } = result.data

    const foldersResult = await getCraftFolders(apiUrl, apiKey)

    return NextResponse.json(foldersResult)
  } catch (error) {
    console.error('Get Craft folders error:', error)
    return NextResponse.json(
      { error: 'Failed to get folders' },
      { status: 500 }
    )
  }
}
