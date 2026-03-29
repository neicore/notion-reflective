import { Client } from '@notionhq/client'
import type { MoodPoint } from '../types.js'

function makeClient(token?: string) {
  return new Client({ auth: token ?? process.env.NOTION_OAUTH_TOKEN })
}

// --- Setup: database + page creation ---

// Create a Reflective workspace page under an existing page the integration can access
export async function createWorkspacePage(parentPageId: string, token?: string): Promise<string> {
  const notion = makeClient(token)
  const page = await notion.pages.create({
    parent: { type: 'page_id', page_id: parentPageId },
    properties: {
      title: { title: [{ text: { content: 'Reflective' } }] },
    },
    children: [
      {
        object: 'block',
        type: 'callout',
        callout: {
          rich_text: [{ text: { content: 'Your Reflective workspace. Journal entries, mood logs, and weekly summaries live here.' } }],
          icon: { type: 'emoji', emoji: '📓' },
        },
      },
    ],
  })
  return page.id
}

export async function createJournalDatabase(parentPageId: string, token?: string): Promise<string> {
  const notion = makeClient(token)
  // databases.create requires a page_id parent; parentPageId must be provided
  const parent = { type: 'page_id' as const, page_id: parentPageId }

  const db = await notion.databases.create({
    parent,
    title: [{ type: 'text', text: { content: 'Journal Entries' } }],
    properties: {
      Name: { title: {} },
      Date: { date: {} },
      'Mood Score': { number: { format: 'number' } },
      'Mood Tags': {
        multi_select: {
          options: ['anxious','calm','grateful','sad','excited','frustrated','hopeful',
            'overwhelmed','reflective','joyful','lonely','motivated','confused','content']
            .map(name => ({ name })),
        },
      },
      Themes: {
        multi_select: {
          options: ['work','relationships','health','creativity','family','finances',
            'identity','growth','loss','purpose'].map(name => ({ name })),
        },
      },
      'AI Summary': { rich_text: {} },
      'Word Count': { number: { format: 'number' } },
      'Session Complete': { checkbox: {} },
    },
  })
  return db.id
}

export async function createMoodLogDatabase(parentPageId: string, _journalDbId: string, token?: string): Promise<string> {
  const notion = makeClient(token)
  // databases.create requires a page_id parent; parentPageId must be provided
  const parent = { type: 'page_id' as const, page_id: parentPageId }

  const db = await notion.databases.create({
    parent,
    title: [{ type: 'text', text: { content: 'Mood Log' } }],
    properties: {
      Date: { title: {} },
      Score: { number: { format: 'number' } },
      Tags: {
        multi_select: {
          options: ['anxious','calm','grateful','sad','excited','frustrated','hopeful',
            'overwhelmed','reflective','joyful','lonely','motivated','confused','content']
            .map(name => ({ name })),
        },
      },
    },
  })
  return db.id
}

export async function createSummariesDatabase(parentPageId: string, token?: string): Promise<string> {
  const notion = makeClient(token)
  // databases.create requires a page_id parent; parentPageId must be provided
  const parent = { type: 'page_id' as const, page_id: parentPageId }

  const db = await notion.databases.create({
    parent,
    title: [{ type: 'text', text: { content: 'Weekly Summaries' } }],
    properties: {
      Week: { title: {} },
      'Date Range': { rich_text: {} },
      'Average Mood': { number: { format: 'number' } },
      'Entry Count': { number: { format: 'number' } },
    },
  })
  return db.id
}

export async function seedStarterEntry(journalDbId: string, token?: string): Promise<string> {
  const notion = makeClient(token)
  const today = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })

  const page = await notion.pages.create({
    parent: { type: 'database_id', database_id: journalDbId },
    properties: {
      Name: { title: [{ text: { content: `My First Entry — ${today}` } }] },
      Date: { date: { start: new Date().toISOString().split('T')[0] } },
    },
    children: [
      {
        object: 'block',
        type: 'paragraph',
        paragraph: {
          rich_text: [{ text: { content: "This is my first entry in Reflective. Today I'm feeling..." } }],
        },
      },
    ],
  })

  const pageId = page.id.replace(/-/g, '')
  return `https://notion.so/${pageId}`
}

