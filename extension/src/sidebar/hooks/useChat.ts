import { useState, useCallback } from 'react'
import type { Message, JournalEntry } from '@reflective/shared'

interface ChatReply {
  reply: string
  followUpQuestion: string | null
  pastEntries: []
}

export function useChat(
  backendUrl: string,
  entryContent: string,
  entryTitle: string,
  entryDate: string,
  notionToken: string,
  journalHistory: JournalEntry[]
) {
  const [messages, setMessages] = useState<Message[]>([])
  const [isTyping, setIsTyping] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const addMessage = useCallback((msg: Message) => {
    setMessages((prev) => [...prev, msg])
  }, [])

  const sendMessage = useCallback(
    async (text: string) => {
      const userMessage: Message = {
        role: 'user',
        content: text,
        timestamp: new Date().toISOString(),
      }

      setMessages((prev) => [...prev, userMessage])
      setIsTyping(true)
      setError(null)

      try {
        const allMessages = [...messages, userMessage]
        const res = await fetch(`${backendUrl}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: allMessages,
            entryContent,
            entryTitle,
            entryDate,
            journalHistory,
            notionToken,
          }),
        })

        if (!res.ok) throw new Error(`Server error ${res.status}`)

        const data: ChatReply = await res.json()

        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content: data.reply,
            timestamp: new Date().toISOString(),
            pastEntries: data.pastEntries,
            followUpQuestion: data.followUpQuestion ?? undefined,
          },
        ])
      } catch (err) {
        setError(String(err))
      } finally {
        setIsTyping(false)
      }
    },
    [messages, backendUrl, entryContent, entryTitle, entryDate, notionToken, journalHistory]
  )

  return { messages, isTyping, error, addMessage, sendMessage, setMessages }
}
