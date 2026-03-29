import type { MoodPoint } from '../types.js'

// Parse mood history from a Claude/Notion MCP response string
export function parseMoodHistory(text: string): MoodPoint[] {
  // Try to find a JSON array in the response
  const jsonMatch = text.match(/\[[\s\S]*\]/)
  if (!jsonMatch) return []

  try {
    const raw = JSON.parse(jsonMatch[0])
    if (!Array.isArray(raw)) return []

    return raw
      .map((item: Record<string, unknown>) => ({
        date: String(item.date ?? item.Date ?? ''),
        score: Number(item.score ?? item.Score ?? item.moodScore ?? 5),
        tags: Array.isArray(item.tags) ? item.tags.map(String) : [],
        pageUrl: String(item.pageUrl ?? item.url ?? ''),
      }))
      .filter((p) => p.date)
  } catch {
    return []
  }
}

// Extract the dominant mood tags from a list of mood points
export function getDominantTags(moods: MoodPoint[], topN = 3): string[] {
  const counts: Record<string, number> = {}
  for (const mood of moods) {
    for (const tag of mood.tags) {
      counts[tag] = (counts[tag] ?? 0) + 1
    }
  }
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, topN)
    .map(([tag]) => tag)
}

// Calculate average mood score
export function averageMood(moods: MoodPoint[]): number {
  if (moods.length === 0) return 5
  const sum = moods.reduce((acc, m) => acc + m.score, 0)
  return Math.round((sum / moods.length) * 10) / 10
}
