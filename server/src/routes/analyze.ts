import { Router, Request, Response } from 'express'
import { updateEntryMetadata } from '../lib/notion.js'
import { extractMoodData } from '../lib/claude.js'
import type { Message } from '../types.js'

export const analyzeRouter = Router()

// POST /api/analyze
// Body: { entryContent: string, conversation: Message[], pageId: string, notionToken?: string }
// Returns: { moodScore, moodTags, themes, aiSummary }
analyzeRouter.post('/', async (req: Request, res: Response) => {
  const { entryContent, conversation, pageId, notionToken, markComplete } = req.body as {
    entryContent: string
    conversation: Message[]
    pageId: string
    notionToken?: string
    markComplete?: boolean
  }

  if (!entryContent || !pageId) {
    res.status(400).json({ error: 'entryContent and pageId are required' })
    return
  }

  try {
    // Extract structured mood data from the entry and conversation
    const result = await extractMoodData(entryContent, conversation ?? [])

    // Count words in the entry
    const wordCount = entryContent.trim().split(/\s+/).filter(Boolean).length

    // Write back to Notion — sessionComplete only when user explicitly ends the session
    await updateEntryMetadata(
      pageId,
      {
        moodScore: result.moodScore,
        moodTags: result.moodTags,
        themes: result.themes,
        aiSummary: result.aiSummary,
        wordCount,
        sessionComplete: markComplete === true,
      },
      notionToken
    )

    res.json(result)
  } catch (err) {
    console.error('Analyze error:', err)
    res.status(500).json({ error: String(err) })
  }
})
