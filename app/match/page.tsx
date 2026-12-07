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

type MatchEntry = { match: { id: string }; partner: Profile }

const formatTime = (t: string) => t.slice(0, 5)
const formatDate = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

export default function MatchPage() {
  const [loading, setLoading] = useState(true)
  const [userId, setUserId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [matches, setMatches] = useState<MatchEntry[]>([])
  const [candidates, setCandidates] = useState<Profile[]>([])
  const [connectingId, setConnectingId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const router = useRouter()

  const load = useCallback(async (uid: string) => {
    setError('')
    try {
      const res = await fetch(`${API_URL}/candidates/${uid}`)
      const data = await res.json()

      if (res.status === 404) {
        setError('No profile found for this account. Please fill out your profile first.')
        return
      }
      if (!res.ok) {
        setError(data.error || 'Something went wrong')
        return
      }

      setBusy(data.busy)
      setMatches(data.matches)
      setCandidates(data.candidates)
    } catch {
      setError('Could not reach matching service. Check your connection or try again in a moment.')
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

  const connect = async (partnerId: string) => {
    if (!userId) return
    setConnectingId(partnerId)
    setError('')
    try {
      const res = await fetch(`${API_URL}/matches`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: userId, partner_id: partnerId }),
      })
      const data = await res.json()

      if (!res.ok) {
        setError(data.error || 'Could not connect')
        await load(userId) // the list was probably stale, refresh it
        return
      }
      router.push(`/chat/${data.match.id}`)
    } catch {
      setError('Could not reach matching service.')
    } finally {
      setConnectingId(null)
    }
  }

  if (loading) {
    return <div style={{ maxWidth: 480, margin: '60px auto' }}>Finding study partners...</div>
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
    padding: '8px 16px',
    borderRadius: 8,
    border: 'none',
    background: '#111',
    color: '#fff',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  }

  return (
    <div style={{ maxWidth: 480, margin: '60px auto', padding: '0 16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1 style={{ margin: 0 }}>Study partners</h1>
        <button
          onClick={() => userId && load(userId)}
          style={{ ...btn, background: '#fff', color: '#111', border: '1px solid #ccc' }}
        >
          Refresh
        </button>
      </div>

      {error && <p style={{ color: 'red' }}>{error}</p>}

      {matches.length > 0 && (
        <>
          <h2 style={{ fontSize: 16, marginTop: 24 }}>Your matches</h2>
          {matches.map(({ match, partner }) => (
            <div key={match.id} style={card}>
              <div>
                <strong>{partner.display_name}</strong>
                <div style={{ fontSize: 13, color: '#666' }}>
                  {partner.subject} · {formatDate(partner.available_date)}
                </div>
              </div>
              <button style={btn} onClick={() => router.push(`/chat/${match.id}`)}>
                Go to Chat
              </button>
            </div>
          ))}
        </>
      )}

      <h2 style={{ fontSize: 16, marginTop: 24 }}>Available partners</h2>

      {busy ? (
        <p>
          You're marked as busy, so new partners are hidden. Switch to Available on your
          profile to see who you can study with.
        </p>
      ) : candidates.length === 0 ? (
        <p>
          No one else is available for your subject, date and time yet. Check back soon,
          or adjust your profile.
        </p>
      ) : (
        candidates.map((p) => (
          <div key={p.id} style={card}>
            <div>
              <strong>{p.display_name}</strong>
              <div style={{ fontSize: 13, color: '#666' }}>
                {p.subject} · {formatDate(p.available_date)}
              </div>
              <div style={{ fontSize: 13, color: '#666' }}>
                {formatTime(p.available_from)} – {formatTime(p.available_to)}
              </div>
            </div>
            <button
              style={{ ...btn, opacity: connectingId === p.id ? 0.6 : 1 }}
              disabled={connectingId !== null}
              onClick={() => connect(p.id)}
            >
              {connectingId === p.id ? 'Connecting...' : 'Connect'}
            </button>
          </div>
        ))
      )}
    </div>
  )
}