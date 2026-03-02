import { Task } from '@prisma/client'

interface CraftSyncResult {
  success: boolean
  docId?: string
  docUrl?: string
  folderId?: string
  error?: string
}

// Delete a folder in Craft
export async function deleteCraftFolder(
  apiUrl: string,
  apiKey: string,
  folderId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const response = await craftApiRequest(apiUrl, apiKey, '/folders', {
      method: 'DELETE',
      body: JSON.stringify({ folderIds: [folderId] }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      return {
        success: false,
        error: `HTTP ${response.status}: ${errorText}`,
      }
    }

    return { success: true }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to delete folder',
    }
  }
}

// Delete a document in Craft
export async function deleteCraftDocument(
  apiUrl: string,
  apiKey: string,
  documentId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const response = await craftApiRequest(apiUrl, apiKey, '/documents', {
      method: 'DELETE',
      body: JSON.stringify({ documentIds: [documentId] }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      return {
        success: false,
        error: `HTTP ${response.status}: ${errorText}`,
      }
    }

    return { success: true }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to delete document',
    }
  }
}

interface CraftFolder {
  id: string
  name: string
  documentCount: number
  folders: CraftFolder[]
}

interface CraftDocument {
  id: string
  title: string
  clickableLink?: string
}

// Format duration in seconds to human readable string
function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const secs = seconds % 60

  const parts: string[] = []
  if (hours > 0) parts.push(`${hours}h`)
  if (minutes > 0) parts.push(`${minutes}m`)
  if (secs > 0 || parts.length === 0) parts.push(`${secs}s`)

  return parts.join(' ')
}

// Format date for display
function formatDate(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(date)
}

// Format time for display
function formatTime(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

// Format date to ISO format for folder name (YYYY-MM-DD)
function formatDateISO(date: Date): string {
  return date.toISOString().split('T')[0]
}

// Make authenticated request to Craft API with timeout
async function craftApiRequest(
  apiUrl: string,
  apiKey: string,
  endpoint: string,
  options: RequestInit = {},
  timeoutMs: number = 10000
): Promise<Response> {
  const url = `${apiUrl}${endpoint}`
  
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)
  
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    })
    clearTimeout(timeoutId)
    return response
  } catch (error) {
    clearTimeout(timeoutId)
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('Request timeout - Craft API took too long to respond')
    }
    throw error
  }
}

// Get folders from Craft
export async function getCraftFolders(
  apiUrl: string,
  apiKey: string
): Promise<{ success: boolean; folders?: CraftFolder[]; error?: string }> {
  try {
    const response = await craftApiRequest(apiUrl, apiKey, '/folders')

    if (!response.ok) {
      const errorText = await response.text()
      return {
        success: false,
        error: `HTTP ${response.status}: ${errorText}`,
      }
    }

    const data = await response.json()
    
    // Filter out built-in locations and flatten folder structure
    const builtInIds = ['unsorted', 'trash', 'templates', 'daily_notes']
    const allFolders: CraftFolder[] = []
    
    function collectFolders(folders: CraftFolder[]) {
      for (const folder of folders) {
        if (!builtInIds.includes(folder.id)) {
          allFolders.push(folder)
        }
        if (folder.folders && folder.folders.length > 0) {
          collectFolders(folder.folders)
        }
      }
    }
    
    collectFolders(data.items || [])
    
    return { success: true, folders: allFolders }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch folders',
    }
  }
}

// Create a folder in Craft
async function createCraftFolder(
  apiUrl: string,
  apiKey: string,
  name: string,
  parentFolderId?: string
): Promise<{ success: boolean; folder?: { id: string; name: string }; error?: string }> {
  try {
    const body: any = {
      folders: [{ name }],
    }

    if (parentFolderId) {
      body.folders[0].parentFolderId = parentFolderId
    }

    const response = await craftApiRequest(apiUrl, apiKey, '/folders', {
      method: 'POST',
      body: JSON.stringify(body),
    })

    if (!response.ok) {
      const errorText = await response.text()
      return {
        success: false,
        error: `HTTP ${response.status}: ${errorText}`,
      }
    }

    const data = await response.json()
    return { success: true, folder: data.items[0] }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to create folder',
    }
  }
}

