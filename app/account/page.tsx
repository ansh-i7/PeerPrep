'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import Navbar from '@/components/Navbar'
import styles from './account.module.css'

export default function AccountPage() {
  const [ready, setReady] = useState(false)
  const [email, setEmail] = useState('')
  const [displayName, setDisplayName] = useState<string | undefined>(undefined)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const router = useRouter()

  useEffect(() => {
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push('/login')
        return
      }
      setEmail(user.email ?? '')

      const { data: profile } = await supabase
        .from('profiles')
        .select('display_name')
        .eq('id', user.id)
        .maybeSingle()
      if (profile) setDisplayName(profile.display_name)

      setReady(true)
    }
    init()
  }, [router])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (password.length < 8) {
      setError('Use at least 8 characters.')
      return
    }
    if (password !== confirm) {
      setError('The two passwords do not match.')
      return
    }

    setSaving(true)
    const { error } = await supabase.auth.updateUser({ password })
    setSaving(false)

    if (error) {
      setError(error.message)
      return
    }
    setPassword('')
    setConfirm('')
    setSuccess('Password saved. You can now log in with your Gmail address and this password.')
  }

  if (!ready) {
    return (
      <div className={styles.page}>
        <Navbar />
        <div className={styles.center}>Loading your account...</div>
      </div>
    )
  }

  return (
    <div className={styles.page}>
      <Navbar displayName={displayName} />

      <div className={styles.container}>
        <h1 className={styles.title}>Account</h1>
        <p className={styles.sub}>Manage how you log in to PeerPrep.</p>

        <div className={styles.card}>
          <h2 className={styles.cardTitle}>Sign-in details</h2>
          <p className={styles.cardText}>Your account was verified through Google.</p>
          <div className={styles.row}>
            <span className={styles.rowLabel}>Login email</span>
            <span className={styles.rowValue}>{email}</span>
          </div>
        </div>

        <div className={styles.card}>
          <h2 className={styles.cardTitle}>Set or change your password</h2>
          <p className={styles.cardText}>
            Add a password to log in with your Gmail address without going through Google. You can
            still use Google any time.
          </p>

          <form onSubmit={handleSave}>
            <label className={styles.label} htmlFor="password">New password</label>
            <input
              id="password"
              className={styles.input}
              type="password"
              placeholder="At least 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <label className={styles.label} htmlFor="confirm">Confirm password</label>
            <input
              id="confirm"
              className={styles.input}
              type="password"
              placeholder="Repeat the password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
            />

            {error && <p className={styles.error}>{error}</p>}
            {success && <p className={styles.success}>{success}</p>}

            <button type="submit" className={styles.primary} disabled={saving}>
              {saving ? 'Saving...' : 'Save password'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}