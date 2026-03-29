import React, { useState, useEffect, useCallback, useRef } from 'react'
import type { MoodPoint, InitResponse, JournalEntry } from '@reflective/shared'
import { Header } from './components/Header'
import { MoodChart } from './components/MoodChart'
import { ChatWindow } from './components/ChatWindow'
import { InputBar } from './components/InputBar'
import { SetupScreen } from './components/SetupScreen'
import { LoadingScreen, Spinner } from './components/LoadingScreen'
import { useChat } from './hooks/useChat'

type AppStatus = 'checking_setup' | 'setup_required' | 'ready' | 'error'

// What kind of Notion page the user is looking at
type PageType = 'none' | 'db_view' | 'content_page'

interface StoredConfig {
  backendUrl?: string
  notionToken?: string
  journalDbId?: string
  moodLogDbId?: string
  summariesDbId?: string
  setupComplete?: boolean
}

interface LoadingProgress {
  total?: number
  hydrating?: { index: number; total: number; title: string }
}

function getPageType(url: string): PageType {
  if (!url) return 'none'
  try {
    const u = new URL(url)
    if (!u.hostname.endsWith('notion.so')) return 'none'
    // Side-peek or page open inside a database view
    if (u.searchParams.has('p')) return 'content_page'
    // Database view (has ?v= filter/group param but no specific page open)
    if (u.searchParams.has('v')) return 'db_view'
    // Standard full-page URL: path ends with a 32-hex page ID
    const lastSegment = u.pathname.split('/').pop() ?? ''
    if (/[a-f0-9]{32}$/i.test(lastSegment)) return 'content_page'
    return 'none'
  } catch {
    return 'none'
  }
}

// Stable key for a URL: page ID for content pages, database ID for db views
function getPageKey(url: string): string {
  try {
    const u = new URL(url)
    const p = u.searchParams.get('p')
    if (p) return p.replace(/-/g, '')
    const lastSegment = u.pathname.split('/').pop() ?? ''
    const match = lastSegment.match(/([a-f0-9]{32})$/i)
    return match ? match[1] : url
  } catch {
    return url
  }
}

