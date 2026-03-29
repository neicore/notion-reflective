import { Router, Request, Response } from 'express'
import { fetchJournalEntries, createWeeklySummary } from '../lib/notion.js'
import { generateWeeklySummary } from '../lib/claude.js'
import { getDominantTags, averageMood } from '../lib/moodParser.js'
import type { MoodPoint } from '../types.js'

export const summaryRouter = Router()

// POST /api/summary
// Body: { weekStart: string, summariesDbId: string, journalDbId: string, notionToken?: string }
// Returns: { summaryPageUrl: string }
summaryRouter.post('/', async (req: Request, res: Response) => {
  const { weekStart, summariesDbId, journalDbId, notionToken } = req.body as {
    weekStart: string
    summariesDbId: string
    journalDbId: string
    notionToken?: string
  }

  if (!weekStart || !summariesDbId || !journalDbId) {
    res.status(400).json({ error: 'weekStart, summariesDbId, and journalDbId are required' })
    return
  }

  try {
    const start = new Date(weekStart)
    const end = new Date(start)
    end.setDate(end.getDate() + 6)

    const startStr = start.toISOString().split('T')[0]
    const endStr = end.toISOString().split('T')[0]
    const dateRange = `${formatDate(start)} – ${formatDate(end)}`
    const weekLabel = `Week of ${formatDate(start)}`

    // Fetch all journal entries and filter to the requested week by date property
    const allEntries = await fetchJournalEntries(journalDbId, 50, notionToken)
    const weekEntries = allEntries.filter(e => e.date >= startStr && e.date <= endStr)

    // Build mood points from actual entry metadata
    const moodPoints: MoodPoint[] = weekEntries
      .filter(e => e.moodScore > 0)
      .map(e => ({ date: e.date, score: e.moodScore, tags: e.moodTags, pageUrl: e.pageUrl }))

    const avg = averageMood(moodPoints)
    const topTags = getDominantTags(moodPoints)

    // Build a text context for Claude from real entry data
    const entriesText = weekEntries.length > 0
      ? weekEntries.map(e => {
          const meta = [e.date, e.moodScore ? `Mood ${e.moodScore}/10` : '', e.moodTags.join(', ')].filter(Boolean).join(' | ')
          const body = e.aiSummary || e.content?.slice(0, 400) || ''
          return `[${meta}]\n${body}`
        }).join('\n\n')
      : '(no entries this week)'

    const fullSummary = await generateWeeklySummary(entriesText, avg, topTags)

    const summaryPageUrl = await createWeeklySummary(
      {
        weekLabel,
        dateRange,
        averageMood: avg,
        entryCount: weekEntries.length,
        fullSummary,
        summariesDbId,
      },
      notionToken
    )

    res.json({ summaryPageUrl, weekLabel, dateRange })
  } catch (err) {
    console.error('Summary error:', err)
    res.status(500).json({ error: String(err) })
  }
})

function formatDate(d: Date): string {
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
}
