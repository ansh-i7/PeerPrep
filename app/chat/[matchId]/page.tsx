'use client'
import { useState, useEffect, useRef } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'

const API_URL = process.env.NEXT_PUBLIC_API_URL

type Message = {
  id: string
  match_id: string
  sender_id: string
  content: string
  created_at: string
}

export default function ChatPage() {
  const { matchId } = useParams<{ matchId: string }>()
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [userId, setUserId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const router = useRouter()
  const lastTimestamp = useRef<string | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  // Get current user
  useEffect(() => {
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push('/login')
        return
      }
      setUserId(user.id)
    }
    init()
  }, [router])

  // Initial load + polling
  useEffect(() => {
    if (!userId) return

    const fetchMessages = async () => {
      try {
        const since = lastTimestamp.current
        const url = since
          ? `${API_URL}/messages/${matchId}?since=${encodeURIComponent(since)}`
          : `${API_URL}/messages/${matchId}`

        const res = await fetch(url)
        if (!res.ok) return
        const data = await res.json()
        const incoming: Message[] = data.messages ?? []
        if (incoming.length === 0) return

        lastTimestamp.current = incoming[incoming.length - 1].created_at
        setMessages((prev) => {
          const known = new Set(prev.map((m) => m.id))
          const fresh = incoming.filter((m) => !known.has(m.id))
          return fresh.length ? [...prev, ...fresh] : prev
        })
      } catch {
        setError('Could not load messages')
      }
    }

    fetchMessages()
    const interval = setInterval(fetchMessages, 3000)
    return () => clearInterval(interval)
  }, [userId, matchId])

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

    const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!input.trim() || !userId) return

    const content = input.trim()
    setInput('')
    setError('')

    // Optimistic render
    const tempId = `temp-${Date.now()}`
    const tempMessage: Message = {
      id: tempId,
      match_id: matchId,
      sender_id: userId,
      content,
      created_at: new Date().toISOString(),
    }
    setMessages((prev) => [...prev, tempMessage])

    try {
      const res = await fetch(`${API_URL}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ match_id: matchId, sender_id: userId, content }),
      })

      let data: any = null
      try {
        data = await res.json()
      } catch {}

      if (!res.ok || !data?.message) {
        throw new Error(data?.error || `Send failed (status ${res.status})`)
      }

      // Swap the temporary bubble for the saved message, without duplicating it
      const saved: Message = data.message
      setMessages((prev) => {
        const rest = prev.filter((m) => m.id !== tempId)
        return rest.some((m) => m.id === saved.id) ? rest : [...rest, saved]
      })
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId))
      setInput(content)
      setError(err instanceof Error ? err.message : 'Failed to send message')
    }
  }

  return (
    <div style={{ maxWidth: 500, margin: '40px auto' }}>
      <h1>Study Chat</h1>
      {error && <p style={{ color: 'red' }}>{error}</p>}
      <div style={{
        border: '1px solid #ccc',
        height: 400,
        overflowY: 'auto',
        padding: 10,
        marginBottom: 10,
      }}>
        {messages.map((msg) => (
          <div
            key={msg.id}
            style={{
              textAlign: msg.sender_id === userId ? 'right' : 'left',
              marginBottom: 8,
            }}
          >
            <span style={{
              display: 'inline-block',
              padding: '6px 12px',
              borderRadius: 12,
              background: msg.sender_id === userId ? '#0070f3' : '#eee',
              color: msg.sender_id === userId ? '#fff' : '#000',
            }}>
              {msg.content}
            </span>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
      <form onSubmit={handleSend} style={{ display: 'flex', gap: 8 }}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type a message..."
          style={{ flex: 1, padding: 8 }}
        />
        <button type="submit" style={{ padding: '8px 16px' }}>Send</button>
      </form>
    </div>
  )
}