// Append a dashboard layout to the workspace page after all databases are created
export async function setupDashboard(
  workspacePageId: string,
  journalDbId: string,
  moodDbId: string,
  summariesDbId: string,
  token?: string
): Promise<void> {
  const notion = makeClient(token)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (notion.blocks.children.append as any)({
    block_id: workspacePageId,
    children: [
      // Summary cards row
      {
        type: 'column_list',
        column_list: {
          children: [
            {
              type: 'column',
              column: {
                children: [{
                  type: 'callout',
                  callout: {
                    rich_text: [
                      { type: 'text', text: { content: 'Journal Entries\n' }, annotations: { bold: true } },
                      { type: 'text', text: { content: 'Your daily reflections.' } },
                    ],
                    icon: { type: 'emoji', emoji: '📖' },
                    color: 'blue_background',
                  },
                }],
              },
            },
            {
              type: 'column',
              column: {
                children: [{
                  type: 'callout',
                  callout: {
                    rich_text: [
                      { type: 'text', text: { content: 'Mood Log\n' }, annotations: { bold: true } },
                      { type: 'text', text: { content: 'Emotional patterns over time.' } },
                    ],
                    icon: { type: 'emoji', emoji: '📊' },
                    color: 'purple_background',
                  },
                }],
              },
            },
            {
              type: 'column',
              column: {
                children: [{
                  type: 'callout',
                  callout: {
                    rich_text: [
                      { type: 'text', text: { content: 'Weekly Summaries\n' }, annotations: { bold: true } },
                      { type: 'text', text: { content: 'AI reflections on your week.' } },
                    ],
                    icon: { type: 'emoji', emoji: '📅' },
                    color: 'green_background',
                  },
                }],
              },
            },
          ],
        },
      },
      { type: 'divider', divider: {} },
      // Linked database views
      {
        type: 'heading_2',
        heading_2: { rich_text: [{ type: 'text', text: { content: '📖 Journal Entries' } }], is_toggleable: false },
      },
      {
        type: 'link_to_page',
        link_to_page: { type: 'database_id', database_id: journalDbId },
      },
      { type: 'divider', divider: {} },
      {
        type: 'heading_2',
        heading_2: { rich_text: [{ type: 'text', text: { content: '📊 Mood Log' } }], is_toggleable: false },
      },
      {
        type: 'link_to_page',
        link_to_page: { type: 'database_id', database_id: moodDbId },
      },
      { type: 'divider', divider: {} },
      {
        type: 'heading_2',
        heading_2: { rich_text: [{ type: 'text', text: { content: '📅 Weekly Summaries' } }], is_toggleable: false },
      },
      {
        type: 'link_to_page',
        link_to_page: { type: 'database_id', database_id: summariesDbId },
      },
    ],
  })
}

// --- Runtime: fetch, search, update, query ---

export async function fetchPage(pageIdOrUrl: string, token?: string): Promise<{ content: string; title: string; date: string }> {
  const notion = makeClient(token)
  const pageId = extractPageId(pageIdOrUrl)

  const [pageObj, blocks] = await Promise.all([
    notion.pages.retrieve({ page_id: pageId }).catch(() => null),
    notion.blocks.children.list({ block_id: pageId, page_size: 100 }),
  ])

  // Extract title and date from page properties
  const props = (pageObj as Record<string, unknown> | null)?.properties as Record<string, Record<string, unknown>> | undefined
  const title = extractTitle(props)
  const dateProp = (props?.Date as Record<string, unknown> | undefined)?.date as Record<string, unknown> | undefined
  const date = (dateProp?.start as string) ?? ''

  const lines: string[] = []
  for (const block of blocks.results) {
    const b = block as Record<string, unknown>
    const type = b.type as string
    const blockContent = b[type] as Record<string, unknown> | undefined
    const richText = blockContent?.rich_text as Array<{ plain_text: string }> | undefined
    if (richText) lines.push(richText.map(r => r.plain_text).join(''))
  }

  return { content: lines.filter(Boolean).join('\n'), title, date }
}

