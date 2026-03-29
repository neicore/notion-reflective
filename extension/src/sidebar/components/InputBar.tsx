import React, { useState, useRef, KeyboardEvent } from 'react'

interface InputBarProps {
  onSend: (text: string) => void
  disabled?: boolean
  placeholder?: string
}

export function InputBar({ onSend, disabled, placeholder }: InputBarProps) {
  const [value, setValue] = useState('')
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  function handleSend() {
    const trimmed = value.trim()
    if (!trimmed || disabled) return
    onSend(trimmed)
    setValue('')
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  function handleInput() {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`
  }

  return (
    <div
      className="flex items-end gap-2 px-3 py-2 shrink-0"
      style={{
        borderTop: '1px solid rgba(107,106,101,0.15)',
        background: 'var(--bg)',
        minHeight: 64,
      }}
    >
      <textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        onInput={handleInput}
        disabled={disabled}
        placeholder={placeholder ?? "Share what\u2019s on your mind..."}
        rows={1}
        className="flex-1 resize-none rounded-xl px-3 py-2 text-sm outline-none"
        style={{
          background: 'var(--surface)',
          color: 'var(--text-primary)',
          border: '1px solid rgba(107,106,101,0.2)',
          lineHeight: 1.5,
          maxHeight: 120,
        }}
      />
      <button
        onClick={handleSend}
        disabled={disabled || !value.trim()}
        className="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold transition-opacity hover:opacity-80 disabled:opacity-30"
        style={{ background: 'var(--accent)', color: '#fff' }}
        aria-label="Send"
      >
        ↑
      </button>
    </div>
  )
}
