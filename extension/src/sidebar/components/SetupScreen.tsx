import React, { useState, useEffect } from 'react'

type SetupState = 'token_entry' | 'setting_up' | 'done'
type SetupMode = 'create' | 'existing'

const STEPS = [
  { id: 'workspace_page', label: 'Creating Reflective workspace' },
  { id: 'journal_db', label: 'Creating Journal Entries' },
  { id: 'mood_db', label: 'Creating Mood Log' },
  { id: 'summaries_db', label: 'Creating Weekly Summaries' },
  { id: 'starter_entry', label: 'Seeding starter entry' },
  { id: 'dashboard', label: 'Building dashboard' },
]

interface SetupScreenProps {
  onComplete: (ids: {
    journalDbId: string
    moodLogDbId: string
    summariesDbId: string
    starterPageUrl: string
    notionToken: string
  }) => void
}

function extractId(urlOrId: string): string {
  const match = urlOrId.match(/([a-f0-9]{8}-?[a-f0-9]{4}-?[a-f0-9]{4}-?[a-f0-9]{4}-?[a-f0-9]{12}|[a-f0-9]{32})/i)
  if (match) return match[1].replace(/-/g, '')
  return urlOrId.trim()
}

export function SetupScreen({ onComplete }: SetupScreenProps) {
  const [state, setState] = useState<SetupState>('token_entry')
  const [mode, setMode] = useState<SetupMode>('create')
  const [token, setToken] = useState('')
  const [parentPageUrl, setParentPageUrl] = useState('')
  const [parentPageDetected, setParentPageDetected] = useState(false)

  useEffect(() => {
    chrome.runtime.sendMessage({ type: 'GET_ACTIVE_TAB_URL' }, (response) => {
      const url: string = response?.url ?? ''
      if (url.includes('notion.so')) {
        setParentPageUrl(url)
        setParentPageDetected(true)
      }
    })
  }, [])
  const [journalDbUrl, setJournalDbUrl] = useState('')
  const [moodDbUrl, setMoodDbUrl] = useState('')
  const [summariesDbUrl, setSummariesDbUrl] = useState('')
  const [error, setError] = useState('')
  const [completedSteps, setCompletedSteps] = useState<string[]>([])
  const [starterPageUrl, setStarterPageUrl] = useState('')

  async function handleConnect() {
    if (!token.trim()) {
      setError('Please enter your Notion integration token.')
      return
    }
    if (mode === 'existing') {
      if (!journalDbUrl.trim()) {
        setError('Please enter your Journal Entries database URL or ID.')
        return
      }
      // Skip setup — store IDs directly
      const journalDbId = extractId(journalDbUrl)
      const moodLogDbId = moodDbUrl.trim() ? extractId(moodDbUrl) : ''
      const summariesDbId = summariesDbUrl.trim() ? extractId(summariesDbUrl) : ''
      await chrome.storage.local.set({
        journalDbId,
        moodLogDbId,
        summariesDbId,
        notionToken: token.trim(),
        setupComplete: true,
      })
      onComplete({ journalDbId, moodLogDbId, summariesDbId, starterPageUrl: '', notionToken: token.trim() })
      setState('done')
      return
    }

    if (!parentPageUrl.trim()) {
      setError('Please enter the URL of the Notion page to create your workspace in.')
      return
    }

    setError('')
    setState('setting_up')
    setCompletedSteps([])

    try {
      const { backendUrl } = await chrome.storage.local.get('backendUrl')
      const base = backendUrl ?? 'http://localhost:3000'

      const stepIds = STEPS.map((s) => s.id)
      let stepIndex = 0
      const interval = setInterval(() => {
        if (stepIndex < stepIds.length - 1) {
          stepIndex++
          setCompletedSteps(stepIds.slice(0, stepIndex))
        }
      }, 2500)

      const res = await fetch(`${base}/api/setup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notionToken: token.trim(), parentPageId: parentPageUrl.trim() }),
      })

      clearInterval(interval)

      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error ?? `Server error ${res.status}`)
      }

      const data = await res.json()
      setCompletedSteps(stepIds)
      setStarterPageUrl(data.starterPageUrl)

      await chrome.storage.local.set({
        journalDbId: data.journalDbId,
        moodLogDbId: data.moodLogDbId,
        summariesDbId: data.summariesDbId,
        notionToken: token.trim(),
        setupComplete: true,
      })

      setState('done')
      onComplete({
        journalDbId: data.journalDbId,
        moodLogDbId: data.moodLogDbId,
        summariesDbId: data.summariesDbId,
        starterPageUrl: data.starterPageUrl,
        notionToken: token.trim(),
      })
    } catch (err) {
      setError(String(err))
      setState('token_entry')
    }
  }

  if (state === 'setting_up') {
    return (
      <div className="flex flex-col items-start justify-center h-full p-6 gap-4">
        <h1 className="text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
          ✦ Setting up your workspace...
        </h1>
        <ul className="flex flex-col gap-2 w-full">
          {STEPS.map((step) => {
            const done = completedSteps.includes(step.id)
            return (
              <li key={step.id} className="flex items-center gap-2 text-sm">
                <span style={{ color: done ? '#22c55e' : 'var(--text-secondary)' }}>
                  {done ? '✓' : '◌'}
                </span>
                <span style={{ color: done ? 'var(--text-primary)' : 'var(--text-secondary)' }}>
                  {step.label}
                </span>
              </li>
            )
          })}
        </ul>
      </div>
    )
  }

  if (state === 'done') {
    return (
      <div className="flex flex-col items-start justify-center h-full p-6 gap-5">
        <div>
          <h1 className="text-xl font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>
            ✦ You're all set!
          </h1>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            {mode === 'existing'
              ? 'Connected to your existing Notion databases. Open a journal entry and come back to reflect.'
              : "Your Notion workspace is ready. We've opened your first journal page — write something and come back here to reflect."}
          </p>
        </div>
        {starterPageUrl && (
          <a
            href={starterPageUrl}
            target="_blank"
            rel="noreferrer"
            className="w-full py-2 px-4 rounded-lg text-sm font-medium text-center transition-opacity hover:opacity-90"
            style={{ background: 'var(--accent)', color: '#fff', textDecoration: 'none' }}
          >
            Open my journal ↗
          </a>
        )}
      </div>
    )
  }

  // token_entry state
  return (
    <div className="flex flex-col items-start justify-center h-full p-6 gap-5">
      <div>
        <h1 className="text-xl font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>
          ✦ Welcome to Reflective
        </h1>
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          Connect your Notion workspace to get started.
        </p>
      </div>

      {/* Mode toggle */}
      <div
        className="flex w-full rounded-lg overflow-hidden text-xs font-medium"
        style={{ border: '1px solid rgba(107,106,101,0.25)' }}
      >
        {(['create', 'existing'] as const).map((m) => (
          <button
            key={m}
            onClick={() => { setMode(m); setError('') }}
            className="flex-1 py-2 transition-colors"
            style={{
              background: mode === m ? 'var(--accent)' : 'var(--surface)',
              color: mode === m ? '#fff' : 'var(--text-secondary)',
              border: 'none',
              cursor: 'pointer',
            }}
          >
            {m === 'create' ? 'Create new' : 'Use existing'}
          </button>
        ))}
      </div>

      {/* Token field — always shown */}
      <div className="w-full flex flex-col gap-2">
        <input
          type="password"
          placeholder="Notion integration token (secret_...)"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleConnect()}
          className="w-full px-3 py-2 rounded-lg border text-sm outline-none"
          style={{
            background: 'var(--surface)',
            borderColor: error && !token ? '#ef4444' : 'rgba(107,106,101,0.3)',
            color: 'var(--text-primary)',
          }}
        />

        {/* Create mode: parent page where workspace will live */}
        {mode === 'create' && (
          <>
            <input
              type="text"
              placeholder="Notion page URL (your workspace will go here) *"
              value={parentPageUrl}
              onChange={(e) => setParentPageUrl(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border text-sm outline-none"
              style={{
                background: 'var(--surface)',
                borderColor: error && !parentPageUrl ? '#ef4444' : 'rgba(107,106,101,0.3)',
                color: 'var(--text-primary)',
              }}
            />
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              {parentPageDetected
                ? 'Detected from your current tab. Make sure this page is shared with your integration.'
                : 'Navigate to a Notion page, or paste a page URL here. Make sure it\'s shared with your integration.'}
            </p>
          </>
        )}

        {/* Existing DB fields */}
        {mode === 'existing' && (
          <>
            <input
              type="text"
              placeholder="Journal Entries DB — URL or ID *"
              value={journalDbUrl}
              onChange={(e) => setJournalDbUrl(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border text-sm outline-none"
              style={{
                background: 'var(--surface)',
                borderColor: error && !journalDbUrl ? '#ef4444' : 'rgba(107,106,101,0.3)',
                color: 'var(--text-primary)',
              }}
            />
            <input
              type="text"
              placeholder="Mood Log DB — URL or ID (optional)"
              value={moodDbUrl}
              onChange={(e) => setMoodDbUrl(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border text-sm outline-none"
              style={{
                background: 'var(--surface)',
                borderColor: 'rgba(107,106,101,0.3)',
                color: 'var(--text-primary)',
              }}
            />
            <input
              type="text"
              placeholder="Weekly Summaries DB — URL or ID (optional)"
              value={summariesDbUrl}
              onChange={(e) => setSummariesDbUrl(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border text-sm outline-none"
              style={{
                background: 'var(--surface)',
                borderColor: 'rgba(107,106,101,0.3)',
                color: 'var(--text-primary)',
              }}
            />
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Open a database in Notion, copy the URL from your browser, and paste it here.
            </p>
          </>
        )}

        {error && (
          <p className="text-xs" style={{ color: '#ef4444' }}>{error}</p>
        )}
      </div>

      <a
        href="https://www.notion.so/profile/integrations"
        target="_blank"
        rel="noreferrer"
        className="text-xs underline"
        style={{ color: 'var(--accent)' }}
      >
        Where do I find my token? ↗
      </a>

      <button
        onClick={handleConnect}
        className="w-full py-2 px-4 rounded-lg text-sm font-medium transition-opacity hover:opacity-90"
        style={{ background: 'var(--accent)', color: '#fff' }}
      >
        {mode === 'create' ? 'Set up workspace →' : 'Connect →'}
      </button>
    </div>
  )
}