export async function searchEntries(query: string, token?: string, limit = 5): Promise<string> {
  const notion = makeClient(token)

  const results = await notion.search({
    query,
    filter: { property: 'object', value: 'page' },
    page_size: limit,
  })

  const entries = results.results.map(r => {
    const page = r as Record<string, unknown>
    const props = page.properties as Record<string, Record<string, unknown>> | undefined
    const title = extractTitle(props)
    const url = (page.url as string) ?? ''
    return `- ${title}: ${url}`
  })

  return entries.join('\n') || 'No relevant past entries found.'
}

export async function updateEntryMetadata(pageId: string, data: {
  moodScore: number
  moodTags: string[]
  themes: string[]
  aiSummary: string
  wordCount: number
  sessionComplete?: boolean
}, token?: string): Promise<void> {
  const notion = makeClient(token)

  await notion.pages.update({
    page_id: pageId,
    properties: {
      'Mood Score': { number: data.moodScore },
      'Mood Tags': { multi_select: data.moodTags.map(name => ({ name })) },
      Themes: { multi_select: data.themes.map(name => ({ name })) },
      'AI Summary': { rich_text: [{ text: { content: data.aiSummary.slice(0, 2000) } }] },
      'Word Count': { number: data.wordCount },
      'Session Complete': { checkbox: data.sessionComplete === true },
    },
  })
}

export async function createWeeklySummary(data: {
  weekLabel: string
  dateRange: string
  averageMood: number
  entryCount: number
  fullSummary: string
  summariesDbId: string
}, token?: string): Promise<string> {
  const notion = makeClient(token)

  const page = await notion.pages.create({
    parent: { type: 'database_id', database_id: data.summariesDbId },
    properties: {
      Week: { title: [{ text: { content: data.weekLabel } }] },
      'Date Range': { rich_text: [{ text: { content: data.dateRange } }] },
      'Average Mood': { number: data.averageMood },
      'Entry Count': { number: data.entryCount },
    },
    children: [
      {
        object: 'block',
        type: 'paragraph',
        paragraph: {
          rich_text: [{ text: { content: data.fullSummary.slice(0, 2000) } }],
        },
      },
    ],
  })

  const pageId = page.id.replace(/-/g, '')
  return `https://notion.so/${pageId}`
}

export interface JournalEntry {
  pageId: string
  pageUrl: string
  title: string
  date: string
  moodScore: number
  moodTags: string[]
  themes: string[]
  aiSummary: string
  wordCount: number
  sessionComplete: boolean
  content?: string  // actual block text, populated for recent entries
}

export async function fetchJournalEntries(journalDbId: string, limit = 30, token?: string): Promise<JournalEntry[]> {
  const notion = makeClient(token)

  const results = await notion.databases.query({
    database_id: journalDbId,
    page_size: limit,
    sorts: [{ property: 'Date', direction: 'descending' }],
  })

  return results.results.map(r => {
    const page = r as Record<string, unknown>
    const props = page.properties as Record<string, Record<string, unknown>> | undefined
    const title = extractTitle(props)
    const date = (props?.Date as Record<string, unknown> | undefined)?.date as Record<string, unknown> | undefined
    const moodScore = (props?.['Mood Score'] as Record<string, unknown> | undefined)?.number as number ?? 0
    const moodTags = ((props?.['Mood Tags'] as Record<string, unknown> | undefined)?.multi_select as Array<{ name: string }> | undefined)?.map(t => t.name) ?? []
    const themes = ((props?.Themes as Record<string, unknown> | undefined)?.multi_select as Array<{ name: string }> | undefined)?.map(t => t.name) ?? []
    const aiSummaryRich = (props?.['AI Summary'] as Record<string, unknown> | undefined)?.rich_text as Array<{ plain_text: string }> | undefined
    const aiSummary = aiSummaryRich?.map(t => t.plain_text).join('') ?? ''
    const wordCount = (props?.['Word Count'] as Record<string, unknown> | undefined)?.number as number ?? 0
    const sessionComplete = (props?.['Session Complete'] as Record<string, unknown> | undefined)?.checkbox as boolean ?? false

    return {
      pageId: (page.id as string ?? '').replace(/-/g, ''),
      pageUrl: page.url as string ?? '',
      title,
      date: (date?.start as string) ?? '',
      moodScore,
      moodTags,
      themes,
      aiSummary,
      wordCount,
      sessionComplete,
    }
  })
}

