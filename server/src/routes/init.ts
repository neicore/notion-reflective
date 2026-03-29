import { Router, Request, Response } from 'express'
import { fetchPage, queryMoodHistory, fetchJournalEntries, hydrateEntryContents } from '../lib/notion.js'
import { generateOpeningMessage } from '../lib/claude.js'
import type { MoodPoint } from '../types.js'

export const initRouter = Router()

// GET /api/init?pageUrl=&notionToken=&moodLogDbId=&journalDbId=
// Streams Server-Sent Events:
//   {type:'journal_count', total:N}
//   {type:'hydrating', index:i, total:M, title:'...'}
//   {type:'done', ...InitResponse}
//   {type:'error', message:'...'}
initRouter.get('/', async (req: Request, res: Response) => {
  const { pageUrl, notionToken, moodLogDbId, journalDbId, hydrate } = req.query as {
    pageUrl?: string
    notionToken?: string
    moodLogDbId?: string
    journalDbId?: string
    hydrate?: string
  }
  const shouldHydrate = hydrate !== 'false'

  // Set up SSE
  res.setHeader('Content-Type', 'text/event-stream')
  res.setHeader('Cache-Control', 'no-cache')
  res.setHeader('Connection', 'keep-alive')
  res.flushHeaders()

  function send(data: object) {
    res.write(`data: ${JSON.stringify(data)}\n\n`)
  }

  try {
    // Fetch journal history + mood history in parallel
    const [rawHistory, recentMoods] = await Promise.all([
      journalDbId ? fetchJournalEntries(journalDbId, 50, notionToken) : Promise.resolve([]),
      moodLogDbId ? queryMoodHistory(moodLogDbId, 14, notionToken) : Promise.resolve([] as MoodPoint[]),
    ])

    // Full hydration (db view): stream per-entry progress
    // Entry analysis: skip hydration, use stored aiSummary from metadata
    let journalHistory = rawHistory
    if (shouldHydrate) {
      send({ type: 'journal_count', total: rawHistory.length })
      journalHistory = await hydrateEntryContents(rawHistory, notionToken, 50, (index, total, entry) => {
        send({ type: 'hydrating', index, total, title: entry.title || entry.date || `Entry ${index}` })
      })
    }

    // Determine if we're looking at a specific entry page
    const isDatabaseView = pageUrl
      ? (() => { try { const u = new URL(pageUrl); return u.searchParams.has('v') && !u.searchParams.has('p') } catch { return false } })()
      : true

    let entryContent = ''
    let pageId = ''
    let entryTitle = ''
    let entryDate = ''

    if (pageUrl && !isDatabaseView) {
      const fetched = await fetchPage(pageUrl, notionToken)
      entryContent = fetched.content
      entryTitle = fetched.title
      entryDate = fetched.date
      pageId = extractPageId(pageUrl)
    }

    const currentEntry = entryContent.trim()
      ? { content: entryContent, title: entryTitle, date: entryDate }
      : undefined

    const openingMessage = await generateOpeningMessage(journalHistory, currentEntry)

    send({ type: 'done', entryContent, entryTitle, entryDate, recentMoods, journalHistory, pageId, openingMessage })
    res.end()
  } catch (err) {
    console.error('Init error:', err)
    send({ type: 'error', message: friendlyError(err) })
    res.end()
  }
})

function friendlyError(err: unknown): string {
  const e = err as Record<string, unknown>
  const msg = String(e?.message ?? err ?? '')
  const code = String(e?.code ?? '')

  // DNS / network failures
  if (code === 'EAI_AGAIN' || code === 'ENOTFOUND') {
    if (msg.includes('api.notion.com')) return 'Notion API is unreachable. Check your internet connection.'
    if (msg.includes('api.anthropic.com')) return 'Anthropic API is unreachable. Check your internet connection.'
    return 'Network error — check your internet connection.'
  }
  if (code === 'ECONNREFUSED' || code === 'ECONNRESET') {
    return 'Connection refused — a required service may be down.'
  }

  // Notion API errors (code + status)
  const status = e?.status as number | undefined
  const notionCode = String(e?.code ?? '')
  if (status === 401 || notionCode === 'unauthorized' || (status === 400 && msg.toLowerCase().includes('auth'))) {
    return 'Invalid Notion token. Check your integration secret in settings.'
  }
  if (notionCode === 'object_not_found') {
    return 'Could not access this Notion page. Make sure your integration has access to it.'
  }
  if (status === 404) return 'Notion resource not found. Make sure your integration has access.'
  if (status === 429) return 'Rate limited by Notion API. Try again in a moment.'
  if (status && status >= 500) return 'Notion API returned a server error. Try again later.'

  // Anthropic errors
  if (msg.includes('anthropic') || msg.includes('claude')) {
    return `Anthropic API error: ${msg.split('\n')[0]}`
  }

  // Fallback — just the first line, no stack trace
  return msg.split('\n')[0] || 'Unknown error'
}

function extractPageId(url: string): string {
  try {
    const p = new URL(url).searchParams.get('p')
    if (p) return p.replace(/-/g, '')
  } catch { /* ignore */ }
  const lastSegment = url.split('?')[0].split('/').pop() ?? ''
  const match = lastSegment.match(/([a-f0-9]{32})$/i)
  if (match) return match[1]
  return lastSegment
}
