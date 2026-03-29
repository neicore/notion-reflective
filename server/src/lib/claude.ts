import Anthropic from '@anthropic-ai/sdk'
import type { Message, AnalyzeResult } from '../types.js'
import type { JournalEntry } from './notion.js'

const client = new Anthropic()

function formatEntry(e: JournalEntry): string {
  const header: string[] = [`[${e.date || e.title}]`]
  if (e.moodScore) header.push(`Mood ${e.moodScore}/10`)
  if (e.moodTags.length) header.push(e.moodTags.join(', '))
  if (e.themes.length) header.push(`themes: ${e.themes.join(', ')}`)

  const body = e.aiSummary
    ? e.aiSummary
    : e.content
    ? e.content.slice(0, 600) + (e.content.length > 600 ? '…' : '')
    : null

  return body ? `${header.join(' | ')}\n${body}` : header.join(' | ')
}

function buildSystemPrompt(
  journalHistory: JournalEntry[],
  currentEntry?: { content: string; title: string; date: string }
): string {
  // Exclude the current entry from history (it has its own section) and undated entries
  const history = journalHistory.filter(e =>
    e.date && (!currentEntry?.date || e.date !== currentEntry.date)
  )
  const sorted = [...history].sort((a, b) => a.date.localeCompare(b.date))

  let historySection: string

  if (currentEntry?.date) {
    const before = sorted.filter(e => e.date < currentEntry.date)
    const after = sorted.filter(e => e.date > currentEntry.date)

    const beforeText = before.length
      ? before.map(formatEntry).join('\n\n')
      : '(no earlier entries)'
    const afterText = after.length
      ? after.map(formatEntry).join('\n\n')
      : '(no later entries yet)'

    historySection = `--- ENTRIES BEFORE ${currentEntry.date} ---\n${beforeText}\n\n--- ENTRIES AFTER ${currentEntry.date} (written later, the user's future) ---\n${afterText}`
  } else {
    historySection = sorted.length
      ? `--- FULL JOURNAL (oldest to newest) ---\n${sorted.map(formatEntry).join('\n\n')}`
      : '(no entries yet)'
  }

  const currentSection = currentEntry?.content?.trim()
    ? `--- ENTRY CURRENTLY OPEN: ${currentEntry.title || currentEntry.date} ---\n${currentEntry.content}`
    : `--- NO SPECIFIC ENTRY OPEN ---`

  return `You are Reflective, a compassionate AI journaling companion with access to the user's journal.

Rules:
- Only reference things that are actually in the entries below. Never invent details, events, or emotions not present in the text.
- When the user is viewing a specific past entry, treat "before" and "after" relative to THAT entry's date, not today's date. Entries in the "AFTER" section were written later and should be referenced as such ("you later wrote..."), not as past context.
- Ask one thoughtful follow-up question when genuinely useful. Never more than one.
- Be warm and specific. If you can't find something real to say, say so honestly rather than making something up.

${historySection}

${currentSection}`
}

