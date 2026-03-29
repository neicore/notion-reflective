import { Router, Request, Response } from 'express'
import {
  createWorkspacePage,
  createJournalDatabase,
  createMoodLogDatabase,
  createSummariesDatabase,
  seedStarterEntry,
  setupDashboard,
} from '../lib/notion.js'

export const setupRouter = Router()

function extractPageId(urlOrId: string): string {
  const clean = urlOrId.trim()
  if (/^[a-f0-9]{32}$/i.test(clean)) return clean
  if (/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(clean)) {
    return clean.replace(/-/g, '')
  }
  try {
    const u = new URL(clean)
    const p = u.searchParams.get('p')
    if (p) return p.replace(/-/g, '')
    const lastSegment = u.pathname.split('/').pop() ?? ''
    const match = lastSegment.match(/([a-f0-9]{32})$/i)
    if (match) return match[1]
  } catch { /* not a URL */ }
  return clean.replace(/-/g, '')
}

// SSE status map keyed by a simple in-memory session token
const setupSessions = new Map<string, { completed: string[]; done: boolean; error?: string }>()

// POST /api/setup
// Body: { notionToken: string, parentPageId?: string }
// Returns: { journalDbId, moodLogDbId, summariesDbId, starterPageUrl, alreadySetUp }
setupRouter.post('/', async (req: Request, res: Response) => {
  const { notionToken, parentPageId: rawParentId } = req.body as {
    notionToken: string
    parentPageId: string
  }

  if (!notionToken) {
    res.status(400).json({ error: 'notionToken is required' })
    return
  }
  if (!rawParentId) {
    res.status(400).json({ error: 'parentPageId is required' })
    return
  }

  // Accept URL or bare ID
  const parentPageId = extractPageId(rawParentId)

  try {
    // Step 0: Create a "Reflective" page under the user's chosen parent page
    const workspacePageId = await createWorkspacePage(parentPageId, notionToken)

    // Step 1: Create Journal Entries database
    const journalDbId = await createJournalDatabase(workspacePageId, notionToken)

    // Step 2: Create Mood Log database
    const moodLogDbId = await createMoodLogDatabase(workspacePageId, journalDbId, notionToken)

    // Step 3: Create Weekly Summaries database
    const summariesDbId = await createSummariesDatabase(workspacePageId, notionToken)

    // Step 4: Seed a starter journal entry
    const starterPageUrl = await seedStarterEntry(journalDbId, notionToken)

    // Step 5: Build dashboard layout on the workspace page
    await setupDashboard(workspacePageId, journalDbId, moodLogDbId, summariesDbId, notionToken)

    res.json({
      journalDbId,
      moodLogDbId,
      summariesDbId,
      starterPageUrl,
      alreadySetUp: false,
    })
  } catch (err) {
    console.error('Setup error:', err)
    res.status(500).json({ error: String(err) })
  }
})

// GET /api/setup/status?sessionId=...
// SSE endpoint for progress updates (used by SetupScreen animated state)
setupRouter.get('/status', (req: Request, res: Response) => {
  const sessionId = req.query.sessionId as string | undefined

  res.setHeader('Content-Type', 'text/event-stream')
  res.setHeader('Cache-Control', 'no-cache')
  res.setHeader('Connection', 'keep-alive')

  if (!sessionId || !setupSessions.has(sessionId)) {
    res.write(`data: ${JSON.stringify({ error: 'Invalid session' })}\n\n`)
    res.end()
    return
  }

  const send = () => {
    const session = setupSessions.get(sessionId)
    if (!session) return
    res.write(`data: ${JSON.stringify(session)}\n\n`)
    if (session.done || session.error) {
      res.end()
      setupSessions.delete(sessionId)
    }
  }

  send()
  const interval = setInterval(send, 500)
  req.on('close', () => clearInterval(interval))
})
