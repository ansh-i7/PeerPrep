'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { GraduationCap, Mail, Lock, Eye, EyeOff, ShieldCheck, Users } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import styles from '../auth.module.css'

export default function SignupPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setMessage('')
    setLoading(true)
    const { data, error } = await supabase.auth.signUp({ email, password })
    setLoading(false)
    if (error) {
      setError(error.message)
      return
    }
    // If email confirmation is on in Supabase, there is no session yet
    if (!data.session) {
      setMessage('Account created. Check your inbox to confirm your email, then log in.')
      return
    }
    router.push('/login')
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
              Already have an account? <Link href="/login">Log in</Link>
            </div>
          </div>

          <h1 className={styles.title}>Create your account</h1>
          <p className={styles.subtitle}>Find your perfect study partner.</p>

          <form onSubmit={handleSignup}>
            <label className={styles.label} htmlFor="email">Email address</label>
            <div className={styles.field}>
              <Mail size={16} className={styles.iconLeft} />
              <input
                id="email"
                type="email"
                placeholder="name@college.edu"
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
                placeholder="Create a password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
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

            {error && <p className={styles.error}>{error}</p>}
            {message && <p className={styles.success}>{message}</p>}

            <button type="submit" disabled={loading} className={styles.button}>
              {loading ? 'Creating account...' : 'Create account'}
            </button>
          </form>

          <div className={styles.secure}>
            <ShieldCheck size={14} />
            Secured with Supabase Auth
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
            Tell us your subject and when you are free. We match you with someone studying
            the same thing, then you chat and plan your session.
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

//password toggle added