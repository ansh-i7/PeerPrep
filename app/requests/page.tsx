'use client'
import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'

const API_URL = process.env.NEXT_PUBLIC_API_URL

type Profile = {
  id: string
  display_name: string
  subject: string
  available_date: string
  available_from: string
  available_to: string
}

type RequestRow = {
  id: string
  status: 'pending' | 'accepted' | 'declined'
  match_id: string | null
  other: Profile | null
}

const formatTime = (t: string) => t.slice(0, 5)
const formatDate = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

const badgeColors = {
  pending: { background: '#fef9c3', color: '#854d0e' },
  accepted: { background: '#dcfce7', color: '#166534' },
  declined: { background: '#fee2e2', color: '#991b1b' },
}

export default function RequestsPage() {
  const [loading, setLoading] = useState(true)
  const [userId, setUserId] = useState<string | null>(null)
  const [incoming, setIncoming] = useState<RequestRow[]>([])
  const [outgoing, setOutgoing] = useState<RequestRow[]>([])
  const [actingId, setActingId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const router = useRouter()

  const load = useCallback(async (uid: string) => {
    try {
      const res = await fetch(`${API_URL}/requests/${uid}`)
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Something went wrong')
        return
      }
      setError('')
      setIncoming(data.incoming)
      setOutgoing(data.outgoing)
    } catch {
      setError('Could not reach the server. Try again in a moment.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push('/login')
        return
      }
      setUserId(user.id)
      load(user.id)
    }
    init()
  }, [router, load])

  const respond = async (requestId: string, action: 'accept' | 'decline') => {
    if (!userId) return
    setActingId(requestId)
    try {
      const res = await fetch(`${API_URL}/requests/${requestId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: userId, action }),
      })
      const data = await res.json()
      await load(userId)
      if (!res.ok) setError(data.error || 'Could not respond')
    } catch {
      setError('Could not reach the server.')
    } finally {
      setActingId(null)
    }
  }

  if (loading) {
    return <div style={{ maxWidth: 480, margin: '60px auto' }}>Loading requests...</div>
  }

  const card: React.CSSProperties = {
    border: '1px solid #ddd',
    borderRadius: 10,
    padding: 14,
    marginBottom: 10,
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  }
  const btn: React.CSSProperties = {
    padding: '8px 14px',
    borderRadius: 8,
    border: 'none',
    background: '#111',
    color: '#fff',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  }
  const btnLight: React.CSSProperties = {
    ...btn,
    background: '#fff',
    color: '#111',
    border: '1px solid #ccc',
  }

  const Badge = ({ status }: { status: RequestRow['status'] }) => (
    <span
      style={{
        ...badgeColors[status],
        padding: '4px 10px',
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 600,
        textTransform: 'capitalize',
      }}
    >
      {status}
    </span>
  )

  const Info = ({ other }: { other: Profile | null }) => (
    <div>
      <strong>{other?.display_name ?? 'Unknown user'}</strong>
      {other && (
        <>
          <div style={{ fontSize: 13, color: '#666' }}>
            {other.subject} · {formatDate(other.available_date)}
          </div>
          <div style={{ fontSize: 13, color: '#666' }}>
            {formatTime(other.available_from)} – {formatTime(other.available_to)}
          </div>
        </>
      )}
    </div>
  )

  return (
    <div style={{ maxWidth: 480, margin: '60px auto', padding: '0 16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1 style={{ margin: 0 }}>Requests</h1>
        <button style={btnLight} onClick={() => router.push('/match')}>Back to partners</button>
      </div>

      {error && <p style={{ color: 'red' }}>{error}</p>}

      <h2 style={{ fontSize: 16, marginTop: 24 }}>Received</h2>
      {incoming.length === 0 ? (
        <p>No requests received yet.</p>
      ) : (
        incoming.map((r) => (
          <div key={r.id} style={card}>
            <Info other={r.other} />
            {r.status === 'pending' ? (
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  style={btn}
                  disabled={actingId !== null}
                  onClick={() => respond(r.id, 'accept')}
                >
                  Accept
                </button>
                <button
                  style={btnLight}
                  disabled={actingId !== null}
                  onClick={() => respond(r.id, 'decline')}
                >
                  Decline
                </button>
              </div>
            ) : r.status === 'accepted' && r.match_id ? (
              <button style={btn} onClick={() => router.push(`/chat/${r.match_id}`)}>
                Go to Chat
              </button>
            ) : (
              <Badge status={r.status} />
            )}
          </div>
        ))
      )}

      <h2 style={{ fontSize: 16, marginTop: 24 }}>Sent</h2>
      {outgoing.length === 0 ? (
        <p>You haven't sent any requests yet.</p>
      ) : (
        outgoing.map((r) => (
          <div key={r.id} style={card}>
            <Info other={r.other} />
            {r.status === 'accepted' && r.match_id ? (
              <button style={btn} onClick={() => router.push(`/chat/${r.match_id}`)}>
                Go to Chat
              </button>
            ) : (
              <Badge status={r.status} />
            )}
          </div>
        ))
      )}
    </div>
  )
}