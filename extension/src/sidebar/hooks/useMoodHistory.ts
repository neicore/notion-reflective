import { useState, useEffect } from 'react'
import type { MoodPoint } from '@reflective/shared'

export function useMoodHistory(backendUrl: string, pageUrl: string, notionToken: string, moodLogDbId: string) {
  const [moodHistory, setMoodHistory] = useState<MoodPoint[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!pageUrl || !moodLogDbId) return

    setLoading(true)
    const params = new URLSearchParams({
      pageUrl,
      notionToken,
      moodLogDbId,
    })

    fetch(`${backendUrl}/api/init?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.recentMoods) setMoodHistory(data.recentMoods)
      })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [backendUrl, pageUrl, notionToken, moodLogDbId])

  return { moodHistory, loading }
}