// Find or create date folder
async function findOrCreateDateFolder(
  apiUrl: string,
  apiKey: string,
  parentFolderId: string,
  date: Date
): Promise<{ success: boolean; folderId?: string; error?: string }> {
  try {
    const dateFolderName = formatDateISO(date)
    
    // List documents in parent folder to check if date folder exists
    const response = await craftApiRequest(apiUrl, apiKey, `/folders`)
    
    if (!response.ok) {
      return {
        success: false,
        error: `Failed to list folders: HTTP ${response.status}`,
      }
    }

    const data = await response.json()
    
    // Find the parent folder and check for date subfolder
    function findDateFolder(folders: CraftFolder[]): string | null {
      for (const folder of folders) {
        if (folder.id === parentFolderId) {
          // Check subfolders
          for (const subFolder of folder.folders || []) {
            if (subFolder.name === dateFolderName) {
              return subFolder.id
            }
          }
          return null
        }
        if (folder.folders?.length) {
          const found = findDateFolder(folder.folders)
          if (found) return found
        }
      }
      return null
    }

    const existingFolderId = findDateFolder(data.items || [])
    
    if (existingFolderId) {
      return { success: true, folderId: existingFolderId }
    }

    // Create date folder
    const createResult = await createCraftFolder(apiUrl, apiKey, dateFolderName, parentFolderId)
    
    if (!createResult.success) {
      return { success: false, error: createResult.error }
    }

    return { success: true, folderId: createResult.folder?.id }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to find or create date folder',
    }
  }
}

// Create a document in Craft
async function createCraftDocument(
  apiUrl: string,
  apiKey: string,
  title: string,
  folderId: string
): Promise<{ success: boolean; document?: CraftDocument; error?: string }> {
  try {
    const body = {
      documents: [{ title }],
      destination: { folderId },
    }

    const response = await craftApiRequest(apiUrl, apiKey, '/documents', {
      method: 'POST',
      body: JSON.stringify(body),
    })

    if (!response.ok) {
      const errorText = await response.text()
      return {
        success: false,
        error: `HTTP ${response.status}: ${errorText}`,
      }
    }

    const data = await response.json()
    return { success: true, document: data.items[0] }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to create document',
    }
  }
}

// Get document content
export async function getDocumentContent(
  apiUrl: string,
  apiKey: string,
  documentId: string
): Promise<{ success: boolean; content?: string; error?: string }> {
  try {
    const response = await craftApiRequest(apiUrl, apiKey, `/blocks?id=${documentId}`)

    if (!response.ok) {
      return {
        success: false,
        error: `HTTP ${response.status}: ${await response.text()}`,
      }
    }

    const data = await response.json()
    
    // Extract markdown content from blocks
    let content = ''
    function extractMarkdown(block: any) {
      if (block.markdown) {
        content += block.markdown + '\n\n'
      }
      if (block.content?.length) {
        block.content.forEach(extractMarkdown)
      }
    }
    
    extractMarkdown(data)
    
    return { success: true, content }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to get document content',
    }
  }
}

