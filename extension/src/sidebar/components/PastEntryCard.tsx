import React from 'react'
import type { PastEntry } from '@reflective/shared'

interface PastEntryCardProps {
  entry: PastEntry
}

export function PastEntryCard({ entry }: PastEntryCardProps) {
  function handleClick() {
    if (entry.pageUrl) {
      window.open(entry.pageUrl, '_blank', 'noopener')
    }
  }

  return (
    <button
      onClick={handleClick}
      className="w-full text-left rounded-lg p-3 mt-2 transition-opacity hover:opacity-80"
      style={{
        background: 'var(--surface)',
        border: '1px solid rgba(107,106,101,0.2)',
        cursor: entry.pageUrl ? 'pointer' : 'default',
      }}
    >
      <div className="flex items-center gap-1 text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>
        <span>📅</span>
        <span>{entry.date}</span>
      </div>
      {entry.excerpt && (
        <p
          className="text-xs mb-1 line-clamp-2"
          style={{ color: 'var(--text-primary)', fontStyle: 'italic' }}
        >
          "{entry.excerpt}"
        </p>
      )}
      <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
        {entry.moodScore > 0 && <span>Mood: {entry.moodScore}/10</span>}
        {entry.moodTags.length > 0 && (
          <>
            <span>•</span>
            <span>{entry.moodTags.slice(0, 3).join(', ')}</span>
          </>
        )}
      </div>
    </button>
  )
}
