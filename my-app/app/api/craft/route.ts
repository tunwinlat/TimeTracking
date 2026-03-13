import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateSession } from '@/lib/auth'
import { craftConfigSchema } from '@/lib/validation'
import { encrypt, decrypt } from '@/lib/encryption'

// Get Craft config for the user
export async function GET(request: NextRequest) {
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

    const config = await prisma.craftConfig.findUnique({
      where: { userId: user.id },
    })

    // Don't return the API key for security
    return NextResponse.json({
      config: config
        ? {
            apiUrl: config.apiUrl,
            folderId: config.folderId,
            isActive: config.isActive,
            hasApiKey: !!config.apiKey,
          }
        : null,
    })
  } catch (error) {
    console.error('Get Craft config error:', error)
    return NextResponse.json(
      { error: 'Failed to get Craft config' },
      { status: 500 }
    )
  }
}

// Update Craft config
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
    const result = craftConfigSchema.safeParse(body)

    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid input' },
        { status: 400 }
      )
    }

    const { apiUrl, apiKey, folderId, isActive } = result.data

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const updateData: any = {
      apiUrl: apiUrl || null,
      folderId: folderId || null,
      isActive,
    }

    // Only update API key if provided (encrypt it)
    if (apiKey) {
      try {
        updateData.apiKey = encrypt(apiKey)
      } catch (encryptError) {
        console.error('Encryption error:', encryptError)
        return NextResponse.json(
          { error: 'Failed to secure API key' },
          { status: 500 }
        )
      }
    }

    const config = await prisma.craftConfig.upsert({
      where: { userId: user.id },
      update: updateData,
      create: {
        userId: user.id,
        apiUrl: apiUrl || null,
        apiKey: apiKey ? encrypt(apiKey) : null,
        folderId: folderId || null,
        isActive,
      },
    })

    // Don't return the API key
    return NextResponse.json({
      config: {
        apiUrl: config.apiUrl,
        folderId: config.folderId,
        isActive: config.isActive,
        hasApiKey: !!config.apiKey,
      },
    })
  } catch (error) {
    console.error('Update Craft config error:', error)
    return NextResponse.json(
      { error: 'Failed to update Craft config' },
      { status: 500 }
    )
  }
}
