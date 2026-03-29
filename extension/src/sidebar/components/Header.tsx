import React from 'react'

interface HeaderProps {
  currentMood?: number
}

export function Header({ currentMood }: HeaderProps) {
  return (
    <header
      className="flex items-center justify-between px-4 shrink-0"
      style={{
        height: 48,
        borderBottom: '1px solid rgba(107,106,101,0.15)',
        background: 'var(--bg)',
      }}
    >
      <span className="font-semibold text-sm tracking-wide" style={{ color: 'var(--text-primary)' }}>
        ✦ Reflective
      </span>
      {currentMood !== undefined && (
        <span
          className="text-xs px-2 py-0.5 rounded-full font-medium"
          style={{
            background:
              currentMood >= 7
                ? 'rgba(232,168,56,0.15)'
                : currentMood >= 4
                ? 'rgba(124,111,247,0.15)'
                : 'rgba(74,143,212,0.15)',
            color:
              currentMood >= 7
                ? 'var(--mood-high)'
                : currentMood >= 4
                ? 'var(--accent)'
                : 'var(--mood-low)',
          }}
        >
          mood: {currentMood}/10
        </span>
      )}
    </header>
  )
}
