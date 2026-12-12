'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { GraduationCap, ShieldCheck, Users } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import styles from '@/app/auth.module.css'

function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}

export default function AuthView({ mode }: { mode: 'login' | 'signup' }) {
  const isSignup = mode === 'signup'
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const router = useRouter()

  // Already logged in then redirect to the dashboard
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) router.replace('/dashboard')
    })
  }, [router])

  const handleGoogle = async () => {
    setError('')
    setLoading(true)
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        queryParams: { prompt: 'select_account' },
      },
    })
    // On success the browser leaves for Google, so loading stays on
    if (error) {
      setError(error.message)
      setLoading(false)
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <div className={styles.left}>
          <div className={styles.topbar}>
            <div className={styles.brand}>
              <GraduationCap size={26} />
              PeerPrep
            </div>
            <div className={styles.topLink}>
              {isSignup ? (
                <>Already have an account? <Link href="/login">Log in</Link></>
              ) : (
                <>New here? <Link href="/signup">Sign up</Link></>
              )}
            </div>
          </div>

          <h1 className={styles.title}>{isSignup ? 'Create your account' : 'Welcome back'}</h1>
          <p className={styles.subtitle}>
            {isSignup ? 'Find your perfect study partner.' : 'Log in to find your study partner.'}
          </p>

          {error && <p className={styles.error}>{error}</p>}

          <button type="button" className={styles.google} onClick={handleGoogle} disabled={loading}>
            <GoogleLogo />
            {loading
              ? 'Redirecting to Google...'
              : isSignup
                ? 'Sign up with Google'
                : 'Continue with Google'}
          </button>

          <p className={styles.note}>
            PeerPrep is for Gmail accounts only (@gmail.com). Google confirms your address is real,
            so there is no password to remember.
          </p>

          <div className={styles.secure}>
            <ShieldCheck size={14} />
            Sign-in is verified by Google
          </div>
        </div>

        <div
          className={styles.right}
          style={{
            backgroundImage:
              "linear-gradient(rgba(15,23,42,0.55), rgba(15,23,42,0.7)), url('/study-bg.jpg')",
          }}
        >
          <h2 className={styles.rightTitle}>PeerPrep</h2>
          <p className={styles.tagline}>Find. Learn. Grow. Together.</p>
          <p className={styles.desc}>
            {isSignup
              ? 'Tell us your subject and when you are free. We match you with someone studying the same thing, then you chat and plan your session.'
              : 'Pick up where you left off. Check your requests and continue planning your study session.'}
          </p>
          <div className={styles.pill}>
            <Users size={16} />
            Matched by subject and time
          </div>
        </div>
      </div>
    </div>
  )
}