// Insert or update blocks in a document
async function insertOrUpdateBlocks(
  apiUrl: string,
  apiKey: string,
  documentId: string,
  markdown: string,
  existingBlocks?: string[]
): Promise<{ success: boolean; error?: string }> {
  try {
    // If we have existing blocks, delete them first (we'll replace with updated content)
    if (existingBlocks && existingBlocks.length > 0) {
      await craftApiRequest(apiUrl, apiKey, '/blocks', {
        method: 'DELETE',
        body: JSON.stringify({ blockIds: existingBlocks }),
      })
    }

    const response = await craftApiRequest(apiUrl, apiKey, '/blocks', {
      method: 'POST',
      body: JSON.stringify({
        markdown,
        position: {
          position: 'end',
          pageId: documentId,
        },
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      return {
        success: false,
        error: `HTTP ${response.status}: ${errorText}`,
      }
    }

    return { success: true }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to insert blocks',
    }
  }
}

// Search for document by title in a folder
async function findDocumentByTitle(
  apiUrl: string,
  apiKey: string,
  folderId: string,
  title: string
): Promise<{ success: boolean; document?: CraftDocument; error?: string }> {
  try {
    const response = await craftApiRequest(
      apiUrl,
      apiKey,
      `/documents?folderId=${folderId}`
    )

    if (!response.ok) {
      return {
        success: false,
        error: `HTTP ${response.status}: ${await response.text()}`,
      }
    }

    const data = await response.json()
    const document = data.items?.find((doc: CraftDocument) => doc.title === title)

    return { success: true, document }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to find document',
    }
  }
}

// Test Craft connection
export async function testCraftConnection(
  apiUrl: string,
  apiKey: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const response = await craftApiRequest(apiUrl, apiKey, '/connection', {}, 5000)

    if (!response.ok) {
      return {
        success: false,
        error: `HTTP ${response.status}: ${await response.text()}`,
      }
    }

    return { success: true }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Connection failed',
    }
  }
}

// Sync single task to Craft
export async function syncTaskToCraft(
  apiUrl: string,
  apiKey: string,
  parentFolderId: string,
  task: Task,
  existingDocId?: string,
  existingContent?: string
): Promise<CraftSyncResult> {
  try {
    // Find or create date folder
    const dateFolderResult = await findOrCreateDateFolder(
      apiUrl,
      apiKey,
      parentFolderId,
      task.endedAt || task.startedAt
    )

    if (!dateFolderResult.success || !dateFolderResult.folderId) {
      return {
        success: false,
        error: dateFolderResult.error || 'Failed to create date folder',
      }
    }

    const dateFolderId = dateFolderResult.folderId

    // Find existing document or create new one
    let document: CraftDocument | undefined
    let isNewDocument = false

    if (existingDocId) {
      // Use existing document
      document = { id: existingDocId, title: task.title }
    } else {
      // Search for existing document with same title
      const findResult = await findDocumentByTitle(apiUrl, apiKey, dateFolderId, task.title)
      
      if (findResult.success && findResult.document) {
        document = findResult.document
      } else {
        // Create new document
        const createResult = await createCraftDocument(apiUrl, apiKey, task.title, dateFolderId)
        
        if (!createResult.success || !createResult.document) {
          return {
            success: false,
            error: createResult.error || 'Failed to create document',
          }
        }
        
        document = createResult.document
        isNewDocument = true
      }
    }

    // Build content
    const endTime = task.endedAt ? formatTime(task.endedAt) : formatTime(new Date())
    const duration = formatDuration(task.totalDuration)

    let content = `# ${task.title}\n\n`
    content += `**Date:** ${formatDate(task.startedAt)}\n`
    content += `**Started:** ${formatTime(task.startedAt)}\n`
    content += `**Ended:** ${endTime}\n`
    content += `**Duration:** ${duration}\n\n`

    if (task.notes) {
      content += `**Notes:**\n${task.notes}\n\n`
    }

    // If updating existing document, append new session info
    if (!isNewDocument && existingContent) {
      content = existingContent + '\n---\n\n' + content
    }

    // Insert content
    const insertResult = await insertOrUpdateBlocks(
      apiUrl,
      apiKey,
      document.id,
      content
    )

    if (!insertResult.success) {
      return {
        success: false,
        error: insertResult.error,
      }
    }

    return {
      success: true,
      docId: document.id,
      docUrl: document.clickableLink || `${apiUrl}/documents/${document.id}`,
      folderId: dateFolderId,
    }
  } catch (error) {
    console.error('Craft sync error:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}
