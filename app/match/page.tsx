'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'

const API_URL = process.env.NEXT_PUBLIC_API_URL

export default function MatchPage() {
  const [loading, setLoading] = useState(true)
  const [matched, setMatched] = useState(false)
  const [busy, setBusy] = useState(false)
  const [partner, setPartner] = useState<any>(null)
  const [matchId, setMatchId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const router = useRouter()

  useEffect(() => {
    const findMatch = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push('/login')
        return
      }

      try {
        const res = await fetch(`${API_URL}/match/${user.id}`)
        const data = await res.json()

        if (data.matched) {
          setMatched(true)
          setPartner(data.partner)
          setMatchId(data.match.id)
        } else {
          setMatched(false)
          setBusy(Boolean(data.busy))
        }
      } catch (err) {
        setError('Could not reach matching service')
      } finally {
        setLoading(false)
      }
    }

    findMatch()
  }, [router])

  if (loading) return <div style={{ maxWidth: 400, margin: '60px auto' }}>Looking for a match...</div>

  return (
    <div style={{ maxWidth: 400, margin: '60px auto' }}>
      <h1>Match Status</h1>
      {error && <p style={{ color: 'red' }}>{error}</p>}
      {matched ? (
        <div>
          <p>Matched with <strong>{partner?.display_name}</strong> for {partner?.subject}!</p>
          <button
            onClick={() => router.push(`/chat/${matchId}`)}
            style={{ padding: '8px 16px' }}
          >
            Go to Chat
          </button>
        </div>
      ) : (busy ? (
          <p>You're marked as busy, so we're not looking for new matches. Switch to Available on your profile to start matching.</p>
        ) : (
          <p>No match yet. Check back soon, or make sure your profile subject/time overlaps with another user's.</p>
        )
      )}
    </div>
  )
}