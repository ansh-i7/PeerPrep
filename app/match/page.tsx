'use client'
import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  Users,
  CalendarDays,
  Clock,
  Check,
  MessageCircle,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import Navbar from '@/components/Navbar'
import styles from './match.module.css'

const API_URL = process.env.NEXT_PUBLIC_API_URL

type Profile = {
  id: string
  display_name: string
  subject: string
  status: 'available' | 'busy'
  available_date: string
  available_from: string
  available_to: string
}

type Candidate = Profile & { request_state: 'none' | 'sent' | 'received' | 'declined' }
type MatchEntry = { match: { id: string }; partner: Profile }

const formatTime = (t: string) => t.slice(0, 5)
const formatDate = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

const toMinutes = (t: string) => {
  const [h, m] = t.split(':')
  return Number(h) * 60 + Number(m)
}
const duration = (from: string, to: string) => {
  const hrs = Math.round(((toMinutes(to) - toMinutes(from)) / 60) * 10) / 10
  return `${hrs} ${hrs === 1 ? 'hr' : 'hrs'}`
}
// The time both people are free
const overlap = (a: Profile, b: Profile) => ({
  from: a.available_from > b.available_from ? a.available_from : b.available_from,
  to: a.available_to < b.available_to ? a.available_to : b.available_to,
})

const palette = ['#6366f1', '#0ea5e9', '#f59e0b', '#ec4899', '#10b981', '#8b5cf6']
const colorFor = (name: string) => {
  let h = 0
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % palette.length
  return palette[h]
}

function Avatar({ name }: { name: string }) {
  return (
    <div className={styles.avatar} style={{ background: colorFor(name) }}>
      {name.charAt(0).toUpperCase()}
    </div>
  )
}