// Fetch actual text content for entries sequentially, calling onProgress for each
export async function hydrateEntryContents(
  entries: JournalEntry[],
  token?: string,
  limit = 15,
  onProgress?: (index: number, total: number, entry: JournalEntry) => void
): Promise<JournalEntry[]> {
  const toFetch = entries.slice(0, limit)
  const rest = entries.slice(limit)
  const total = toFetch.length
  let index = 0

  const hydrated: JournalEntry[] = []
  for (const entry of toFetch) {
    index++
    onProgress?.(index, total, entry)
    // Yield so Node can flush SSE writes even when no async fetch is needed
    await new Promise<void>(resolve => setImmediate(resolve))
    if (entry.aiSummary) {
      hydrated.push(entry)
      continue
    }
    try {
      const content = await fetchPageById(entry.pageId, token)
      hydrated.push({ ...entry, content })
    } catch {
      hydrated.push(entry)
    }
  }

  return [...hydrated, ...rest]
}

async function fetchPageById(pageId: string, token?: string): Promise<string> {
  const notion = makeClient(token)
  const blocks = await notion.blocks.children.list({ block_id: pageId, page_size: 100 })
  const lines: string[] = []
  for (const block of blocks.results) {
    const b = block as Record<string, unknown>
    const type = b.type as string
    const content = b[type] as Record<string, unknown> | undefined
    const richText = content?.rich_text as Array<{ plain_text: string }> | undefined
    if (richText) lines.push(richText.map(r => r.plain_text).join(''))
  }
  return lines.filter(Boolean).join('\n')
}

export async function queryMoodHistory(moodLogDbId: string, limit = 14, token?: string): Promise<MoodPoint[]> {
  const notion = makeClient(token)

  const results = await notion.databases.query({
    database_id: moodLogDbId,
    page_size: limit,
    sorts: [{ property: 'Date', direction: 'descending' }],
  })

  return results.results.map(r => {
    const page = r as Record<string, unknown>
    const props = page.properties as Record<string, Record<string, unknown>> | undefined
    const dateTitle = extractTitle(props)
    const score = (props?.Score as Record<string, unknown> | undefined)?.number as number ?? 5
    const tags = ((props?.Tags as Record<string, unknown> | undefined)?.multi_select as Array<{ name: string }> | undefined)
      ?.map(t => t.name) ?? []
    const url = (page.url as string) ?? ''
    return { date: dateTitle, score, tags, pageUrl: url }
  })
}

// --- Helpers ---

function extractPageId(urlOrId: string): string {
  const clean = urlOrId.trim()

  // Already a bare 32-char hex ID or UUID
  if (/^[a-f0-9]{32}$/i.test(clean)) return clean
  if (/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(clean)) {
    return clean.replace(/-/g, '')
  }

  // Database side-peek URL: ?p=<page_id>&pm=s
  // e.g. https://notion.so/workspace/db-id?v=...&p=2a485905207f80...&pm=s
  try {
    const u = new URL(clean)
    const p = u.searchParams.get('p')
    if (p) return p.replace(/-/g, '')
  } catch { /* not a full URL */ }

  // Standard page URL: ID is the last 32 hex chars in the last path segment
  // e.g. https://notion.so/workspace/My-Page-Title-1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d
  const lastSegment = clean.split('?')[0].split('#')[0].split('/').pop() ?? ''
  const trailingId = lastSegment.match(/([a-f0-9]{32})$/i)
  if (trailingId) return trailingId[1]

  // UUID anywhere in the URL
  const uuid = clean.match(/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})/i)
  if (uuid) return uuid[1].replace(/-/g, '')

  return lastSegment
}

function extractTitle(props?: Record<string, Record<string, unknown>>): string {
  if (!props) return ''
  for (const val of Object.values(props)) {
    if (val.type === 'title') {
      const arr = val.title as Array<{ plain_text: string }> | undefined
      return arr?.map(t => t.plain_text).join('') ?? ''
    }
  }
  return ''
}
