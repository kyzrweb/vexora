'use client'

import { useEffect, useRef, useState } from 'react'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { Room, RoomEvent, Track, type Participant } from 'livekit-client'
import {
  Mic, MicOff, Headphones, VolumeX, PhoneOff, Copy, Check, Send, Radio, Users,
} from 'lucide-react'
import { supabase } from '@/lib/supabase'

interface ChatMessage { id: string; user: string; text: string; time: string }
interface VoiceMember { identity: string; isSpeaking: boolean; isMuted: boolean }

export default function RoomPage() {
  const params = useParams<{ id: string }>()
  const searchParams = useSearchParams()
  const router = useRouter()

  const roomId = params?.id ?? 'vexora-lobby'
  const nickname = searchParams.get('user') || 'Pilota'

  const roomRef = useRef<Room | null>(null)
  const audioContainerRef = useRef<HTMLDivElement | null>(null)
  const chatChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null)

  const [connected, setConnected] = useState(false)
  const [micEnabled, setMicEnabled] = useState(true)
  const [deafened, setDeafened] = useState(false)
  const [copied, setCopied] = useState(false)
  const [members, setMembers] = useState<VoiceMember[]>([])
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [inputText, setInputText] = useState('')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const syncMembers = (room: Room) => {
    const list: VoiceMember[] = [{
      identity: room.localParticipant.identity || nickname,
      isSpeaking: room.localParticipant.isSpeaking,
      isMuted: !room.localParticipant.isMicrophoneEnabled,
    }]
    room.remoteParticipants.forEach((p: Participant) => {
      const micPub = p.getTrackPublication(Track.Source.Microphone)
      list.push({ identity: p.identity, isSpeaking: p.isSpeaking, isMuted: !micPub || micPub.isMuted })
    })
    setMembers(list)
  }

  useEffect(() => {
    let mounted = true
    const room = new Room({ adaptiveStream: true, dynacast: true })
    roomRef.current = room

    const chatChannel = supabase.channel(`vexora-chat-${roomId}`)
    chatChannel.on('broadcast', { event: 'message' }, ({ payload }) => {
      if (mounted) setMessages((prev) => [...prev, payload as ChatMessage])
    }).subscribe()
    chatChannelRef.current = chatChannel

    room.on(RoomEvent.TrackSubscribed, (track, _pub, participant) => {
      if (track.kind === Track.Kind.Audio && audioContainerRef.current) {
        const el = track.attach()
        el.dataset.participant = participant.identity
        el.autoplay = true
        el.muted = deafened
        audioContainerRef.current.appendChild(el)
      }
      syncMembers(room)
    })
    room.on(RoomEvent.TrackUnsubscribed, (track) => {
      track.detach().forEach((el) => el.remove())
      syncMembers(room)
    })

    const refresh = () => mounted && syncMembers(room)
    room.on(RoomEvent.ParticipantConnected, refresh)
    room.on(RoomEvent.ParticipantDisconnected, refresh)
    room.on(RoomEvent.ActiveSpeakersChanged, refresh)
    room.on(RoomEvent.TrackMuted, refresh)
    room.on(RoomEvent.TrackUnmuted, refresh)

    ;(async () => {
      try {
        const res = await fetch(`/api/livekit?room=${encodeURIComponent(roomId)}&username=${encodeURIComponent(nickname)}`)
        const data = await res.json()
        if (!res.ok || !data.token) throw new Error(data.error || 'Token LiveKit non valido')
        const wsUrl = process.env.NEXT_PUBLIC_LIVEKIT_URL
        if (!wsUrl) throw new Error('Manca NEXT_PUBLIC_LIVEKIT_URL')

        await room.connect(wsUrl, data.token)
        await room.localParticipant.setMicrophoneEnabled(true)
        if (!mounted) return
        setConnected(true)
        setMicEnabled(true)
        syncMembers(room)
      } catch (err: unknown) {
        if (mounted) setErrorMsg(err instanceof Error ? err.message : 'Errore di connessione')
      }
    })()

    return () => {
      mounted = false
      room.disconnect()
      supabase.removeChannel(chatChannel)
      if (audioContainerRef.current) audioContainerRef.current.innerHTML = ''
    }
  }, [roomId, nickname])

  useEffect(() => {
    audioContainerRef.current?.querySelectorAll('audio').forEach((el) => { el.muted = deafened })
  }, [deafened])

  const toggleMic = async () => {
    if (!roomRef.current) return
    const next = !micEnabled
    await roomRef.current.localParticipant.setMicrophoneEnabled(next)
    setMicEnabled(next)
    syncMembers(roomRef.current)
  }

  const toggleDeafen = () => {
    const next = !deafened
    setDeafened(next)
    if (next && micEnabled && roomRef.current) {
      roomRef.current.localParticipant.setMicrophoneEnabled(false)
      setMicEnabled(false)
      syncMembers(roomRef.current)
    }
  }

  const leaveRoom = async () => {
    await roomRef.current?.disconnect()
    router.push('/')
  }

  const copyInvite = async () => {
    await navigator.clipboard.writeText(`${window.location.origin}/room/${roomId}`)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    const clean = inputText.trim()
    if (!clean || !chatChannelRef.current) return
    const msg: ChatMessage = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      user: nickname,
      text: clean,
      time: new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }),
    }
    setMessages((prev) => [...prev, msg])
    setInputText('')
    await chatChannelRef.current.send({ type: 'broadcast', event: 'message', payload: msg })
  }

  return (
    <main className="relative min-h-screen w-full text-white overflow-hidden flex flex-col">
      <div className="absolute inset-0 bg-cover bg-center scale-105" style={{ backgroundImage: "url('/images/purple-white-glass.png')" }} />
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" />
      <div ref={audioContainerRef} className="hidden" />

      <header className="relative z-10 flex items-center justify-between px-6 py-4 border-b border-white/15 bg-white/5 backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-purple-500/30 border border-purple-300/40 flex items-center justify-center">
            <Radio className="h-5 w-5 text-purple-200" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold">Vexora</span>
              <span className="text-white/40">/</span>
              <span className="text-sm text-purple-200">{roomId}</span>
            </div>
            <p className="text-xs text-white/60">{connected ? 'Connesso in vocale' : 'Connessione...'}</p>
          </div>
        </div>
        <button onClick={copyInvite} className="flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 hover:bg-white/20 px-3.5 py-2 text-xs font-medium">
          {copied ? <><Check className="h-4 w-4 text-emerald-300" /> Copiato!</> : <><Copy className="h-4 w-4" /> Copia invito</>}
        </button>
      </header>

      <div className="relative z-10 flex-1 grid grid-cols-1 lg:grid-cols-3 gap-4 p-4 overflow-hidden">
        <section className="lg:col-span-2 rounded-3xl border border-white/15 bg-white/10 backdrop-blur-2xl p-5 flex flex-col justify-between overflow-y-auto">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-white/85 mb-4">
              <Users className="h-4 w-4 text-purple-300" /> In chiamata ({members.length})
            </div>
            {errorMsg && <div className="mb-4 rounded-2xl border border-red-400/40 bg-red-500/20 px-4 py-3 text-xs">{errorMsg}</div>}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {members.map((m) => (
                <div key={m.identity} className={`rounded-2xl border p-4 flex flex-col items-center gap-2 bg-black/25 ${m.isSpeaking ? 'border-emerald-400 ring-2 ring-emerald-400/50' : 'border-white/15'}`}>
                  <div className="h-14 w-14 rounded-full bg-purple-500/35 border border-white/25 flex items-center justify-center text-lg font-bold">{m.identity.slice(0, 2).toUpperCase()}</div>
                  <div className="text-sm font-medium truncate max-w-full">{m.identity}</div>
                  <div className="flex items-center gap-1 text-[11px] text-white/65">
                    {m.isMuted ? <><MicOff className="h-3.5 w-3.5 text-rose-300" /> Muto</> : <><Mic className="h-3.5 w-3.5 text-emerald-300" /> Attivo</>}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-white/10 flex items-center justify-center gap-3">
            <button onClick={toggleMic} className={`flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold border ${micEnabled ? 'bg-white/15 border-white/25' : 'bg-rose-500/80 border-rose-300/40'}`}>
              {micEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />} {micEnabled ? 'Mic ON' : 'Mic OFF'}
            </button>
            <button onClick={toggleDeafen} className={`flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold border ${deafened ? 'bg-amber-500/80 border-amber-300/40' : 'bg-white/15 border-white/25'}`}>
              {deafened ? <VolumeX className="h-4 w-4" /> : <Headphones className="h-4 w-4" />} {deafened ? 'Spento' : 'Cuffie ON'}
            </button>
            <button onClick={leaveRoom} className="flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold border border-rose-400/40 bg-rose-600/80">
              <PhoneOff className="h-4 w-4" /> Esci
            </button>
          </div>
        </section>

        <aside className="rounded-3xl border border-white/15 bg-white/10 backdrop-blur-2xl p-4 flex flex-col overflow-hidden">
          <h2 className="text-sm font-semibold text-white/85 mb-3">Chat di stanza</h2>
          <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
            {messages.length === 0 ? (
              <p className="text-xs text-white/45 text-center mt-10">Nessun messaggio ancora. 👋</p>
            ) : messages.map((m) => (
              <div key={m.id} className="rounded-2xl bg-black/30 border border-white/10 px-3.5 py-2.5">
                <div className="flex items-center justify-between text-[11px] text-white/55 mb-1">
                  <span className="font-semibold text-purple-200">{m.user}</span>
                  <span>{m.time}</span>
                </div>
                <p className="text-sm text-white/95 break-words">{m.text}</p>
              </div>
            ))}
          </div>
          <form onSubmit={sendMessage} className="mt-3 flex gap-2">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Scrivi in stanza..."
              className="flex-1 rounded-xl bg-black/35 border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-purple-400/60"
            />
            <button type="submit" className="rounded-xl bg-purple-500/85 hover:bg-purple-500 border border-purple-300/30 px-3.5 py-2.5" aria-label="Invia">
              <Send className="h-4 w-4" />
            </button>
          </form>
        </aside>
      </div>
    </main>
  )
}