export default function MatchPage() {
  const [loading, setLoading] = useState(true)
  const [userId, setUserId] = useState<string | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [busy, setBusy] = useState(false)
  const [matches, setMatches] = useState<MatchEntry[]>([])
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [incomingCount, setIncomingCount] = useState(0)
  const [sendingId, setSendingId] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const router = useRouter()

  const load = useCallback(
    async (uid: string) => {
      try {
        const res = await fetch(`${API_URL}/candidates/${uid}`)
        if (res.status === 404) {
          router.push('/profile') // no profile yet
          return
        }
        const data = await res.json()
        if (!res.ok) {
          setError(data.error || 'Something went wrong')
          return
        }
        setError('')
        setProfile(data.profile)
        setBusy(data.busy)
        setMatches(data.matches)
        setCandidates(data.candidates)
        setIncomingCount(data.incomingCount)
      } catch {
        setError('Could not reach the server. Check your connection or try again in a moment.')
      } finally {
        setLoading(false)
      }
    },
    [router]
  )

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

  const refresh = async () => {
    if (!userId) return
    setRefreshing(true)
    await load(userId)
    setRefreshing(false)
  }

  const sendRequest = async (partnerId: string) => {
    if (!userId) return
    setSendingId(partnerId)
    try {
      const res = await fetch(`${API_URL}/requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ from_user: userId, to_user: partnerId }),
      })
      const data = await res.json()

      if (!res.ok) {
        await load(userId) // the list was probably stale, refresh it
        setError(data.error || 'Could not send request')
        return
      }
      if (data.match) {
        router.push(`/chat/${data.match.id}`)
        return
      }
      await load(userId)
    } catch {
      setError('Could not reach the server.')
    } finally {
      setSendingId(null)
    }
  }

  if (loading) {
    return (
      <div className={styles.page}>
        <Navbar />
        <div className={styles.center}>Finding study partners...</div>
      </div>
    )
  }

  if (!profile) {
    return (
      <div className={styles.page}>
        <Navbar />
        <div className={`${styles.center} ${styles.error}`}>{error || 'Something went wrong'}</div>
      </div>
    )
  }

  const isBusy = profile.status === 'busy'

  const renderAction = (c: Candidate) => {
    if (c.request_state === 'sent') {
      return <button className={styles.secondary} disabled>Request sent</button>
    }
    if (c.request_state === 'declined') {
      return <button className={styles.secondary} disabled>Declined</button>
    }
    if (c.request_state === 'received') {
      return (
        <button className={styles.primary} onClick={() => router.push('/requests')}>
          Respond
        </button>
      )
    }
    return (
      <button
        className={styles.primary}
        disabled={sendingId !== null}
        onClick={() => sendRequest(c.id)}
      >
        {sendingId === c.id ? 'Sending...' : 'Send request'}
      </button>
    )
  }

  return (
    <div className={styles.page}>
      <Navbar displayName={profile.display_name} pendingCount={incomingCount} />

      <div className={styles.container}>
        <div className={styles.crumbs}>
          <Link href="/dashboard">Dashboard</Link> / Study Partners
        </div>

        <div className={styles.header}>
          <div>
            <div className={styles.titleRow}>
              <h1 className={styles.title}>Study Partners</h1>
              <span className={`${styles.badge} ${isBusy ? styles.badgeBusy : styles.badgeAvailable}`}>
                {isBusy ? 'Busy' : 'Available'}
              </span>
            </div>
            <p className={styles.sub}>
              Showing matches for {profile.subject} · {formatDate(profile.available_date)} ·{' '}
              {formatTime(profile.available_from)} – {formatTime(profile.available_to)}
            </p>
          </div>
          <div className={styles.headActions}>
            <button className={styles.secondary} onClick={refresh} disabled={refreshing}>
              <RefreshCw size={15} />
              {refreshing ? 'Refreshing...' : 'Refresh'}
            </button>
            <button className={styles.primary} onClick={() => router.push('/requests')}>
              Requests
              {incomingCount > 0 && <span className={styles.count}>{incomingCount}</span>}
            </button>
          </div>
        </div>

        {error && <div className={styles.errorBanner}>{error}</div>}

        {matches.length > 0 && (
          <>
            <div className={styles.sectionHead}>
              <h2 className={styles.sectionTitle}>
                Your Matches <span className={styles.chip}>{matches.length} Active</span>
              </h2>
            </div>
            {matches.map(({ match, partner }) => {
              const w = overlap(profile, partner)
              return (
                <div key={match.id} className={styles.card}>
                  <div className={styles.person}>
                    <Avatar name={partner.display_name} />
                    <div>
                      <div className={styles.nameRow}>
                        <span className={styles.name}>{partner.display_name}</span>
                        <span className={styles.subject}>{partner.subject}</span>
                      </div>
                      <div className={styles.meta}>
                        <span className={styles.metaItem}>
                          <CalendarDays size={13} /> {formatDate(partner.available_date)}
                        </span>
                        <span className={styles.metaItem}>
                          <Clock size={13} /> {formatTime(w.from)} – {formatTime(w.to)} ({duration(w.from, w.to)})
                        </span>
                        <span className={styles.tag}>
                          <Check size={12} /> Matched by subject &amp; time
                        </span>
                      </div>
                    </div>
                  </div>
                  <button className={styles.primary} onClick={() => router.push(`/chat/${match.id}`)}>
                    <MessageCircle size={15} /> Go to Chat
                  </button>
                </div>
              )
            })}
          </>
        )}

        <div className={styles.sectionHead}>
          <h2 className={styles.sectionTitle}>Available Partners</h2>
          <span className={styles.chip}>
            {profile.subject} · {formatDate(profile.available_date)}
          </span>
        </div>

        {isBusy ? (
          <div className={styles.empty}>
            <div className={styles.emptyIcon}><Users size={24} /></div>
            <p className={styles.emptyTitle}>You're marked as busy.</p>
            <p className={styles.emptyText}>
              New partners are hidden while you're busy. Switch to Available on your profile to see who you can study with.
            </p>
            <div className={styles.emptyActions}>
              <button className={styles.primary} onClick={() => router.push('/profile')}>
                <SlidersHorizontal size={15} /> Edit profile
              </button>
            </div>
          </div>
        ) : candidates.length === 0 ? (
          <div className={styles.empty}>
            <div className={styles.emptyIcon}><Users size={24} /></div>
            <p className={styles.emptyTitle}>No one else is available for your subject, date and time yet.</p>
            <p className={styles.emptyText}>
              Check back soon, or adjust your profile to match with more peers.
            </p>
            <div className={styles.emptyActions}>
              <button className={styles.secondary} onClick={refresh} disabled={refreshing}>
                <RefreshCw size={15} /> Refresh
              </button>
              <button className={styles.primary} onClick={() => router.push('/profile')}>
                <SlidersHorizontal size={15} /> Adjust Profile
              </button>
            </div>
          </div>
        ) : (
          candidates.map((c) => {
            const w = overlap(profile, c)
            return (
              <div key={c.id} className={styles.card}>
                <div className={styles.person}>
                  <Avatar name={c.display_name} />
                  <div>
                    <div className={styles.nameRow}>
                      <span className={styles.name}>{c.display_name}</span>
                      <span className={styles.subject}>{c.subject}</span>
                    </div>
                    <div className={styles.meta}>
                      <span className={styles.metaItem}>
                        <CalendarDays size={13} /> {formatDate(c.available_date)}
                      </span>
                      <span className={styles.metaItem}>
                        <Clock size={13} /> {formatTime(c.available_from)} – {formatTime(c.available_to)} ({duration(c.available_from, c.available_to)})
                      </span>
                      <span className={styles.tag}>
                        <Check size={12} /> Overlap {formatTime(w.from)} – {formatTime(w.to)}
                      </span>
                    </div>
                  </div>
                </div>
                {renderAction(c)}
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}