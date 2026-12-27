import Link from 'next/link'
import { GraduationCap } from 'lucide-react'
import styles from '../legal.module.css'

export const metadata = { title: 'Privacy Policy | PeerPrep' }

export default function PrivacyPage() {
  return (
    <div className={styles.page}>
      <nav className={styles.nav}>
        <Link href="/" className={styles.brand}>
          <GraduationCap size={24} /> PeerPrep
        </Link>
        <div className={styles.navLinks}>
          <Link href="/login" className={styles.btn}>Log in</Link>
        </div>
      </nav>

      <main className={styles.doc}>
        <h1>Privacy Policy</h1>
        <p className={styles.updated}>Last updated: December 2026</p>

        <p>
          PeerPrep is a study partner matching app built as a student project. This page explains
          what information it collects, why, and what you can do about it.
        </p>

        <h2>Information we collect</h2>
        <ul>
          <li>
            <strong>From Google Sign-In:</strong> your email address and your name. We request only
            the basic email and profile permissions. We do not access your Gmail, Google Drive,
            contacts, calendar or any other Google data.
          </li>
          <li>
            <strong>What you enter:</strong> a display name, a study subject, an available date and
            time window, and an Available or Busy status.
          </li>
          <li>
            <strong>Activity in the app:</strong> connection requests you send or receive, your
            matches, and the chat messages you send.
          </li>
        </ul>

        <h2>How we use it</h2>
        <p>
          We use this information to sign you in, show you students who are studying the same subject
          at an overlapping time, let you send and accept requests, and let matched students chat. We
          do not sell your data and we do not use it for advertising.
        </p>

        <h2>Who can see what</h2>
        <ul>
          <li>
            Other students with the same subject and an overlapping time can see your display name,
            subject, date, time window and status.
          </li>
          <li>Your chat messages are visible only to you and the student you are matched with.</li>
          <li>Your email address is not shown to other users.</li>
        </ul>

        <h2>Where your data is stored</h2>
        <p>
          Your data is stored in a PostgreSQL database managed by Supabase. The app is hosted on
          Vercel and its API runs on Render. These providers process data on our behalf to run the
          service.
        </p>

        <h2>Cookies and local storage</h2>
        <p>
          PeerPrep stores a sign-in session in your browser so that you stay logged in. We do not use
          advertising or tracking cookies. Your light or dark mode preference is also saved in local
          storage on this device.
        </p>

        <h2>Keeping and deleting your data</h2>
        <p>
          We keep your data while your account is active. To have your profile, requests, matches and
          messages deleted, email the address below and we will remove them.
        </p>

        <h2>Security</h2>
        <p>
          Connections use HTTPS, and access to data is restricted by sign-in verification and
          database access rules. No online service is completely secure, so we cannot guarantee
          absolute security.
        </p>

        <h2>Children</h2>
        <p>PeerPrep is not directed at children under 13 and we do not knowingly collect their data.</p>

        <h2>Changes to this policy</h2>
        <p>If this policy changes, we will update this page and the date above.</p>

        <h2>Contact</h2>
        <p>
          Questions or deletion requests: <a href="mailto:learneransh24@gmail.com">learneransh24@gmail.com</a>
        </p>
      </main>

      <footer className={styles.footer}>
        <Link href="/">Home</Link>
        <span>PeerPrep, a student project</span>
      </footer>
    </div>
  )
}
