export interface Message {
  role: 'user' | 'assistant'
  content: string
  timestamp: string
  pastEntries?: PastEntry[]
  followUpQuestion?: string
}

export interface PastEntry {
  pageId: string
  pageUrl: string
  title: string
  date: string
  excerpt: string
  moodScore: number
  moodTags: string[]
}

export interface MoodPoint {
  date: string
  score: number
  tags: string[]
  pageUrl: string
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
  content?: string
}

export interface InitResponse {
  entryContent: string
  entryTitle: string
  entryDate: string
  recentMoods: MoodPoint[]
  journalHistory: JournalEntry[]
  pageId: string
  openingMessage: string
}

export interface ChatRequest {
  messages: Message[]
  pageId: string
  entryContent: string
  entryTitle: string
  entryDate: string
  journalHistory: JournalEntry[]
}

export interface ChatResponse {
  reply: string
  pastEntries: PastEntry[]
  followUpQuestions: string[]
}

export interface AnalyzeResponse {
  moodScore: number
  moodTags: string[]
  themes: string[]
  aiSummary: string
}

export interface SetupRequest {
  notionToken: string
}

export interface SetupResponse {
  journalDbId: string
  moodLogDbId: string
  summariesDbId: string
  starterPageUrl: string
  alreadySetUp: boolean
}
