import React from 'react'
import type { Message } from '@reflective/shared'
import { PastEntryCard } from './PastEntryCard'

interface MessageBubbleProps {
  message: Message
  onFollowUpClick?: (question: string) => void
}

export function MessageBubble({ message }: MessageBubbleProps) {
  const isAssistant = message.role === 'assistant'

  // Separator messages (page switches)
  const isSeparator = isAssistant && message.content.startsWith('— now reading:')
  if (isSeparator) {
    const [separatorLine, ...rest] = message.content.split('\n\n')
    const body = rest.join('\n\n').trim()
    return (
      <div className="my-4">
        <div className="flex items-center gap-2 mb-3">
          <div className="flex-1 h-px" style={{ background: 'rgba(107,106,101,0.2)' }} />
          <span className="text-xs px-2" style={{ color: 'var(--text-secondary)', fontStyle: 'italic' }}>
            {separatorLine.replace(/^— /, '').replace(/ —$/, '')}
          </span>
          <div className="flex-1 h-px" style={{ background: 'rgba(107,106,101,0.2)' }} />
        </div>
        {body && (
          <div className="flex items-end gap-2">
            <Avatar />
            <div className="flex flex-col gap-1.5 max-w-[85%]">
              <AiBubble content={body} followUpQuestion={message.followUpQuestion} />
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className={`flex flex-col mb-3 ${isAssistant ? 'items-start' : 'items-end'}`}>
      {isAssistant ? (
        <div className="flex items-end gap-2 max-w-[88%]">
          <Avatar />
          <div className="flex flex-col gap-1.5">
            <AiBubble content={message.content} followUpQuestion={message.followUpQuestion} />
            {message.pastEntries && message.pastEntries.length > 0 && (
              <div className="flex flex-col gap-1">
                {message.pastEntries.map((entry) => (
                  <PastEntryCard key={entry.pageId} entry={entry} />
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div
          className="max-w-[80%] px-3 py-2 rounded-2xl rounded-br-sm text-sm"
          style={{
            background: 'var(--user-msg-bg)',
            color: 'var(--text-primary)',
            lineHeight: 1.6,
          }}
        >
          {message.content}
        </div>
      )}
      <span
        className={`text-xs mt-1 ${isAssistant ? 'ml-8' : ''}`}
        style={{ color: 'var(--text-secondary)', fontSize: 10 }}
      >
        {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
      </span>
    </div>
  )
}

function Avatar() {
  return (
    <div
      className="shrink-0 w-6 h-6 rounded-full flex items-center justify-center mb-1"
      style={{ background: 'var(--accent)', color: '#fff', fontSize: 10 }}
    >
      ✦
    </div>
  )
}

function AiBubble({ content, followUpQuestion }: { content: string; followUpQuestion?: string }) {
  return (
    <>
      <div
        className="px-3 py-2 rounded-2xl rounded-bl-sm text-sm"
        style={{
          background: 'var(--surface)',
          color: 'var(--text-primary)',
          border: '1px solid rgba(107,106,101,0.12)',
          lineHeight: 1.6,
          whiteSpace: 'pre-wrap',
        }}
      >
        {content}
      </div>
      {followUpQuestion && (
        <p
          className="text-xs px-1"
          style={{ color: 'var(--accent)', fontStyle: 'italic', lineHeight: 1.5 }}
        >
          {followUpQuestion}
        </p>
      )}
    </>
  )
}
