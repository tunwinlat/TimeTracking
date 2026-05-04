import { Task, Risk } from '@prisma/client'
import { decrypt } from './encryption'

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

// Cache for date formatters to prevent excessive Intl.DateTimeFormat instantiations
const dateFormatters = new Map<string, Intl.DateTimeFormat>()
function getDateFormatter(timeZone?: string) {
  const key = timeZone || 'default'
  let formatter = dateFormatters.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone: timeZone || undefined,
    })
    dateFormatters.set(key, formatter)
  }
  return formatter
}

// Format date for display with timezone
function formatDate(date: Date, timeZone?: string): string {
  return getDateFormatter(timeZone).format(date)
}

// Cache for time formatters
const timeFormatters = new Map<string, Intl.DateTimeFormat>()
function getTimeFormatter(timeZone?: string) {
  const key = timeZone || 'default'
  let formatter = timeFormatters.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: timeZone || undefined,
    })
    timeFormatters.set(key, formatter)
  }
  return formatter
}

// Format time for display with timezone
function formatTime(date: Date, timeZone?: string): string {
  return getTimeFormatter(timeZone).format(date)
}

// Format timezone offset for display (e.g., "PST (UTC-8)")
function formatTimezoneInfo(timeZone?: string): string {
  if (!timeZone) return ''
  try {
    const now = new Date()
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'short',
    })
    const parts = formatter.formatToParts(now)
    const timeZoneName = parts.find(p => p.type === 'timeZoneName')?.value || ''
    
    // Get offset
    const utcDate = new Date(now.toLocaleString('en-US', { timeZone: 'UTC' }))
    const tzDate = new Date(now.toLocaleString('en-US', { timeZone }))
    const offsetHours = (tzDate.getTime() - utcDate.getTime()) / (1000 * 60 * 60)
    const offsetSign = offsetHours >= 0 ? '+' : ''
    const offsetStr = offsetHours === 0 ? 'UTC' : `UTC${offsetSign}${offsetHours}`
    
    return `${timeZoneName} (${offsetStr})`
  } catch {
    return timeZone
  }
}

// Cache for ISO formatters
const isoFormatters = new Map<string, Intl.DateTimeFormat>()
function getIsoFormatter(timeZone: string) {
  let formatter = isoFormatters.get(timeZone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-CA', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      timeZone,
    })
    isoFormatters.set(timeZone, formatter)
  }
  return formatter
}

// Format date to ISO format for folder name (YYYY-MM-DD) in local timezone
function formatDateISO(date: Date, timeZone?: string): string {
  // Use local date if timezone provided, otherwise use UTC
  if (timeZone) {
    // en-CA locale natively outputs YYYY-MM-DD, avoiding slow formatToParts()
    return getIsoFormatter(timeZone).format(date)
  }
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

// Cache for date folders to prevent duplicates during concurrent syncs
const dateFolderCache = new Map<string, Promise<string | null>>()

// Find or create date folder with deduplication
async function findOrCreateDateFolder(
  apiUrl: string,
  apiKey: string,
  parentFolderId: string,
  date: Date,
  timeZone?: string
): Promise<{ success: boolean; folderId?: string; error?: string }> {
  const dateFolderName = formatDateISO(date, timeZone)
  const cacheKey = `${apiUrl}:${parentFolderId}:${dateFolderName}`
  
  try {
    // Use caching to prevent duplicate folder creation during concurrent requests
    if (!dateFolderCache.has(cacheKey)) {
      dateFolderCache.set(cacheKey, findOrCreateDateFolderInternal(apiUrl, apiKey, parentFolderId, dateFolderName))
    }
    
    const folderId = await dateFolderCache.get(cacheKey)!
    
    // Clean up cache after a delay
    setTimeout(() => dateFolderCache.delete(cacheKey), 5000)
    
    if (folderId) {
      return { success: true, folderId }
    } else {
      return { success: false, error: 'Failed to create date folder' }
    }
  } catch (error) {
    dateFolderCache.delete(cacheKey)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to find or create date folder',
    }
  }
}

