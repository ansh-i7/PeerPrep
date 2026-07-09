'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'

export default function SignupPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    const { error } = await supabase.auth.signUp({ email, password })
    setLoading(false)
    if (error) {
      setError(error.message)
      return
    }
    router.push('/login')
  }

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: '#fafafa',
      padding: 16,
    }}>
      <div style={{
        width: '100%',
        maxWidth: 360,
        background: '#fff',
        borderRadius: 12,
        border: '1px solid #e5e5e5',
        padding: '2rem 1.75rem',
      }}>
        <h1 style={{ fontSize: 18, fontWeight: 500, margin: '0 0 4px', color: '#111' }}>
          Create account
        </h1>
        <p style={{ fontSize: 13, color: '#666', margin: '0 0 24px' }}>
          Find your study partner
        </p>

        <form onSubmit={handleSignup}>
          <input
            type="email"
            placeholder="name@college.edu"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            style={inputStyle}
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            style={{ ...inputStyle, marginBottom: 16 }}
          />

          {error && (
            <p style={{ fontSize: 13, color: '#d33', margin: '0 0 12px' }}>{error}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%',
              padding: '10px 0',
              background: loading ? '#555' : '#111',
              color: '#fff',
              border: 'none',
              borderRadius: 8,
              fontSize: 14,
              fontWeight: 500,
              cursor: loading ? 'default' : 'pointer',
            }}
          >
            {loading ? 'Creating account...' : 'Sign up'}
          </button>
        </form>

        <p style={{ fontSize: 13, color: '#666', textAlign: 'center', margin: '20px 0 0' }}>
          Already have an account?{' '}
          <a href="/login" style={{ color: '#111', fontWeight: 500 }}>
            Log in
          </a>
        </p>
      </div>
    </div>
  )
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 12px',
  marginBottom: 8,
  border: '1px solid #ddd',
  borderRadius: 8,
  fontSize: 14,
  outline: 'none',
  boxSizing: 'border-box',
  color: '#111',
  background: '#fff',
}