'use client'
import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  ArrowLeft,
  CalendarDays,
  Clock,
  Code2,
  Inbox,
  MessageCircle,
  Send,
  Check,
  X,
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import Navbar from '@/components/Navbar'
import styles from './requests.module.css'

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

const toMinutes = (t: string) => {
  const [h, m] = t.split(':')
  return Number(h) * 60 + Number(m)
}
const duration = (from: string, to: string) => {
  const hrs = Math.round(((toMinutes(to) - toMinutes(from)) / 60) * 10) / 10
  return `${hrs} ${hrs === 1 ? 'hr' : 'hrs'}`
}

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

export default function RequestsPage() {
  const [loading, setLoading] = useState(true)
  const [userId, setUserId] = useState<string | null>(null)
  const [displayName, setDisplayName] = useState<string | undefined>(undefined)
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

      // Your own profile is readable under the row-level security policy
      const { data: me } = await supabase
        .from('profiles')
        .select('display_name')
        .eq('id', user.id)
        .maybeSingle()
      if (me) setDisplayName(me.display_name)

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

  const pendingCount = incoming.filter((r) => r.status === 'pending').length

  if (loading) {
    return (
      <div className={styles.page}>
        <Navbar />
        <div className={styles.center}>Loading requests...</div>
      </div>
    )
  }

  const Status = ({ r, label }: { r: RequestRow; label?: string }) => {
    const text =
      label ?? (r.status === 'pending' ? 'Awaiting response' : r.status === 'accepted' ? 'Accepted' : 'Declined')
    return (
      <span className={`${styles.status} ${styles[r.status]}`}>
        <span className={styles.dot} />
        {text}
      </span>
    )
  }

  //unused row
  const Row = ({ r, children }: { r: RequestRow; children: React.ReactNode }) => {
    const o = r.other
    return (
      <div className={styles.card}>
        <div className={styles.person}>
          <Avatar name={o?.display_name ?? '?'} />
          <div>
            <div className={styles.name}>{o?.display_name ?? 'Unknown user'}</div>
            {o && (
              <span className={styles.subject}>
                <Code2 size={12} /> {o.subject}
              </span>
            )}
          </div>
        </div>

        <div className={styles.details}>
          {o && (
            <div className={styles.detailRow}>
              <CalendarDays size={14} /> {formatDate(o.available_date)} · {formatTime(o.available_from)} –{' '}
              {formatTime(o.available_to)} ({duration(o.available_from, o.available_to)})
            </div>
          )}
          {children}
        </div>
      </div>
    )
  }

  return (
    <div className={styles.page}>
      <Navbar displayName={displayName} pendingCount={pendingCount} />

      <div className={styles.container}>
        <div className={styles.crumbs}>
          <Link href="/dashboard">Dashboard</Link> / <Link href="/match">Study Partners</Link> / Requests
        </div>

        <div className={styles.header}>
          <div className={styles.titleRow}>
            <h1 className={styles.title}>Requests</h1>
            <span className={styles.chip}>
              {incoming.length} Received · {outgoing.length} Sent
            </span>
          </div>
          <button className={styles.secondary} onClick={() => router.push('/match')}>
            <ArrowLeft size={15} /> Back to Partners
          </button>
        </div>

        {error && <div className={styles.errorBanner}>{error}</div>}

        <div className={styles.sectionHead}>
          <h2 className={styles.sectionTitle}>Received Requests</h2>
          <span className={styles.chip}>{incoming.length}</span>
        </div>

        {incoming.length === 0 ? (
          <div className={styles.empty}>
            <div className={styles.emptyIcon}><Inbox size={24} /></div>
            <p className={styles.emptyTitle}>No requests received yet.</p>
            <p className={styles.emptyText}>
              Incoming study requests from peers looking to study with you will appear here.
            </p>
          </div>
        ) : (
          incoming.map((r) => (
            <div key={r.id} className={styles.card}>
              <div className={styles.person}>
                <Avatar name={r.other?.display_name ?? '?'} />
                <div>
                  <div className={styles.name}>{r.other?.display_name ?? 'Unknown user'}</div>
                  {r.other && (
                    <span className={styles.subject}>
                      <Code2 size={12} /> {r.other.subject}
                    </span>
                  )}
                </div>
              </div>

              <div className={styles.details}>
                {r.other && (
                  <div className={styles.detailRow}>
                    <CalendarDays size={14} /> {formatDate(r.other.available_date)}
                    <Clock size={14} style={{ marginLeft: 8 }} />
                    {formatTime(r.other.available_from)} – {formatTime(r.other.available_to)} (
                    {duration(r.other.available_from, r.other.available_to)})
                  </div>
                )}
                <Status r={r} label={r.status === 'pending' ? 'Wants to study with you' : undefined} />
              </div>

              <div className={styles.actions}>
                {r.status === 'pending' ? (
                  <>
                    <button
                      className={styles.primary}
                      disabled={actingId !== null}
                      onClick={() => respond(r.id, 'accept')}
                    >
                      <Check size={15} /> {actingId === r.id ? 'Working...' : 'Accept'}
                    </button>
                    <button
                      className={styles.secondary}
                      disabled={actingId !== null}
                      onClick={() => respond(r.id, 'decline')}
                    >
                      <X size={15} /> Decline
                    </button>
                  </>
                ) : r.status === 'accepted' && r.match_id ? (
                  <button className={styles.primary} onClick={() => router.push(`/chat/${r.match_id}`)}>
                    <MessageCircle size={15} /> Go to Chat
                  </button>
                ) : null}
              </div>
            </div>
          ))
        )}

        <div className={styles.sectionHead}>
          <h2 className={styles.sectionTitle}>Sent Requests</h2>
          <span className={styles.chip}>{outgoing.length}</span>
        </div>

        {outgoing.length === 0 ? (
          <div className={styles.empty}>
            <div className={styles.emptyIcon}><Send size={24} /></div>
            <p className={styles.emptyTitle}>You haven't sent any requests yet.</p>
            <p className={styles.emptyText}>
              Find someone on the Study Partners page and send them a request.
            </p>
            <div className={styles.emptyAction}>
              <button className={styles.primary} onClick={() => router.push('/match')}>
                Find a partner
              </button>
            </div>
          </div>
        ) : (
          outgoing.map((r) => (
            <div key={r.id} className={styles.card}>
              <div className={styles.person}>
                <Avatar name={r.other?.display_name ?? '?'} />
                <div>
                  <div className={styles.name}>{r.other?.display_name ?? 'Unknown user'}</div>
                  {r.other && (
                    <span className={styles.subject}>
                      <Code2 size={12} /> {r.other.subject}
                    </span>
                  )}
                </div>
              </div>

              <div className={styles.details}>
                {r.other && (
                  <div className={styles.detailRow}>
                    <CalendarDays size={14} /> {formatDate(r.other.available_date)}
                    <Clock size={14} style={{ marginLeft: 8 }} />
                    {formatTime(r.other.available_from)} – {formatTime(r.other.available_to)} (
                    {duration(r.other.available_from, r.other.available_to)})
                  </div>
                )}
                <Status r={r} />
              </div>

              <div className={styles.actions}>
                {r.status === 'accepted' && r.match_id && (
                  <button className={styles.primary} onClick={() => router.push(`/chat/${r.match_id}`)}>
                    <MessageCircle size={15} /> Go to Chat
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}