export function App() {
  const [status, setStatus] = useState<AppStatus>('checking_setup')
  const [config, setConfig] = useState<StoredConfig>({})
  const [pageUrl, setPageUrl] = useState('')
  const [pageId, setPageId] = useState('')
  const [entryContent, setEntryContent] = useState('')
  const [entryTitle, setEntryTitle] = useState('')
  const [entryDate, setEntryDate] = useState('')
  const [moodHistory, setMoodHistory] = useState<MoodPoint[]>([])
  const [journalHistory, setJournalHistory] = useState<JournalEntry[]>([])
  const [isInitializing, setIsInitializing] = useState(false)
  const [loadingProgress, setLoadingProgress] = useState<LoadingProgress>({})
  const [initError, setInitError] = useState('')
  // Set of page/db keys that have already been analyzed this session
  const [analyzedKeys, setAnalyzedKeys] = useState<string[]>([])
  // Set of page keys marked as session-complete
  const [completedKeys, setCompletedKeys] = useState<string[]>([])
  const [isMarkingComplete, setIsMarkingComplete] = useState(false)
  const initInProgress = useRef(false)
  const configRef = useRef(config)
  useEffect(() => { configRef.current = config }, [config])

  const backendUrl = config.backendUrl ?? 'http://localhost:3000'
  const notionToken = config.notionToken ?? ''

  const { messages, isTyping, error: chatError, addMessage, sendMessage, setMessages } = useChat(
    backendUrl, entryContent, entryTitle, entryDate, notionToken, journalHistory
  )

  const doInit = useCallback(async (url: string | null, cfg: StoredConfig, appendToChat: boolean, hydrate = true) => {
    if (initInProgress.current) return
    initInProgress.current = true
    setIsInitializing(true)
    setLoadingProgress({})

    try {
      const base = cfg.backendUrl ?? 'http://localhost:3000'
      const params = new URLSearchParams({
        notionToken: cfg.notionToken ?? '',
        moodLogDbId: cfg.moodLogDbId ?? '',
        journalDbId: cfg.journalDbId ?? '',
        hydrate: hydrate ? 'true' : 'false',
      })
      if (url) params.set('pageUrl', url)

      const response = await fetch(`${base}/api/init?${params}`)
      if (!response.ok) {
        const text = await response.text().catch(() => '')
        let msg = `Server error ${response.status}`
        try { msg = (JSON.parse(text) as { error?: string }).error ?? msg } catch { /* use default */ }
        throw new Error(msg)
      }
      if (!response.body) throw new Error('No response body from server')

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let done = false

      const handleEvent = (jsonStr: string) => {
        let data: Record<string, unknown>
        try { data = JSON.parse(jsonStr) } catch { return }

        if (data.type === 'journal_count') {
          setLoadingProgress({ total: data.total as number })
        } else if (data.type === 'hydrating') {
          setLoadingProgress({
            total: data.total as number,
            hydrating: {
              index: data.index as number,
              total: data.total as number,
              title: data.title as string,
            },
          })
        } else if (data.type === 'done') {
          done = true
          const d = data as unknown as InitResponse & { type: string }
          setEntryContent(d.entryContent)
          setEntryTitle(d.entryTitle)
          setEntryDate(d.entryDate)
          setPageId(d.pageId)
          setMoodHistory(d.recentMoods ?? [])
          setJournalHistory(d.journalHistory ?? [])

          // Mark this page/db as analyzed so the button won't reappear on revisit
          const key = d.pageId || getPageKey(url ?? '')
          if (key) setAnalyzedKeys(prev => prev.includes(key) ? prev : [...prev, key])

          if (d.openingMessage) {
            const label = d.entryTitle || d.entryDate || 'new entry'
            const msg = {
              role: 'assistant' as const,
              content: appendToChat
                ? `— now reading: ${label} —\n\n${d.openingMessage}`
                : d.openingMessage,
              timestamp: new Date().toISOString(),
            }
            if (appendToChat) {
              setMessages(prev => [...prev, msg])
            } else {
              addMessage(msg)
            }
          }

          setStatus('ready')
        } else if (data.type === 'error') {
          throw new Error(data.message as string)
        }
      }

      while (!done) {
        const { value, done: streamDone } = await reader.read()
        if (streamDone) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''
        for (const line of lines) {
          if (line.startsWith('data: ')) handleEvent(line.slice(6))
        }
      }
    } catch (err) {
      console.error('Init failed:', err)
      setInitError(String(err))
      setStatus('error')
    } finally {
      initInProgress.current = false
      setIsInitializing(false)
      setLoadingProgress({})
    }
  }, [addMessage, setMessages])

  // Load config on mount — no API calls, just show UI
  useEffect(() => {
    chrome.storage.local.get(
      ['setupComplete', 'backendUrl', 'notionToken', 'journalDbId', 'moodLogDbId', 'summariesDbId'],
      (items: StoredConfig) => {
        setConfig(items)
        configRef.current = items
        if (!items.setupComplete || !items.notionToken) {
          setStatus('setup_required')
          return
        }
        chrome.runtime.sendMessage({ type: 'GET_ACTIVE_TAB_URL' }, (response) => {
          setPageUrl(response?.url ?? '')
          setStatus('ready')
        })
      }
    )
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Track page navigation — update URL only, never trigger analysis
  useEffect(() => {
    const listener = (message: { type: string; url: string }) => {
      if (message.type !== 'PAGE_CHANGED' || !message.url) return
      setPageUrl(message.url)
    }
    chrome.runtime.onMessage.addListener(listener)
    return () => chrome.runtime.onMessage.removeListener(listener)
  }, [])

  function handleSetupComplete(ids: {
    journalDbId: string; moodLogDbId: string; summariesDbId: string
    starterPageUrl: string; notionToken: string
  }) {
    const updated = { ...config, ...ids }
    setConfig(updated)
    configRef.current = updated
    chrome.runtime.sendMessage({ type: 'GET_ACTIVE_TAB_URL' }, (response) => {
      setPageUrl(response?.url ?? '')
      setStatus('ready')
    })
  }

  function handleAnalyze() {
    const hydrate = pageType === 'db_view'
    doInit(pageUrl || null, configRef.current, messages.length > 0, hydrate)
  }

  async function handleMarkComplete() {
    if (!pageId || !entryContent || isMarkingComplete) return
    setIsMarkingComplete(true)
    try {
      await fetch(`${backendUrl}/api/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entryContent,
          conversation: messages,
          pageId,
          notionToken,
          markComplete: true,
        }),
      })
      setCompletedKeys(prev => [...prev, pageId])
    } catch (err) {
      console.error('Mark complete failed:', err)
    } finally {
      setIsMarkingComplete(false)
    }
  }

  function getLoadingLabel(): { title: string; subtitle?: string } {
    if (loadingProgress.hydrating) {
      const { index, total, title } = loadingProgress.hydrating
      return { title: 'Reading your journal', subtitle: `${index}/${total}${title ? ` — ${title}` : ''}` }
    }
    if (loadingProgress.total !== undefined) {
      const n = loadingProgress.total
      return { title: 'Reading your journal', subtitle: `${n} ${n === 1 ? 'entry' : 'entries'} found` }
    }
    // No journal_count event means hydrate=false (single entry analysis)
    if (isInitializing) return { title: 'Analyzing this entry…' }
    return { title: 'Connecting…' }
  }

  const latestMood = moodHistory[0]?.score
  const pageType = getPageType(pageUrl)
  const currentKey = getPageKey(pageUrl)
  const alreadyAnalyzed = analyzedKeys.includes(currentKey)

  const analyzeButtonLabel =
    pageType === 'db_view' ? 'Analyze latest 50 entries' : 'Analyze this entry'

  const showAnalyzeButton = (pageType === 'content_page' || pageType === 'db_view')
    && !alreadyAnalyzed
    && !isInitializing

  if (status === 'checking_setup') {
    return <LoadingScreen title="Loading…" />
  }
  if (status === 'setup_required') return <SetupScreen onComplete={handleSetupComplete} />
  if (status === 'error') {
    return (
      <div className="flex flex-col items-center justify-center h-full p-6 gap-3 text-center">
        <span className="text-2xl">⚠️</span>
        <p className="text-sm" style={{ color: 'var(--text-primary)' }}>Something went wrong.</p>
        <p className="text-xs" style={{ color: '#ef4444' }}>{initError}</p>
        <button
          onClick={() => { setStatus('ready'); setInitError('') }}
          className="text-xs px-3 py-1 rounded-lg"
          style={{ background: 'var(--accent)', color: '#fff' }}
        >
          Dismiss
        </button>
      </div>
    )
  }

  // Idle state — no conversation yet
  if (!isInitializing && messages.length === 0) {
    return (
      <div className="flex flex-col h-full" style={{ background: 'var(--bg)' }}>
        <Header currentMood={latestMood} />
        <div className="flex flex-col items-center justify-center flex-1 gap-4 px-6 text-center">
          {showAnalyzeButton ? (
            <>
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                {pageType === 'db_view'
                  ? 'Ready to read your journal.'
                  : 'Ready to reflect on this entry.'}
              </p>
              <button
                onClick={handleAnalyze}
                className="text-sm px-4 py-2 rounded-xl font-medium"
                style={{ background: 'var(--accent)', color: '#fff' }}
              >
                {analyzeButtonLabel}
              </button>
            </>
          ) : (
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              Open a Notion journal entry to start reflecting.
            </p>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full" style={{ background: 'var(--bg)' }}>
      <Header currentMood={latestMood} />

      {moodHistory.length > 0 && (
        <div style={{ borderBottom: '1px solid rgba(107,106,101,0.15)' }}>
          <MoodChart data={moodHistory} />
        </div>
      )}

      {isInitializing && messages.length === 0 ? (
        <LoadingScreen {...getLoadingLabel()} />
      ) : (
        <>
          <ChatWindow
            messages={messages}
            isTyping={isTyping}
            loadingLabel={isInitializing ? getLoadingLabel() : undefined}
            onFollowUpClick={sendMessage}
          />
          {chatError && (
            <p className="text-xs text-center px-4 pb-1" style={{ color: '#ef4444' }}>
              {chatError}
            </p>
          )}
          {(showAnalyzeButton || (pageId && messages.length > 0 && !completedKeys.includes(pageId))) && (
            <div className="px-4 pb-1 flex justify-center gap-2">
              {showAnalyzeButton && (
                <button
                  onClick={handleAnalyze}
                  className="text-xs px-3 py-1 rounded-lg"
                  style={{ color: 'var(--text-secondary)', border: '1px solid rgba(107,106,101,0.2)' }}
                >
                  {analyzeButtonLabel}
                </button>
              )}
              {pageId && messages.length > 0 && !completedKeys.includes(pageId) && !isInitializing && (
                <button
                  onClick={handleMarkComplete}
                  disabled={isMarkingComplete}
                  className="text-xs px-3 py-1 rounded-lg flex items-center gap-1.5"
                  style={{ color: 'var(--text-secondary)', border: '1px solid rgba(107,106,101,0.2)', opacity: isMarkingComplete ? 0.7 : 1 }}
                >
                  {isMarkingComplete && <Spinner size={10} />}
                  {isMarkingComplete ? 'Saving…' : 'Mark session complete'}
                </button>
              )}
            </div>
          )}
          <InputBar onSend={sendMessage} disabled={isTyping || isInitializing} />
        </>
      )}
    </div>
  )
}
