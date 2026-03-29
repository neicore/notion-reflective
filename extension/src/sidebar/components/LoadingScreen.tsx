import React from 'react'

interface LoadingScreenProps {
  title: string
  subtitle?: string
}

export function LoadingScreen({ title, subtitle }: LoadingScreenProps) {
  return (
    <div className="flex flex-col items-center justify-center h-full gap-3 px-6">
      <Spinner />
      <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{title}</p>
      {subtitle && (
        <p className="text-xs text-center" style={{ color: 'var(--text-secondary)', lineHeight: 1.5 }}>
          {subtitle}
        </p>
      )}
    </div>
  )
}

export function Spinner({ size = 24 }: { size?: number }) {
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        border: `${size <= 16 ? 2 : 2.5}px solid rgba(107,106,101,0.2)`,
        borderTopColor: 'var(--accent)',
        animation: 'spin 0.7s linear infinite',
        flexShrink: 0,
      }}
    />
  )
}
