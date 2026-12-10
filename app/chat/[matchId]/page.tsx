'use client'
import { useParams } from 'next/navigation'
import ChatView from '@/components/ChatView'

export default function ChatPage() {
  const { matchId } = useParams<{ matchId: string }>()
  return <ChatView matchId={matchId} />
}