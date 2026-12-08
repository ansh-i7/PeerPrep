'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { GraduationCap, Users, Inbox, Activity, CalendarDays, Plus, Search, UserRound } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import styles from './dashboard.module.css'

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

type MatchEntry = {
  match: { id: string }
  partner: Profile
  window: { from: string; to: string }
}

type ActivityItem = { id: string; text: string; at: string }

type DashboardData = {
  profile: Profile
  stats: { activeMatches: number; pendingRequests: number }
  matches: MatchEntry[]
  activity: ActivityItem[]
}

const formatTime = (t: string) => t.slice(0, 5)
const formatDate = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })

const greeting = () => {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

const timeAgo = (iso: string) => {
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000))
  if (s < 60) return 'just now'
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.floor(h / 24)}d ago`
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const router = useRouter()

  useEffect(() => {
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push('/login')
        return
      }
      try {
        const res = await fetch(`${API_URL}/dashboard/${user.id}`)
        if (res.status === 404) {
          router.push('/profile') // no profile yet
          return
        }
        const json = await res.json()
        if (!res.ok) {
          setError(json.error || 'Something went wrong')
          return
        }
        setData(json)
      } catch {
        setError('Could not reach the server. Try again in a moment.')
      } finally {
        setLoading(false)
      }
    }
    init()
  }, [router])

  const logout = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }

  if (loading) return <div className={styles.center}>Loading your dashboard...</div>
  if (error || !data) {
    return <div className={`${styles.center} ${styles.error}`}>{error || 'Something went wrong'}</div>
  }

  const { profile, stats, matches, activity } = data
  const today = new Date().toLocaleDateString('en-CA')
  const expired = profile.available_date < today
  const isBusy = profile.status === 'busy'
  const initial = profile.display_name.charAt(0).toUpperCase()

  return (
    <div className={styles.page}>
      <nav className={styles.nav}>
        <div className={styles.brand}>
          <GraduationCap size={24} />
          <span className={styles.brandText}>PeerPrep</span>
        </div>
        <div className={styles.links}>
          <Link href="/dashboard" className={`${styles.link} ${styles.linkActive}`}>Home</Link>
          <Link href="/match" className={styles.link}>Partners</Link>
          <Link href="/requests" className={styles.link}>
            Requests{stats.pendingRequests > 0 ? ` (${stats.pendingRequests})` : ''}
          </Link>
          <Link href="/profile" className={styles.link}>Profile</Link>
          <button className={styles.link} onClick={logout}>Logout</button>
          <div className={styles.avatar}>{initial}</div>
        </div>
      </nav>

      <div className={styles.container}>
        <div className={styles.header}>
          <div>
            <h1 className={styles.hello}>{greeting()}, {profile.display_name}</h1>
            <p className={styles.sub}>Ready to make progress today?</p>
          </div>
          <button className={styles.primary} onClick={() => router.push('/match')}>
            <Plus size={16} />
            Find a study partner
          </button>
        </div>

        <div className={styles.stats}>
          <div className={styles.stat}>
            <div className={styles.statTop}>Active matches <Users size={16} /></div>
            <p className={styles.statValue}>{stats.activeMatches}</p>
            <p className={styles.statNote}>Partners you can chat with</p>
          </div>
          <div className={styles.stat}>
            <div className={styles.statTop}>Pending requests <Inbox size={16} /></div>
            <p className={styles.statValue}>{stats.pendingRequests}</p>
            <p className={styles.statNote}>Waiting for your response</p>
          </div>
          <div className={styles.stat}>
            <div className={styles.statTop}>Your status <Activity size={16} /></div>
            <p className={styles.statValue}>{isBusy ? 'Busy' : 'Available'}</p>
            <p className={styles.statNote}>
              {isBusy ? 'Hidden from new matches' : 'Visible to new partners'}
            </p>
          </div>
          <div className={styles.stat}>
            <div className={styles.statTop}>Next availability <CalendarDays size={16} /></div>
            <p className={styles.statValue}>{expired ? 'Expired' : formatDate(profile.available_date)}</p>
            <p className={styles.statNote}>
              {formatTime(profile.available_from)} – {formatTime(profile.available_to)}
            </p>
          </div>
        </div>

        <div className={styles.grid}>
          <div className={styles.col}>
            <div className={styles.card}>
              <div className={styles.cardHead}>
                <div>
                  <h2 className={styles.cardTitle}>Your availability</h2>
                  <p className={styles.cardSub}>What other students see when they look for a partner</p>
                </div>
                <span className={`${styles.badge} ${isBusy ? styles.badgeBusy : styles.badgeAvailable}`}>
                  {isBusy ? 'Busy' : 'Available'}
                </span>
              </div>
              <div className={styles.availRow}>
                <div className={styles.availItem}>
                  <p className={styles.availLabel}>Subject</p>
                  <p className={styles.availValue}>{profile.subject}</p>
                </div>
                <div className={styles.availItem}>
                  <p className={styles.availLabel}>Date</p>
                  <p className={styles.availValue}>{formatDate(profile.available_date)}</p>
                </div>
                <div className={styles.availItem}>
                  <p className={styles.availLabel}>Time</p>
                  <p className={styles.availValue}>
                    {formatTime(profile.available_from)} – {formatTime(profile.available_to)}
                  </p>
                </div>
              </div>
              {expired && (
                <p className={styles.warn}>
                  Your available date has passed, so you won't appear to new partners. Update your profile to pick a new date.
                </p>
              )}
              <div style={{ marginTop: 14 }}>
                <button className={styles.secondary} onClick={() => router.push('/profile')}>
                  Edit profile
                </button>
              </div>
            </div>

            <div className={styles.card}>
              <h2 className={styles.cardTitle}>Active study partners</h2>
              <p className={styles.cardSub}>
                {matches.length} active {matches.length === 1 ? 'partner' : 'partners'}
              </p>
              {matches.length === 0 ? (
                <p className={styles.empty}>
                  No active matches yet. Send a request from the Partners page to get started.
                </p>
              ) : (
                <div className={styles.partners}>
                  {matches.map(({ match, partner, window }) => (
                    <div key={match.id} className={styles.partner}>
                      <div className={styles.partnerTop}>
                        <span className={styles.partnerName}>{partner.display_name}</span>
                        <span className={styles.chip}>{partner.subject}</span>
                      </div>
                      <p className={styles.partnerTime}>
                        {formatTime(window.from)} – {formatTime(window.to)}
                      </p>
                      <button
                        className={styles.partnerBtn}
                        onClick={() => router.push(`/chat/${match.id}`)}
                      >
                        Open Chat
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className={styles.col}>
            <div className={styles.card}>
              <h2 className={styles.cardTitle}>Quick actions</h2>
              <p className={styles.cardSub}>Jump to what you need</p>
              <div className={styles.actions}>
                <button className={styles.action} onClick={() => router.push('/match')}>
                  <Search size={16} /> Find a partner
                </button>
                <button className={styles.action} onClick={() => router.push('/requests')}>
                  <Inbox size={16} /> View requests
                </button>
                <button className={styles.action} onClick={() => router.push('/profile')}>
                  <UserRound size={16} /> Edit study profile
                </button>
              </div>
            </div>

            <div className={styles.card}>
              <h2 className={styles.cardTitle}>Study windows</h2>
              <p className={styles.cardSub}>When you and your partners are both free</p>
              {matches.length === 0 ? (
                <p className={styles.empty}>Nothing yet. Matches will show their overlap here.</p>
              ) : (
                matches.map(({ match, partner, window }) => (
                  <div key={match.id} className={styles.row}>
                    <div>
                      <div className={styles.rowMain}>{partner.display_name} · {partner.subject}</div>
                      <div className={styles.rowSub}>{formatDate(partner.available_date)}</div>
                    </div>
                    <div className={styles.rowTime}>
                      {formatTime(window.from)} – {formatTime(window.to)}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className={styles.card}>
              <h2 className={styles.cardTitle}>Recent activity</h2>
              <p className={styles.cardSub}>Your latest requests and replies</p>
              {activity.length === 0 ? (
                <p className={styles.empty}>No activity yet.</p>
              ) : (
                activity.map((a) => (
                  <div key={a.id} className={styles.row}>
                    <div className={styles.rowMain}>{a.text}</div>
                    <div className={styles.rowTime}>{timeAgo(a.at)}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}