// Internal function to find or create date folder
async function findOrCreateDateFolderInternal(
  apiUrl: string,
  apiKey: string,
  parentFolderId: string,
  dateFolderName: string
): Promise<string | null> {
  // List all folders to check if date folder exists
  const response = await craftApiRequest(apiUrl, apiKey, `/folders`)
  
  if (!response.ok) {
    throw new Error(`Failed to list folders: HTTP ${response.status}`)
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
    return existingFolderId
  }

  // Create date folder
  const createResult = await createCraftFolder(apiUrl, apiKey, dateFolderName, parentFolderId)
  
  if (!createResult.success) {
    throw new Error(createResult.error || 'Failed to create folder')
  }

  return createResult.folder?.id || null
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

// Get document content and block IDs
export async function getDocumentContent(
  apiUrl: string,
  apiKey: string,
  documentId: string
): Promise<{ success: boolean; content?: string; blockIds?: string[]; error?: string }> {
  try {
    const response = await craftApiRequest(apiUrl, apiKey, `/blocks?id=${documentId}`)

    if (!response.ok) {
      return {
        success: false,
        error: `HTTP ${response.status}: ${await response.text()}`,
      }
    }

    const data = await response.json()
    
    // Extract markdown content and block IDs from blocks
    let content = ''
    const blockIds: string[] = []
    
    // The Craft API returns blocks in data.content array
    function extractMarkdown(block: any) {
      if (block.id && block.type !== 'document') {
        blockIds.push(block.id)
      }
      if (block.markdown) {
        content += block.markdown + '\n\n'
      }
      // Handle nested content (sub-blocks)
      if (block.content?.length) {
        block.content.forEach(extractMarkdown)
      }
      // Handle blocks array at root level
      if (block.blocks?.length) {
        block.blocks.forEach(extractMarkdown)
      }
    }
    
    // Process the root data and any blocks array
    extractMarkdown(data)
    if (data.blocks?.length) {
      data.blocks.forEach(extractMarkdown)
    }
    if (data.content?.length) {
      data.content.forEach(extractMarkdown)
    }
    
    return { success: true, content, blockIds }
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
  existingContent?: string,
  timeZone?: string,
  updateMode: boolean = false,
  existingBlockIds?: string[],
  project?: { id: string; name: string } | null
): Promise<CraftSyncResult> {
  try {
    // Find or create date folder
    const dateFolderResult = await findOrCreateDateFolder(
      apiUrl,
      apiKey,
      parentFolderId,
      task.endedAt || task.startedAt,
      timeZone
    )

    if (!dateFolderResult.success || !dateFolderResult.folderId) {
      return {
        success: false,
        error: dateFolderResult.error || 'Failed to create date folder',
      }
    }

    const dateFolderId = dateFolderResult.folderId

    // If task belongs to a project, find or create a project subfolder under the date folder
    let effectiveFolderId = dateFolderId
    if (project) {
      const projectFolderResult = await findOrCreateProjectFolder(
        apiUrl,
        apiKey,
        dateFolderId,
        project.name
      )
      if (!projectFolderResult.success || !projectFolderResult.folderId) {
        return {
          success: false,
          error: projectFolderResult.error || 'Failed to create project folder',
        }
      }
      effectiveFolderId = projectFolderResult.folderId
    }

    // Build content with timezone info
    const endTime = task.endedAt ? formatTime(task.endedAt, timeZone) : formatTime(new Date(), timeZone)
    const duration = formatDuration(task.totalDuration)
    const tzInfo = formatTimezoneInfo(timeZone)

    let content = `# ${task.title}\n\n`
    content += `**Date:** ${formatDate(task.startedAt, timeZone)}\n`
    content += `**Started:** ${formatTime(task.startedAt, timeZone)}\n`
    content += `**Ended:** ${endTime}\n`
    content += `**Duration:** ${duration}\n`
    if (tzInfo) {
      content += `**Timezone:** ${tzInfo}\n`
    }
    content += `\n`

    if (task.notes) {
      content += `**Notes:**\n${task.notes}\n\n`
    }

    // In update mode: delete the existing document and create a new one
    // This ensures clean replacement without duplicates
    if (updateMode && existingDocId) {
      try {
        await deleteCraftDocument(apiUrl, apiKey, existingDocId)
      } catch (error) {
        console.warn('Failed to delete existing document:', error)
        // Continue to create new document anyway
      }
    }

    // Find existing document or create new one
    let document: CraftDocument | undefined
    let isNewDocument = false

    if (!updateMode && existingDocId) {
      // Use existing document (normal mode - not updating)
      document = { id: existingDocId, title: task.title }
    } else {
      // Search for existing document with same title in the effective folder
      const findResult = await findDocumentByTitle(apiUrl, apiKey, effectiveFolderId, task.title)
      
      if (findResult.success && findResult.document) {
        document = findResult.document
      } else {
        // Create new document in the effective folder
        const createResult = await createCraftDocument(apiUrl, apiKey, task.title, effectiveFolderId)
        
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

    // In normal mode (not update), append to existing content for multi-session tasks
    if (!isNewDocument && existingContent && !updateMode) {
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
      folderId: effectiveFolderId,
    }
  } catch (error) {
    console.error('Craft sync error:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

// Cache for project folders to prevent duplicates
const projectFolderCache = new Map<string, Promise<string | null>>()

// Find or create a project folder under a date folder
async function findOrCreateProjectFolder(
  apiUrl: string,
  apiKey: string,
  dateFolderId: string,
  projectName: string
): Promise<{ success: boolean; folderId?: string; error?: string }> {
  const cacheKey = `${apiUrl}:${dateFolderId}:project:${projectName}`

  try {
    if (!projectFolderCache.has(cacheKey)) {
      projectFolderCache.set(
        cacheKey,
        findOrCreateProjectFolderInternal(apiUrl, apiKey, dateFolderId, projectName)
      )
    }

    const folderId = await projectFolderCache.get(cacheKey)!
    setTimeout(() => projectFolderCache.delete(cacheKey), 5000)

    if (folderId) {
      return { success: true, folderId }
    } else {
      return { success: false, error: 'Failed to create project folder' }
    }
  } catch (error) {
    projectFolderCache.delete(cacheKey)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to find or create project folder',
    }
  }
}

async function findOrCreateProjectFolderInternal(
  apiUrl: string,
  apiKey: string,
  dateFolderId: string,
  projectName: string
): Promise<string | null> {
  // List folders to find the date folder's subfolders
  const response = await craftApiRequest(apiUrl, apiKey, `/folders`)
  if (!response.ok) {
    throw new Error(`Failed to list folders: HTTP ${response.status}`)
  }
  const data = await response.json()

  function findProjectFolder(folders: CraftFolder[]): string | null {
    for (const folder of folders) {
      if (folder.id === dateFolderId) {
        for (const sub of folder.folders || []) {
          if (sub.name === projectName) return sub.id
        }
        return null
      }
      if (folder.folders?.length) {
        const found = findProjectFolder(folder.folders)
        if (found) return found
      }
    }
    return null
  }

  const existingId = findProjectFolder(data.items || [])
  if (existingId) return existingId

  const createResult = await createCraftFolder(apiUrl, apiKey, projectName, dateFolderId)
  if (!createResult.success) {
    throw new Error(createResult.error || 'Failed to create project folder')
  }
  return createResult.folder?.id || null
}

// Sync all risks for a project to Craft
export async function syncRisksToCraft(
  apiUrl: string,
  apiKey: string,
  parentFolderId: string,
  projectName: string,
  risks: Risk[],
  timeZone?: string
): Promise<CraftSyncResult> {
  try {
    // 1. Find or create date folder (current date)
    const now = new Date()
    const dateFolderResult = await findOrCreateDateFolder(
      apiUrl,
      apiKey,
      parentFolderId,
      now,
      timeZone
    )

    if (!dateFolderResult.success || !dateFolderResult.folderId) {
      return {
        success: false,
        error: dateFolderResult.error || 'Failed to create date folder',
      }
    }

    // 2. Find or create project folder
    const projectFolderResult = await findOrCreateProjectFolder(
      apiUrl,
      apiKey,
      dateFolderResult.folderId,
      projectName
    )

    if (!projectFolderResult.success || !projectFolderResult.folderId) {
      return {
        success: false,
        error: projectFolderResult.error || 'Failed to create project folder',
      }
    }

    const folderId = projectFolderResult.folderId
    const docTitle = `Risk Management: ${projectName}`

    // 3. Build the Risk Matrix Visualization (Markdown Table)
    const getEmoji = (l: number, i: number) => {
      const score = l * i
      if (score >= 16) return '🔴'
      if (score >= 10) return '🟠'
      if (score >= 5) return '🟡'
      return '🟢'
    }

    let content = `# Risk Management Report: ${projectName}\n\n`
    content += `**Generated:** ${formatDate(now, timeZone)} ${formatTime(now, timeZone)}\n\n`
    
    content += `## 5x5 Risk Heatmap\n\n`
    content += `| Likelihood | Impact 1 | Impact 2 | Impact 3 | Impact 4 | Impact 5 |\n`
    content += `| :--- | :---: | :---: | :---: | :---: | :---: |\n`
    
    for (let l = 5; l >= 1; l--) {
      let row = `| **Level ${l}** | `
      for (let i = 1; i <= 5; i++) {
        const cellRisks = risks.filter(r => r.likelihood === l && r.impact === i)
        const emoji = getEmoji(l, i)
        const count = cellRisks.length > 0 ? ` **(${cellRisks.length})**` : ''
        row += `${emoji}${count} | `
      }
      content += row + '\n'
    }
    content += '\n'

    // 4. Build the Risk Mitigation Register
    content += `## Risk Mitigation Register\n\n`
    content += `| Risk Title | Level | Status | Mitigation Plan |\n`
    content += `| :--- | :---: | :---: | :--- |\n`
    
    // Sort risks by score descending
    const sortedRisks = [...risks].sort((a, b) => (b.likelihood * b.impact) - (a.likelihood * a.impact))
    
    for (const risk of sortedRisks) {
      const score = risk.likelihood * risk.impact
      let levelText = 'Low'
      if (score >= 16) levelText = 'CRITICAL'
      else if (score >= 10) levelText = 'HIGH'
      else if (score >= 5) levelText = 'MEDIUM'
      
      const statusText = risk.status.charAt(0).toUpperCase() + risk.status.slice(1)
      const mitigation = risk.mitigationPlan || '_No plan documented_'
      
      content += `| ${risk.title} | **${levelText}** | ${statusText} | ${mitigation} |\n`
    }
    content += '\n'

    // 5. Sync to Craft Document
    // Look for existing document
    const findResult = await findDocumentByTitle(apiUrl, apiKey, folderId, docTitle)
    let documentId: string

    if (findResult.success && findResult.document) {
      documentId = findResult.document.id
      // Clear and update
      const contentRes = await getDocumentContent(apiUrl, apiKey, documentId)
      await insertOrUpdateBlocks(apiUrl, apiKey, documentId, content, contentRes.blockIds)
    } else {
      const createRes = await createCraftDocument(apiUrl, apiKey, docTitle, folderId)
      if (!createRes.success || !createRes.document) throw new Error(createRes.error || 'Failed to create document')
      documentId = createRes.document.id
      await insertOrUpdateBlocks(apiUrl, apiKey, documentId, content)
    }

    return {
      success: true,
      docId: documentId,
      docUrl: `${apiUrl}/documents/${documentId}`,
      folderId,
    }
  } catch (error) {
    console.error('Risk sync error:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