export async function generateOpeningMessage(
  journalHistory: JournalEntry[],
  currentEntry?: { content: string; title: string; date: string }
): Promise<string> {
  const trimmed = currentEntry?.content?.trim() ?? ''
  const wordCount = trimmed.split(/\s+/).filter(Boolean).length
  const hasEntry = wordCount >= 20

  if (!hasEntry && journalHistory.length === 0) {
    return "Your journal is empty. Write something and come back to reflect."
  }

  if (trimmed && !hasEntry && journalHistory.length === 0) {
    return "This entry is just getting started. Write a bit more, then come back to reflect."
  }

  // Exclude the current entry from history and entries with no date
  const history = journalHistory.filter(e =>
    e.date && (!currentEntry?.date || e.date !== currentEntry.date)
  )
  const sorted = [...history].sort((a, b) => a.date.localeCompare(b.date))
  const historyContext = sorted
    .map(e => {
      const body = e.aiSummary || e.content?.slice(0, 200)
      return body ? `[${e.date}]: ${body}` : `[${e.date}]`
    })
    .join('\n')

  // Detect if user is looking back at a past entry (newer entries exist after it)
  const entriesAfter = currentEntry?.date
    ? sorted.filter(e => e.date > currentEntry.date)
    : []
  const isPastEntry = entriesAfter.length > 0
  const pastEntryNote = isPastEntry
    ? `\n\nContext: this entry was written on ${currentEntry!.date}. The user has written ${entriesAfter.length} more entr${entriesAfter.length === 1 ? 'y' : 'ies'} since then (latest: ${entriesAfter[entriesAfter.length - 1].date}). They are looking back at this past entry — frame your response accordingly (e.g. "you wrote at the time...", "looking back at this...").`
    : ''

  let prompt: string
  if (hasEntry) {
    prompt = `Read this journal entry and write a warm, specific opening message (2–3 sentences) that shows you've genuinely read it. Reference something concrete from the text. End with one open question only if it feels natural.${pastEntryNote}

Entry (${currentEntry!.title || currentEntry!.date}):
${currentEntry!.content}

Only reference things in this entry. Do not invent details.`
  } else if (trimmed) {
    // Short entry but history exists — acknowledge the entry and connect to history
    prompt = `The user is viewing a brief entry${currentEntry?.date ? ` from ${currentEntry.date}` : ''}: "${trimmed}"${isPastEntry ? ` (they've written ${entriesAfter.length} more entries since)` : ''}.

Their journal history:
${historyContext}

Write 1–2 warm sentences that acknowledge this brief entry and connect it to something real in their history. Be specific. Do not invent details.`
  } else {
    prompt = `The user has their journal open (${journalHistory.length} entries). Here is what they've actually written:

${historyContext}

Write one warm sentence that references something specific and real from their entries. Then one question. Do not invent anything not in the entries above.`
  }

  const response = await client.messages.create({
    model: 'claude-sonnet-4-5',
    max_tokens: 300,
    messages: [{ role: 'user', content: prompt }],
  })

  const block = response.content[0]
  return block.type === 'text' ? block.text : ''
}

export async function generateChatReply(
  messages: Message[],
  journalHistory: JournalEntry[],
  currentEntry?: { content: string; title: string; date: string }
): Promise<{ reply: string; followUpQuestion: string | null }> {
  const systemPrompt = buildSystemPrompt(journalHistory, currentEntry)

  const response = await client.messages.create({
    model: 'claude-sonnet-4-5',
    max_tokens: 1024,
    system: systemPrompt,
    messages: messages.map(m => ({ role: m.role, content: m.content })),
  })

  const block = response.content[0]
  const text = block.type === 'text' ? block.text : ''

  const lines = text.split('\n')
  const questionLine = lines.find(l => l.trim().startsWith('→'))
  const followUpQuestion = questionLine ? questionLine.replace(/^→\s*/, '').trim() : null
  const reply = lines.filter(l => !l.trim().startsWith('→')).join('\n').trim()

  return { reply, followUpQuestion }
}

export async function extractMoodData(
  entryContent: string,
  conversation: Message[]
): Promise<AnalyzeResult> {
  const conversationText = conversation
    .map(m => `${m.role === 'user' ? 'User' : 'Reflective'}: ${m.content}`)
    .join('\n\n')

  const response = await client.messages.create({
    model: 'claude-sonnet-4-5',
    max_tokens: 1024,
    messages: [{
      role: 'user',
      content: `Analyze this journal entry and conversation. Return ONLY a JSON object with no markdown:

{
  "moodScore": <number 1-10>,
  "moodTags": [<1-4 from: anxious, calm, grateful, sad, excited, frustrated, hopeful, overwhelmed, reflective, joyful, lonely, motivated, confused, content>],
  "themes": [<1-3 from: work, relationships, health, creativity, family, finances, identity, growth, loss, purpose>],
  "aiSummary": "<one paragraph, 3-4 sentences>"
}

Entry:\n${entryContent}\n\nConversation:\n${conversationText}`,
    }],
  })

  const block = response.content[0]
  const text = block.type === 'text' ? block.text : '{}'
  try {
    return JSON.parse(text.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim()) as AnalyzeResult
  } catch {
    return { moodScore: 5, moodTags: ['reflective'], themes: ['growth'], aiSummary: text.slice(0, 400) }
  }
}

export async function generateWeeklySummary(
  weeklyEntries: string,
  averageMood: number,
  topTags: string[]
): Promise<string> {
  const response = await client.messages.create({
    model: 'claude-sonnet-4-5',
    max_tokens: 2048,
    messages: [{
      role: 'user',
      content: `Write a warm weekly reflection based on these journal entries.

Entries:\n${weeklyEntries}

Mood: Average ${averageMood}/10. Tags: ${topTags.join(', ')}.

3–4 paragraphs. Second person. Emotional tone first, then highlights, patterns, close with an intention or question.`,
    }],
  })

  const block = response.content[0]
  return block.type === 'text' ? block.text : ''
}
