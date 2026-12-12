import Link from 'next/link'
import { GraduationCap } from 'lucide-react'
import styles from './legal.module.css'

export default function HomePage() {
  return (
    <div className={styles.page}>
      <nav className={styles.nav}>
        <Link href="/" className={styles.brand}>
          <GraduationCap size={24} /> PeerPrep
        </Link>
        <div className={styles.navLinks}>
          <Link href="/login" className={styles.btn}>Log in</Link>
          <Link href="/signup" className={`${styles.btn} ${styles.btnPrimary}`}>Sign up</Link>
        </div>
      </nav>

      <header className={styles.hero}>
        <h1 className={styles.heroTitle}>Find the right study partner</h1>
        <p className={styles.heroText}>
          PeerPrep matches students who are studying the same subject at the same time. Set your
          subject, pick a date and a time window, send a request, and chat once your partner accepts.
        </p>
        <div className={styles.heroActions}>
          <Link href="/signup" className={`${styles.btn} ${styles.btnPrimary}`}>Get started with Google</Link>
          <Link href="/login" className={styles.btn}>Log in</Link>
        </div>
      </header>

      <section className={styles.steps}>
        <div className={styles.step}>
          <h3>1. Set your availability</h3>
          <p>Choose your subject, a date and the hours you are free to study.</p>
        </div>
        <div className={styles.step}>
          <h3>2. Send a request</h3>
          <p>See everyone who is free for the same subject at an overlapping time and send a request.</p>
        </div>
        <div className={styles.step}>
          <h3>3. Chat and study</h3>
          <p>Once your partner accepts, chat to plan the session.</p>
        </div>
      </section>

      <section className={styles.about}>
        <p>
          PeerPrep uses Google Sign-In only to confirm that your Gmail address is real. We read your
          email address and name, and nothing else from your Google account. See the{' '}
          <Link href="/privacy">Privacy Policy</Link> for details.
        </p>
      </section>

      <footer className={styles.footer}>
        <Link href="/privacy">Privacy Policy</Link>
        <span>PeerPrep, a student project</span>
      </footer>
    </div>
  )
}