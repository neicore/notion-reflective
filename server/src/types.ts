export interface Message {
  role: 'user' | 'assistant'
  content: string
  timestamp: string
  pastEntries?: PastEntry[]
  followUpQuestions?: string[]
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

export interface AnalyzeResult {
  moodScore: number
  moodTags: string[]
  themes: string[]
  aiSummary: string
}

export interface SetupIds {
  journalDbId: string
  moodLogDbId: string
  summariesDbId: string
  starterPageUrl: string
}
