'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { GraduationCap } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import styles from './Navbar.module.css'

type Props = { displayName?: string; pendingCount?: number }

export default function Navbar({ displayName, pendingCount = 0 }: Props) {
  const pathname = usePathname()
  const router = useRouter()

  const logout = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }

  const links = [
    { href: '/dashboard', label: 'Home' },
    { href: '/match', label: 'Partners' },
    { href: '/requests', label: pendingCount > 0 ? `Requests (${pendingCount})` : 'Requests' },
    { href: '/chat', label: 'Chat' },
    { href: '/profile', label: 'Profile' },
  ]

  return (
    <nav className={styles.nav}>
      <Link href="/dashboard" className={styles.brand}>
        <GraduationCap size={24} />
        <span className={styles.brandText}>PeerPrep</span>
      </Link>
      <div className={styles.links}>
        {links.map((l) => {
          const active = pathname === l.href || pathname.startsWith(`${l.href}/`)
          return (
            <Link
              key={l.href}
              href={l.href}
              className={`${styles.link} ${active ? styles.linkActive : ''}`}
            >
              {l.label}
            </Link>
          )
        })}
        <button className={styles.link} onClick={logout}>Logout</button>
        <Link href="/account" className={styles.avatar} title="Account" aria-label="Account">
          {displayName ? displayName.charAt(0).toUpperCase() : '·'}
        </Link>
      </div>
    </nav>
  )
}