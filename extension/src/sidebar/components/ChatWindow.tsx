import React, { useEffect, useRef } from 'react'
import type { Message } from '@reflective/shared'
import { MessageBubble } from './MessageBubble'
import { Spinner } from './LoadingScreen'

interface ChatWindowProps {
  messages: Message[]
  isTyping: boolean
  loadingLabel?: { title: string; subtitle?: string }
  onFollowUpClick: (question: string) => void
}

export function ChatWindow({ messages, isTyping, loadingLabel, onFollowUpClick }: ChatWindowProps) {
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isTyping, loadingLabel])

  const loading = loadingLabel ?? (isTyping ? { title: 'Reflecting…' } : null)

  return (
    <div
      className="flex-1 overflow-y-auto px-4 py-3"
      style={{ background: 'var(--bg)' }}
    >
      {messages.map((msg, i) => (
        <MessageBubble key={i} message={msg} onFollowUpClick={onFollowUpClick} />
      ))}

      {loading && (
        <div className="flex items-center gap-3 mb-3 px-1">
          <Spinner size={16} />
          <div>
            <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
              {loading.title}
            </p>
            {loading.subtitle && (
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                {loading.subtitle}
              </p>
            )}
          </div>
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  )
}
