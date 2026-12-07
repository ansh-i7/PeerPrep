'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'

type Status = 'available' | 'busy'

export default function ProfilePage() {
  const [displayName, setDisplayName] = useState('')
  const [subject, setSubject] = useState('')
  const [availableDate, setAvailableDate] = useState('')
  const [availableFrom, setAvailableFrom] = useState('')
  const [availableTo, setAvailableTo] = useState('')
  const [status, setStatus] = useState<Status>('available')
  const [hasProfile, setHasProfile] = useState(false)
  const [error, setError] = useState('')
  const [userId, setUserId] = useState<string | null>(null)
  const router = useRouter()

  const today = new Date().toLocaleDateString('en-CA')

  useEffect(() => {
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push('/login')
        return
      }
      setUserId(user.id)

      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle()

      if (profile) {
        setHasProfile(true)
        setDisplayName(profile.display_name)
        setSubject(profile.subject)
        setAvailableDate(profile.available_date)
        setAvailableFrom(profile.available_from.slice(0, 5))
        setAvailableTo(profile.available_to.slice(0, 5))
        setStatus(profile.status)
      }
    }
    init()
  }, [router])

  const changeStatus = async (next: Status) => {
    const previous = status
    setStatus(next)
    // First-time users: status is saved together with the form
    if (!hasProfile || !userId) return

    const { error } = await supabase
      .from('profiles')
      .update({ status: next })
      .eq('id', userId)

    if (error) {
      setError(error.message)
      setStatus(previous)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!userId) return

    if (availableTo <= availableFrom) {
      setError('End time must be after start time')
      return
    }

    const { error } = await supabase.from('profiles').upsert({
      id: userId,
      display_name: displayName,
      subject,
      available_date: availableDate,
      available_from: availableFrom,
      available_to: availableTo,
      status,
    })

    if (error) {
      setError(error.message)
      return
    }

    router.push('/match')
  }

  const isBusy = status === 'busy'

  return (
    <div style={{ maxWidth: 400, margin: '60px auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <h1 style={{ margin: 0 }}>Your Study Profile</h1>
        <span
          style={{
            padding: '4px 12px',
            borderRadius: 999,
            fontSize: 13,
            fontWeight: 600,
            background: isBusy ? '#fee2e2' : '#dcfce7',
            color: isBusy ? '#991b1b' : '#166534',
          }}
        >
          {isBusy ? 'Busy' : 'Available'}
        </span>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {(['available', 'busy'] as Status[]).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => changeStatus(s)}
            style={{
              flex: 1,
              padding: '8px 0',
              borderRadius: 8,
              border: '1px solid #ccc',
              cursor: 'pointer',
              background: status === s ? '#111' : '#fff',
              color: status === s ? '#fff' : '#111',
              textTransform: 'capitalize',
            }}
          >
            {s}
          </button>
        ))}
      </div>
      <p style={{ fontSize: 12, color: '#666', margin: '0 0 16px' }}>
        Busy means you won't be matched with new partners. Existing matches stay.
      </p>

      <form onSubmit={handleSubmit}>
        <input
          type="text"
          placeholder="Your name"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          required
          style={{ display: 'block', width: '100%', marginBottom: 10, padding: 8 }}
        />
        <input
          type="text"
          placeholder="Subject (e.g. DSA, DBMS)"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          required
          style={{ display: 'block', width: '100%', marginBottom: 10, padding: 8 }}
        />
        <label>Available on</label>
        <input
          type="date"
          value={availableDate}
          min={today}
          onChange={(e) => setAvailableDate(e.target.value)}
          required
          style={{ display: 'block', width: '100%', marginBottom: 10, padding: 8 }}
        />
        <label>Available from</label>
        <input
          type="time"
          value={availableFrom}
          onChange={(e) => setAvailableFrom(e.target.value)}
          required
          style={{ display: 'block', width: '100%', marginBottom: 10, padding: 8 }}
        />
        <label>Available to</label>
        <input
          type="time"
          value={availableTo}
          onChange={(e) => setAvailableTo(e.target.value)}
          required
          style={{ display: 'block', width: '100%', marginBottom: 10, padding: 8 }}
        />
        {error && <p style={{ color: 'red' }}>{error}</p>}
        <button type="submit" style={{ padding: '8px 16px' }}>
          {isBusy ? 'Save profile' : 'Save & Find Partners'}
        </button>
      </form>
    </div>
  )
}