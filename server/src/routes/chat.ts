import { Router, Request, Response } from 'express'
import { generateChatReply } from '../lib/claude.js'
import type { Message } from '../types.js'
import type { JournalEntry } from '../lib/notion.js'

export const chatRouter = Router()

// POST /api/chat
chatRouter.post('/', async (req: Request, res: Response) => {
  const { messages, entryContent, entryTitle, entryDate, journalHistory = [] } = req.body as {
    messages: Message[]
    entryContent?: string
    entryTitle?: string
    entryDate?: string
    journalHistory: JournalEntry[]
  }

  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    res.status(400).json({ error: 'messages array is required' })
    return
  }

  const currentEntry = entryContent?.trim()
    ? { content: entryContent, title: entryTitle ?? '', date: entryDate ?? '' }
    : undefined

  try {
    const { reply, followUpQuestion } = await generateChatReply(messages, journalHistory, currentEntry)
    res.json({ reply, followUpQuestion, pastEntries: [] })
  } catch (err) {
    console.error('Chat error:', err)
    res.status(500).json({ error: String(err) })
  }
})
