'use client'
import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Search, Send, MessageCircle, Check, CheckCheck } from 'lucide-react'
import { io } from 'socket.io-client'
import { supabase } from '@/lib/supabase'
import { apiFetch } from '@/lib/api'
import Navbar from '@/components/Navbar'
import Avatar from '@/components/Avatar'
import styles from './ChatView.module.css'

type Profile = {
  id: string
  display_name: string
  subject: string
  status: 'available' | 'busy'
  available_date: string
  available_from: string
  available_to: string
}

type LastMessage = { content: string; sender_id: string; created_at: string }

type Conversation = {
  match: { id: string; created_at: string }
  partner: Profile | null
  active: boolean
  last_message: LastMessage | null
}

type Message = {
  id: string
  match_id: string
  sender_id: string
  content: string
  created_at: string
}

// Postgres "timestamp" values arrive without a timezone, and ours are UTC
const asDate = (s: string) => new Date(/(Z|[+-]\d\d:?\d\d)$/.test(s) ? s : `${s}Z`)
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString()
const yesterday = () => {
  const d = new Date()
  d.setDate(d.getDate() - 1)
  return d
}

const clock = (s: string) =>
  asDate(s).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })

const dayLabel = (s: string) => {
  const d = asDate(s)
  if (sameDay(d, new Date())) return 'Today'
  if (sameDay(d, yesterday())) return 'Yesterday'
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

const listTime = (s: string) => {
  const d = asDate(s)
  if (sameDay(d, new Date())) return clock(s)
  if (sameDay(d, yesterday())) return 'Yesterday'
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

const formatTime = (t: string) => t.slice(0, 5)
const shortDate = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
const longDate = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

// The time both people are free
const overlap = (a: Profile, b: Profile) => ({
  from: a.available_from > b.available_from ? a.available_from : b.available_from,
  to: a.available_to < b.available_to ? a.available_to : b.available_to,
})

export default function ChatView({ matchId }: { matchId?: string }) {
  const router = useRouter()

  const [userId, setUserId] = useState<string | null>(null)
  const [me, setMe] = useState<Profile | null>(null)
  const [pendingRequests, setPendingRequests] = useState(0)
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [listLoading, setListLoading] = useState(true)
  const [listError, setListError] = useState('')
  const [search, setSearch] = useState('')

  const [messages, setMessages] = useState<Message[]>([])
  const [messagesLoading, setMessagesLoading] = useState(false)
  const [messagesError, setMessagesError] = useState('')
  const [input, setInput] = useState('')
  const [sendError, setSendError] = useState('')
  const [showDetails, setShowDetails] = useState(false)
  const [partnerReadAt, setPartnerReadAt] = useState<string | null>(null)

  const lastTimestamp = useRef<string | null>(null)
  const lastMarked = useRef<string | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const stick = useRef(true)

  const loadConversations = useCallback(
    async () => {
      try {
        const res = await apiFetch('/conversations')
        if (res.status === 404) {
          router.push('/profile') // no profile yet
          return
        }
        const data = await res.json()
        if (!res.ok) {
          setListError(data.error || 'Something went wrong')
          return
        }
        setListError('')
        setMe(data.profile)
        setPendingRequests(data.pendingRequests)
        setConversations(data.conversations)
      } catch {
        setListError('Could not reach the server. Try again in a moment.')
      } finally {
        setListLoading(false)
      }
    },
    [router]
  )

  // Load the conversation list, and refresh it every 20 seconds
  useEffect(() => {
    let cancelled = false
    let timer: ReturnType<typeof setInterval> | undefined

    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      const user = session?.user
      if (!user) {
        router.push('/login')
        return
      }
      if (cancelled) return
      setUserId(user.id)
      await loadConversations()
      if (cancelled) return
      timer = setInterval(() => loadConversations(), 20000)
    }
    init()

    return () => {
      cancelled = true
      if (timer) clearInterval(timer)
    }
  }, [router, loadConversations])

  const current = conversations.find((c) => c.match.id === matchId)
  const hasCurrent = Boolean(current)

  // Reset the little bits of UI state when switching conversations
  useEffect(() => {
    setShowDetails(false)
    setSendError('')
    setInput('')
    setPartnerReadAt(null)
    lastMarked.current = null
    stick.current = true
  }, [matchId])

  // Load history over HTTP and receive live message/read events over Socket.IO.
  useEffect(() => {
    if (!userId || !matchId) return

    let cancelled = false
    lastTimestamp.current = null
    setMessages([])
    setMessagesError('')
    setMessagesLoading(true)

    const fetchMessages = async (first: boolean, fullHistory = false) => {
      try {
        const since = fullHistory ? null : lastTimestamp.current
        const path = since
          ? `/messages/${matchId}?since=${encodeURIComponent(since)}`
          : `/messages/${matchId}`

        const res = await apiFetch(path)
        if (!res.ok) {
          if (first && !cancelled) setMessagesError('Could not load messages')
          return
        }
        const data = await res.json()
        if (cancelled) return

        // The partner's read pointer only ever moves forward
        const readAt: string | null = data.partner_last_read_at ?? null
        if (readAt) {
          setPartnerReadAt((prev) =>
            !prev || asDate(readAt).getTime() > asDate(prev).getTime() ? readAt : prev
          )
        }

        const incoming: Message[] = data.messages ?? []
        if (incoming.length > 0) {
          const newest = incoming[incoming.length - 1].created_at
          if (!lastTimestamp.current || asDate(newest).getTime() > asDate(lastTimestamp.current).getTime()) {
            lastTimestamp.current = newest
          }
          setMessages((prev) => {
            const known = new Set(prev.map((m) => m.id))
            const fresh = incoming.filter((m) => !known.has(m.id))
            return fresh.length ? [...prev, ...fresh] : prev
          })
        }
      } catch {
        if (first && !cancelled) setMessagesError('Could not load messages')
      } finally {
        if (first && !cancelled) setMessagesLoading(false)
      }
    }

    void fetchMessages(true)

    const socket = io(process.env.NEXT_PUBLIC_API_URL!, {
      autoConnect: false,
      auth: (callback) => {
        void supabase.auth.getSession().then(({ data: { session } }) => {
          callback({ token: session?.access_token ?? '' })
        }).catch(() => callback({ token: '' }))
      },
    })

    const onConnect = () => {
      socket.emit(
        'conversation:join',
        { matchId },
        (result: { ok: boolean; error?: string }) => {
          if (!result.ok) {
            if (!cancelled) setMessagesError(result.error ?? 'Could not join conversation')
            return
          }
          // Re-fetch after every connection so messages sent while offline are recovered.
          void fetchMessages(false, true)
        }
      )
    }

    const onMessage = (payload: { message: Message }) => {
      const message = payload.message
      if (message.match_id !== matchId) return
      if (!lastTimestamp.current || asDate(message.created_at).getTime() > asDate(lastTimestamp.current).getTime()) {
        lastTimestamp.current = message.created_at
      }
      setMessages((prev) =>
        prev.some((known) => known.id === message.id) ? prev : [...prev, message]
      )
    }

    const onRead = (payload: { matchId: string; userId: string; readAt: string }) => {
      if (payload.matchId !== matchId || payload.userId === userId) return
      setPartnerReadAt((prev) =>
        !prev || asDate(payload.readAt).getTime() > asDate(prev).getTime() ? payload.readAt : prev
      )
    }

    socket.on('connect', onConnect)
    socket.on('message:created', onMessage)
    socket.on('conversation:read', onRead)
    socket.connect()

    return () => {
      cancelled = true
      socket.emit('conversation:leave', { matchId })
      socket.disconnect()
    }
  }, [userId, matchId])

  // Tell the server these messages were read, but only while the tab is visible
  useEffect(() => {
    if (!userId || !matchId || !hasCurrent) return

    const newestFromPartner = [...messages].reverse().find((m) => m.sender_id !== userId)
    if (!newestFromPartner) return

    const mark = () => {
      if (document.visibilityState !== 'visible') return
      if (lastMarked.current === newestFromPartner.id) return
      lastMarked.current = newestFromPartner.id

      apiFetch(`/messages/${matchId}/read`, { method: 'POST' })
        .then((res) => {
          if (!res.ok) lastMarked.current = null // try again next time
        })
        .catch(() => {
          lastMarked.current = null
        })
    }

    mark()
    document.addEventListener('visibilitychange', mark)
    return () => document.removeEventListener('visibilitychange', mark)
  }, [messages, userId, matchId, hasCurrent])

  // Keep the view pinned to the newest message (unless the user scrolled up to read)
  useEffect(() => {
    const el = listRef.current
    if (!el) return
    const last = messages[messages.length - 1]
    if (stick.current || last?.sender_id === userId) {
      el.scrollTop = el.scrollHeight
    }
  }, [messages, userId])

  const onScroll = () => {
    const el = listRef.current
    if (!el) return
    stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120
  }

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!input.trim() || !userId || !matchId) return

    const content = input.trim()
    setInput('')
    setSendError('')

    // Optimistic render
    const tempId = `temp-${Date.now()}`
    const temp: Message = {
      id: tempId,
      match_id: matchId,
      sender_id: userId,
      content,
      created_at: new Date().toISOString(),
    }
    setMessages((prev) => [...prev, temp])

    try {
      const res = await apiFetch('/messages', {
        method: 'POST',
        body: JSON.stringify({ match_id: matchId, content }),
      })

      let data: any = null
      try {
        data = await res.json()
      } catch {}

      if (!res.ok || !data?.message) {
        throw new Error(data?.error || `Send failed (status ${res.status})`)
      }

      // Swap the temporary bubble for the saved message, without duplicating it
      const saved: Message = data.message
      setMessages((prev) => {
        const rest = prev.filter((m) => m.id !== tempId)
        return rest.some((m) => m.id === saved.id) ? rest : [...rest, saved]
      })
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId))
      setInput(content)
      setSendError(err instanceof Error ? err.message : 'Failed to send message')
    }
  }

  // Sidebar: show the open chat's newest message instantly, newest activity first
  const sidebarList = useMemo(() => {
    const lastMsg = messages[messages.length - 1]
    const key = (c: Conversation) =>
      asDate(c.last_message?.created_at ?? c.match.created_at).getTime()

    return conversations
      .map((c) =>
        c.match.id === matchId && lastMsg
          ? {
              ...c,
              last_message: {
                content: lastMsg.content,
                sender_id: lastMsg.sender_id,
                created_at: lastMsg.created_at,
              },
            }
          : c
      )
      .sort((a, b) => key(b) - key(a))
  }, [conversations, messages, matchId])

  const q = search.trim().toLowerCase()
  const filtered = sidebarList.filter(
    (c) =>
      !q ||
      (c.partner?.display_name ?? '').toLowerCase().includes(q) ||
      (c.partner?.subject ?? '').toLowerCase().includes(q)
  )

  // message list with date dividers and read ticks
  const items: React.ReactNode[] = []
  let lastDay = ''
  for (const m of messages) {
    const label = dayLabel(m.created_at)
    if (label !== lastDay) {
      items.push(
        <div key={`day-${label}-${m.id}`} className={styles.day}>
          {label}
        </div>
      )
      lastDay = label
    }
    const mine = m.sender_id === userId
    const sending = m.id.startsWith('temp-')
    const seen =
      mine &&
      !sending &&
      partnerReadAt !== null &&
      asDate(m.created_at).getTime() <= asDate(partnerReadAt).getTime()

    items.push(
      <div key={m.id} className={`${styles.msgRow} ${mine ? styles.mine : styles.theirs}`}>
        <div className={`${styles.bubble} ${mine ? styles.bubbleMine : styles.bubbleTheirs}`}>
          {m.content}
        </div>
        <span className={styles.timeRow}>
          <span className={styles.time}>{clock(m.created_at)}</span>
          {mine && !sending &&
            (seen ? (
              <span className={styles.tickSeen} title="Seen" aria-label="Seen">
                <CheckCheck size={14} />
              </span>
            ) : (
              <span className={styles.tickSent} title="Sent" aria-label="Sent">
                <Check size={14} />
              </span>
            ))}
        </span>
      </div>
    )
  }

  const today = new Date().toLocaleDateString('en-CA')
  const partner = current?.partner ?? null
  const partnerName = partner?.display_name ?? 'Unknown user'
  const windowChip =
    current && partner && me && current.active
      ? (() => {
          const w = overlap(me, partner)
          const day = partner.available_date === today ? 'Today' : shortDate(partner.available_date)
          return `${day} • ${formatTime(w.from)} – ${formatTime(w.to)}`
        })()
      : null

  return (
    <div className={styles.page}>
      <Navbar displayName={me?.display_name} pendingCount={pendingRequests} />

      <div className={styles.wrap}>
        <div className={styles.shell} data-open={Boolean(matchId)}>
          <aside className={styles.side}>
            <div className={styles.sideHead}>
              <h1 className={styles.sideTitle}>Study Chat</h1>
              <span className={styles.count}>{conversations.length}</span>
            </div>

            <div className={styles.searchBox}>
              <Search size={15} className={styles.searchIcon} />
              <input
                className={styles.search}
                placeholder="Search partners..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {listError && <p className={styles.sideError}>{listError}</p>}

            <div className={styles.convList}>
              {listLoading ? (
                <div className={styles.loadingList} aria-label="Loading conversations">
                  {Array.from({ length: 5 }, (_, index) => (
                    <div className={styles.loadingConversation} key={index}>
                      <span className={styles.skeletonAvatar} />
                      <div className={styles.loadingConversationBody}>
                        <span className={`${styles.skeletonLine} ${styles.skeletonName}`} />
                        <span className={`${styles.skeletonLine} ${styles.skeletonPreview}`} />
                      </div>
                    </div>
                  ))}
                </div>
              ) : conversations.length === 0 ? (
                <p className={styles.sideEmpty}>
                  No conversations yet. Once a request is accepted, your chat appears here.
                </p>
              ) : filtered.length === 0 ? (
                <p className={styles.sideEmpty}>No partners match &quot;{search}&quot;.</p>
              ) : (
                filtered.map((c) => {
                  const name = c.partner?.display_name ?? 'Unknown user'
                  const lm = c.last_message
                  return (
                    <Link
                      key={c.match.id}
                      href={`/chat/${c.match.id}`}
                      className={`${styles.conv} ${c.match.id === matchId ? styles.convActive : ''}`}
                    >
                      <Avatar name={name} size={42} />
                      <div className={styles.convBody}>
                        <div className={styles.convTop}>
                          <span className={styles.convName}>
                            <span className={styles.convNameText}>{name}</span>
                            {c.partner && <span className={styles.subject}>{c.partner.subject}</span>}
                          </span>
                          <span className={styles.convTime}>
                            {listTime(lm?.created_at ?? c.match.created_at)}
                          </span>
                        </div>
                        <p className={styles.preview}>
                          {lm
                            ? `${lm.sender_id === userId ? 'You: ' : ''}${lm.content}`
                            : 'No messages yet'}
                        </p>
                      </div>
                    </Link>
                  )
                })
              )}
            </div>
          </aside>

          <section className={styles.main}>
            {listLoading ? (
              <div className={styles.state} aria-live="polite">
                <p className={styles.stateTitle}>Loading your chats</p>
                <p className={styles.stateText}>Your conversations will appear here in a moment.</p>
              </div>
            ) : !matchId ? (
              <div className={styles.state}>
                <div className={styles.stateIcon}><MessageCircle size={24} /></div>
                {conversations.length === 0 ? (
                  <>
                    <p className={styles.stateTitle}>No conversations yet</p>
                    <p className={styles.stateText}>
                      Send a request to a study partner. When they accept, you can chat here.
                    </p>
                    <button className={styles.primary} onClick={() => router.push('/match')}>
                      Find a partner
                    </button>
                  </>
                ) : (
                  <>
                    <p className={styles.stateTitle}>Select a conversation</p>
                    <p className={styles.stateText}>Pick a study partner from the list to start chatting.</p>
                  </>
                )}
              </div>
            ) : !current ? (
              <div className={styles.state}>
                <div className={styles.stateIcon}><MessageCircle size={24} /></div>
                <p className={styles.stateTitle}>Conversation not found</p>
                <p className={styles.stateText}>
                  This chat isn&apos;t in your list. It may belong to another account, or it has been replaced by a newer match.
                </p>
                <Link href="/chat" className={styles.primary}>Back to chats</Link>
              </div>
            ) : (
              <>
                <div className={styles.head}>
                  <div className={styles.headLeft}>
                    <Link href="/chat" className={styles.backBtn} aria-label="Back to chats">
                      <ArrowLeft size={18} />
                    </Link>
                    <Avatar name={partnerName} size={42} />
                    <div>
                      <p className={styles.headName}>{partnerName}</p>
                      <p className={styles.headSub}>
                        {partner ? `${partner.subject} study partner` : 'Study partner'}
                      </p>
                    </div>
                  </div>
                  <div className={styles.headRight}>
                    {windowChip ? (
                      <span className={styles.chipInfo}>{windowChip}</span>
                    ) : (
                      <span className={`${styles.chipInfo} ${styles.chipWarn}`}>Schedules no longer overlap</span>
                    )}
                    {partner && (
                      <button className={styles.ghost} onClick={() => setShowDetails((s) => !s)}>
                        View Profile
                      </button>
                    )}
                  </div>
                </div>

                {showDetails && partner && (
                  <div className={styles.details}>
                    <div className={styles.detailsRow}>
                      <span className={styles.detailsLabel}>Subject</span>
                      <span className={styles.detailsValue}>{partner.subject}</span>
                    </div>
                    <div className={styles.detailsRow}>
                      <span className={styles.detailsLabel}>Date</span>
                      <span className={styles.detailsValue}>{longDate(partner.available_date)}</span>
                    </div>
                    <div className={styles.detailsRow}>
                      <span className={styles.detailsLabel}>Time</span>
                      <span className={styles.detailsValue}>
                        {formatTime(partner.available_from)} – {formatTime(partner.available_to)}
                      </span>
                    </div>
                    <div className={styles.detailsRow}>
                      <span className={styles.detailsLabel}>Status</span>
                      <span className={partner.status === 'busy' ? styles.badgeBusy : styles.badgeAvailable}>
                        {partner.status === 'busy' ? 'Busy' : 'Available'}
                      </span>
                    </div>
                    <div className={styles.detailsRow}>
                      <span className={styles.detailsLabel}>Connected</span>
                      <span className={styles.detailsValue}>
                        {asDate(current.match.created_at).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                        })}
                      </span>
                    </div>
                  </div>
                )}

                <div className={styles.messages} ref={listRef} onScroll={onScroll}>
                  {messagesLoading ? (
                    <div className={styles.state}>Loading messages...</div>
                  ) : messagesError ? (
                    <div className={styles.state}>{messagesError}</div>
                  ) : messages.length === 0 ? (
                    <div className={styles.state}>
                      <p className={styles.stateTitle}>No messages yet</p>
                      <p className={styles.stateText}>Say hi to {partnerName} and plan your session.</p>
                    </div>
                  ) : (
                    items
                  )}
                </div>

                <div className={styles.composerWrap}>
                  {sendError && <p className={styles.sendError}>{sendError}</p>}
                  <form className={styles.composer} onSubmit={handleSend}>
                    <input
                      className={styles.composerInput}
                      type="text"
                      placeholder="Type a message..."
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      maxLength={1000}
                    />
                    <button type="submit" className={styles.send} disabled={!input.trim()}>
                      <Send size={15} /> Send
                    </button>
                  </form>
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
