'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'

export default function AuthCallbackPage() {
  const router = useRouter()
  const [error, setError] = useState('')

  useEffect(() => {
    const query = new URLSearchParams(window.location.search)
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''))
    const failed = query.get('error') || hash.get('error')

    if (failed) {
      setError('Sign-in failed or was cancelled. Only Gmail accounts (@gmail.com) can use PeerPrep.')
      return
    }

    const finish = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (session) router.replace('/dashboard')
      else setError('Sign-in could not be completed. Please try again.')
    }
    finish()
  }, [router])

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
        background: 'var(--page-bg)',
        color: 'var(--text)',
        fontSize: 14,
      }}
    >
      {error ? (
        <div style={{ textAlign: 'center', maxWidth: 360 }}>
          <p style={{ color: 'var(--error-text)' }}>{error}</p>
          <Link href="/login" style={{ color: 'var(--text)', fontWeight: 600 }}>Back to login</Link>
        </div>
      ) : (
        'Signing you in...'
      )}
    </div>
  )
}
