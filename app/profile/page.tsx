'use client'
import { apiFetch } from '@/lib/api'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Check, Code2, Users, ArrowRight } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import Navbar from '@/components/Navbar'
import styles from './profile.module.css'

type Status = 'available' | 'busy'
type RadarState = 'idle' | 'loading' | 'ready' | 'error'

const SUGGESTIONS = ['DSA', 'DBMS', 'OS', 'CN', 'OOP', 'System Design']
const TICKS = ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00', '24:00']

const toMinutes = (t: string) => {
  const [h, m] = t.split(':')
  return Number(h) * 60 + Number(m)
}

const durationText = (from: string, to: string) => {
  const hrs = Math.round(((toMinutes(to) - toMinutes(from)) / 60) * 10) / 10
  return `${hrs} ${hrs === 1 ? 'hour' : 'hours'} total`
}

const sessionLabel = (from: string, to: string) => {
  const mid = (toMinutes(from) + toMinutes(to)) / 2 / 60
  if (mid < 5) return 'Night session'
  if (mid < 12) return 'Morning session'
  if (mid < 17) return 'Afternoon session'
  if (mid < 21) return 'Evening session'
  return 'Night session'
}

const longDate = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })

export default function ProfilePage() {
  const [ready, setReady] = useState(false)
  const [userId, setUserId] = useState<string | null>(null)
  const [email, setEmail] = useState('')
  const [savedName, setSavedName] = useState<string | undefined>(undefined)
  const [hasProfile, setHasProfile] = useState(false)

  const [displayName, setDisplayName] = useState('')
  const [subject, setSubject] = useState('')
  const [availableDate, setAvailableDate] = useState('')
  const [availableFrom, setAvailableFrom] = useState('')
  const [availableTo, setAvailableTo] = useState('')
  const [status, setStatus] = useState<Status>('available')

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [radarState, setRadarState] = useState<RadarState>('idle')
  const [count, setCount] = useState(0)
  const router = useRouter()

  const today = new Date().toLocaleDateString('en-CA')
  const validWindow =
    Boolean(availableFrom) && Boolean(availableTo) && toMinutes(availableTo) > toMinutes(availableFrom)

  useEffect(() => {
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push('/login')
        return
      }
      setUserId(user.id)
      setEmail(user.email ?? '')

      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle()

      if (profile) {
        setHasProfile(true)
        setSavedName(profile.display_name)
        setDisplayName(profile.display_name)
        setSubject(profile.subject)
        setAvailableDate(profile.available_date)
        setAvailableFrom(profile.available_from.slice(0, 5))
        setAvailableTo(profile.available_to.slice(0, 5))
        setStatus(profile.status)
      } 
      else {
        const meta = user.user_metadata ?? {}
        setDisplayName(meta.full_name ?? meta.name ?? '')
      }
      
      setReady(true)
    }
    init()
  }, [router])

  // Live preview: how many people are available for this subject, date and window
  useEffect(() => {
    if (!userId || !subject.trim() || !availableDate || !validWindow) {
      setRadarState('idle')
      return
    }

    let cancelled = false
    setRadarState('loading')

    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({
          subject: subject.trim(),
          date: availableDate,
          from: availableFrom,
          to: availableTo,
        })
        const res = await apiFetch(`/availability-count?${params}`)
        const data = await res.json()
        if (cancelled) return
        if (!res.ok) {
          setRadarState('error')
          return
        }
        setCount(data.count)
        setRadarState('ready')
      } catch {
        if (!cancelled) setRadarState('error')
      }
    }, 500)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [userId, subject, availableDate, availableFrom, availableTo, validWindow])

  const changeStatus = async (next: Status) => {
    const previous = status
    setStatus(next)
    // Existing profiles save the status straight away; new ones save it with the form
    if (!hasProfile || !userId) return

    const { error } = await supabase.from('profiles').update({ status: next }).eq('id', userId)
    if (error) {
      setError(error.message)
      setStatus(previous)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!userId) return

    if (!validWindow) {
      setError('End time must be after start time')
      return
    }

    setSaving(true)
    const { error } = await supabase.from('profiles').upsert({
      id: userId,
      display_name: displayName.trim(),
      subject: subject.trim(),
      available_date: availableDate,
      available_from: availableFrom,
      available_to: availableTo,
      status,
    })
    setSaving(false)

    if (error) {
      setError(error.message)
      return
    }
    router.push('/match')
  }

  if (!ready) {
    return (
      <div className={styles.page}>
        <Navbar />
        <div className={styles.center}>Loading your profile...</div>
      </div>
    )
  }

  const isBusy = status === 'busy'
  const dateExpired = Boolean(availableDate) && availableDate < today
  const subjectKey = subject.trim().replace(/\s+/g, ' ').toLowerCase()
  const startPct = validWindow ? (toMinutes(availableFrom) / 1440) * 100 : 0
  const widthPct = validWindow
    ? ((toMinutes(availableTo) - toMinutes(availableFrom)) / 1440) * 100
    : 0

  return (
    <div className={styles.page}>
      <Navbar displayName={savedName} />

      <form onSubmit={handleSubmit}>
        <div className={styles.container}>
          <div className={styles.crumbs}>
            <Link href="/dashboard">Dashboard</Link> / Study Profile
          </div>

          <div className={styles.titleRow}>
            <h1 className={styles.title}>Your Study Profile</h1>
            <span className={`${styles.badge} ${isBusy ? styles.badgeBusy : styles.badgeAvailable}`}>
              <span className={styles.dot} />
              {isBusy ? 'Busy' : 'Available'}
            </span>
          </div>

          <div className={styles.grid}>
            <div>
              <h2 className={styles.sectionTitle}>Profile &amp; Study Preferences</h2>
              <div className={styles.card}>
                <div className={styles.profileTop}>
                  <div className={styles.avatar}>
                    {(displayName || email || '?').charAt(0).toUpperCase()}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <input
                      className={styles.nameInput}
                      type="text"
                      placeholder="Your name"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      required
                      maxLength={40}
                    />
                    <p className={styles.email}>{email}</p>
                  </div>
                </div>

                <div className={styles.block}>
                  <span className={styles.label}>Matching Availability</span>
                  <div className={styles.toggle}>
                    <button
                      type="button"
                      className={`${styles.toggleBtn} ${!isBusy ? styles.toggleActive : ''}`}
                      onClick={() => changeStatus('available')}
                    >
                      {!isBusy && <Check size={15} />} Available
                    </button>
                    <button
                      type="button"
                      className={`${styles.toggleBtn} ${isBusy ? styles.toggleActive : ''}`}
                      onClick={() => changeStatus('busy')}
                    >
                      Busy
                    </button>
                  </div>
                  <p className={styles.helper}>
                    Busy means you won&apos;t be matched with new partners. Existing matches stay.
                  </p>
                </div>

                <div className={styles.block}>
                  <label className={styles.label} htmlFor="subject">Target Study Subject</label>
                  <div className={styles.subjectBox}>
                    <div className={styles.subjectIcon}><Code2 size={20} /></div>
                    <input
                      id="subject"
                      className={styles.subjectInput}
                      type="text"
                      placeholder="e.g. DSA, DBMS"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      required
                      maxLength={40}
                    />
                  </div>
                  <div className={styles.chips}>
                    {SUGGESTIONS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        className={`${styles.chip} ${subjectKey === s.toLowerCase() ? styles.chipActive : ''}`}
                        onClick={() => setSubject(s)}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                  <p className={styles.helper}>
                    Capital letters don&apos;t matter. &quot;dsa&quot; and &quot;DSA&quot; match each other.
                  </p>
                </div>
              </div>
            </div>

            <div>
              <h2 className={styles.sectionTitle}>Availability &amp; Scheduling</h2>
              <div className={styles.card}>
                <h3 className={styles.cardTitle}>Availability Schedule</h3>

                <div className={styles.block}>
                  <div className={styles.cardHead}>
                    <label className={styles.label} htmlFor="date" style={{ margin: 0 }}>Available on</label>
                    {availableDate && <span className={styles.longDate}>{longDate(availableDate)}</span>}
                  </div>
                  <input
                    id="date"
                    className={styles.input}
                    type="date"
                    value={availableDate}
                    min={today}
                    onChange={(e) => setAvailableDate(e.target.value)}
                    required
                  />
                  {dateExpired && (
                    <p className={styles.warn}>
                      Your saved date has passed. Pick a new one so other students can find you.
                    </p>
                  )}
                </div>

                <div className={styles.block}>
                  <div className={styles.row2}>
                    <div>
                      <label className={styles.label} htmlFor="from">Available from</label>
                      <input
                        id="from"
                        className={styles.input}
                        type="time"
                        value={availableFrom}
                        onChange={(e) => setAvailableFrom(e.target.value)}
                        required
                      />
                    </div>
                    <div>
                      <label className={styles.label} htmlFor="to">Available to</label>
                      <input
                        id="to"
                        className={styles.input}
                        type="time"
                        value={availableTo}
                        onChange={(e) => setAvailableTo(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  {validWindow ? (
                    <p className={styles.summary}>
                      {durationText(availableFrom, availableTo)} · {sessionLabel(availableFrom, availableTo)}
                    </p>
                  ) : (
                    availableFrom &&
                    availableTo && <p className={styles.summary}>End time must be after start time.</p>
                  )}
                </div>

                {validWindow && (
                  <div className={styles.timeline}>
                    <span className={styles.timelineTag}>
                      Active window ({durationText(availableFrom, availableTo).replace(' total', '')})
                    </span>
                    <div className={styles.bar}>
                      <div
                        className={styles.segment}
                        style={{ left: `${startPct}%`, width: `${widthPct}%` }}
                      />
                    </div>
                    <div className={styles.ticks}>
                      {TICKS.map((t) => (
                        <span key={t}>{t}</span>
                      ))}
                    </div>
                  </div>
                )}

                <div className={styles.radar}>
                  <p className={styles.radarTitle}>
                    <span className={`${styles.pulse} ${radarState === 'ready' ? '' : styles.pulseOff}`} />
                    Live Peer Matching Radar
                  </p>
                  <p className={styles.radarText}>
                    {radarState === 'idle' &&
                      'Enter a subject, date and a valid time window to see how many students are available.'}
                    {radarState === 'loading' && 'Checking who is available...'}
                    {radarState === 'error' && 'Could not check availability right now.'}
                    {radarState === 'ready' &&
                      (count === 0
                        ? `No one else is available for ${subject.trim()} in this time slot yet.`
                        : `${count} ${count === 1 ? 'partner' : 'partners'} available for ${subject.trim()} during this time slot.`)}
                  </p>
                  <span className={styles.tag}>
                    <Check size={12} /> Matched by subject and time
                  </span>
                  {isBusy && radarState === 'ready' && (
                    <p className={styles.helper}>You&apos;re marked Busy, so you won&apos;t see new partners until you switch back.</p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {error && <div className={styles.errorBanner}>{error}</div>}
        </div>

        <div className={styles.footer}>
          {hasProfile && (
            <button type="button" className={styles.secondary} onClick={() => router.push('/dashboard')}>
              Cancel
            </button>
          )}
          <button type="submit" className={styles.primary} disabled={saving}>
            {saving ? 'Saving...' : 'Save & Find Partners'}
            {!saving && <ArrowRight size={16} />}
          </button>
        </div>
      </form>
    </div>
  )
}