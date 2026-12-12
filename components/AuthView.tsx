'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { GraduationCap, ShieldCheck, Users, Mail, Lock, Eye, EyeOff } from 'lucide-react'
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
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [passwordLoading, setPasswordLoading] = useState(false)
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
    setGoogleLoading(true)
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        queryParams: { prompt: 'select_account' },
      },
    })
    
    if (error) {
      setError(error.message)
      setGoogleLoading(false)
    }
  }

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setPasswordLoading(true)

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })

    setPasswordLoading(false)
    if (error) {
      setError(
        error.message.toLowerCase().includes('invalid login credentials')
          ? 'Wrong email or password. If you have not set a password yet, continue with Google and add one from your account page.'
          : error.message
      )
      return
    }
    router.replace('/dashboard')
  }

  const busy = googleLoading || passwordLoading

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

          <button type="button" className={styles.google} onClick={handleGoogle} disabled={busy}>
            <GoogleLogo />
            {googleLoading
              ? 'Redirecting to Google...'
              : isSignup
                ? 'Sign up with Google'
                : 'Continue with Google'}
          </button>

          {isSignup ? (
            <p className={styles.note}>
              PeerPrep is for Gmail accounts only (@gmail.com). Google confirms your address is real.
              After you sign in once, you can add a password in your account settings if you prefer
              not to use Google every time.
            </p>
          ) : (
            <>
              <div className={styles.divider}>or log in with email</div>

              <form onSubmit={handlePasswordLogin}>
                <label className={styles.label} htmlFor="email">Gmail address</label>
                <div className={styles.field}>
                  <Mail size={16} className={styles.iconLeft} />
                  <input
                    id="email"
                    type="email"
                    placeholder="name@gmail.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className={styles.input}
                  />
                </div>

                <label className={styles.label} htmlFor="password">Password</label>
                <div className={styles.field}>
                  <Lock size={16} className={styles.iconLeft} />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className={styles.input}
                  />
                  <button
                    type="button"
                    className={styles.iconRight}
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>

                <button type="submit" disabled={busy} className={styles.button}>
                  {passwordLoading ? 'Logging in...' : 'Log in'}
                </button>
              </form>

              <p className={styles.note}>
                New here? Sign up with Google first. Then you can add a password and use it here.
              </p>
            </>
          )}

          <div className={styles.secure}>
            <ShieldCheck size={14} />
            Accounts are verified through Google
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