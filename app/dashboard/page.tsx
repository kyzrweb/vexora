'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, KeyRound, Users, UserCheck, LogOut, Settings, Globe, Lock } from 'lucide-react'
import { supabase } from '@/lib/supabase'

interface Profile { id: string; username: string; status: string | null; avatar_url: string | null }
interface RoomRow { id: string; code: string; name: string; is_public: boolean }
interface FriendshipRow { id: string; requester_id: string; addressee_id: string; status: string }

export default function DashboardPage() {
  const router = useRouter()
  const [me, setMe] = useState<Profile | null>(null)
  const [publicRooms, setPublicRooms] = useState<RoomRow[]>([])
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [friendships, setFriendships] = useState<FriendshipRow[]>([])

  const [joinCode, setJoinCode] = useState('')
  const [newRoomName, setNewRoomName] = useState('')
  const [isPublic, setIsPublic] = useState(true)
  const [friendQuery, setFriendQuery] = useState('')
  const [feedback, setFeedback] = useState<string | null>(null)

  const loadAll = async () => {
    const { data: { session } } = await supabase.auth.getSession()
    const user = session?.user

    if (!user) {
      if (typeof window !== 'undefined' && window.location.hash.includes('access_token')) {
        return
      }
      router.replace('/login')
      return
    }

    const [{ data: profs }, { data: rooms }, { data: friends }] = await Promise.all([
      supabase.from('profiles').select('id, username, status, avatar_url'),
      supabase.from('rooms').select('id, code, name, is_public').eq('is_public', true).order('created_at', { ascending: false }),
      supabase.from('friendships').select('*').or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`),
    ])

    const list = profs ?? []
    setProfiles(list)
    setMe(list.find((p) => p.id === user.id) ?? { id: user.id, username: user.email ?? 'utente', status: 'Online', avatar_url: null })
    setPublicRooms(rooms ?? [])
    setFriendships(friends ?? [])
  }

  useEffect(() => {
    loadAll()

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session) {
        loadAll()
      } else if (event === 'SIGNED_OUT') {
        router.replace('/login')
      }
    })

    return () => subscription.unsubscribe()
  }, [router])

  const createRoom = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!me || !newRoomName.trim()) return
    const code = Math.random().toString(36).slice(2, 8).toUpperCase()
    const { error } = await supabase.from('rooms').insert({
      code,
      name: newRoomName.trim(),
      is_public: isPublic,
      owner_id: me.id,
    })
    if (error) { setFeedback(error.message); return }
    setNewRoomName('')
    router.push(`/room/${code}?user=${encodeURIComponent(me.username)}`)
  }

  const joinByCode = (e: React.FormEvent) => {
    e.preventDefault()
    if (!joinCode.trim() || !me) return
    router.push(`/room/${joinCode.trim().toUpperCase()}?user=${encodeURIComponent(me.username)}`)
  }

  const sendFriendRequest = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!me || !friendQuery.trim()) return
    const target = profiles.find((p) => p.username.toLowerCase() === friendQuery.trim().toLowerCase())
    if (!target) { setFeedback('Username non trovato'); return }
    if (target.id === me.id) { setFeedback('Non puoi aggiungere te stesso'); return }

    const { error } = await supabase.from('friendships').insert({
      requester_id: me.id,
      addressee_id: target.id,
      status: 'pending',
    })
    setFeedback(error ? error.message : `Richiesta inviata a ${target.username}!`)
    setFriendQuery('')
    loadAll()
  }

  const acceptRequest = async (id: string) => {
    await supabase.from('friendships').update({ status: 'accepted' }).eq('id', id)
    loadAll()
  }

  const profileMap = new Map(profiles.map((p) => [p.id, p]))
  const acceptedFriends = friendships
    .filter((f) => f.status === 'accepted')
    .map((f) => profileMap.get(f.requester_id === me?.id ? f.addressee_id : f.requester_id))
    .filter(Boolean) as Profile[]

  const incomingRequests = friendships.filter((f) => f.status === 'pending' && f.addressee_id === me?.id)

  return (
    <main className="relative min-h-screen text-white p-4 md:p-6 overflow-hidden">
      <div className="absolute inset-0 bg-cover bg-center scale-105" style={{ backgroundImage: "url('/images/purple-white-glass.png')" }} />
      <div className="absolute inset-0 bg-black/60" />

      <div className="relative z-10 max-w-6xl mx-auto space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-white/15 bg-white/10 backdrop-blur-2xl px-6 py-4">
          <div>
            <h1 className="text-xl font-bold">Vexora Dashboard</h1>
            <p className="text-xs text-white/65">Ciao {me?.username ?? '...'} • {me?.status ?? 'Online'}</p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => router.push('/profile')} className="flex items-center gap-2 rounded-xl bg-white/15 px-4 py-2 text-xs font-semibold">
              <Settings className="h-4 w-4" /> Profilo
            </button>
            <button
              onClick={async () => { await supabase.auth.signOut(); router.push('/login') }}
              className="flex items-center gap-2 rounded-xl bg-rose-500/70 px-4 py-2 text-xs font-semibold"
            >
              <LogOut className="h-4 w-4" /> Esci
            </button>
          </div>
        </header>

        {feedback && <div className="rounded-2xl bg-purple-500/30 border border-purple-300/40 px-4 py-2.5 text-xs">{feedback}</div>}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <section className="lg:col-span-2 space-y-5">
            <div className="grid sm:grid-cols-2 gap-4">
              <form onSubmit={joinByCode} className="rounded-3xl border border-white/15 bg-white/10 backdrop-blur-2xl p-5 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold"><KeyRound className="h-4 w-4 text-purple-300" /> Unisciti con codice</div>
                <input
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value)}
                  placeholder="es. MONZA99"
                  className="w-full rounded-xl bg-black/35 border border-white/15 px-3.5 py-2.5 text-sm uppercase"
                />
                <button className="w-full rounded-xl bg-white/20 hover:bg-white/25 py-2.5 text-xs font-semibold">Entra</button>
              </form>

              <form onSubmit={createRoom} className="rounded-3xl border border-white/15 bg-white/10 backdrop-blur-2xl p-5 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold"><Plus className="h-4 w-4 text-purple-300" /> Crea stanza</div>
                <input
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  placeholder="Nome stanza (es. Lobby GT)"
                  className="w-full rounded-xl bg-black/35 border border-white/15 px-3.5 py-2.5 text-sm"
                />
                <label className="flex items-center gap-2 text-xs text-white/75">
                  <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
                  Stanza pubblica nella dashboard
                </label>
                <button className="w-full rounded-xl bg-purple-500/85 hover:bg-purple-500 py-2.5 text-xs font-semibold">Crea e apri</button>
              </form>
            </div>

            <div className="rounded-3xl border border-white/15 bg-white/10 backdrop-blur-2xl p-5">
              <h2 className="text-sm font-semibold mb-3 flex items-center gap-2"><Globe className="h-4 w-4 text-emerald-300" /> Stanze pubbliche</h2>
              <div className="grid sm:grid-cols-2 gap-3">
                {publicRooms.map((r) => (
                  <div key={r.id} className="rounded-2xl bg-black/30 border border-white/10 p-4 flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-sm">{r.name}</div>
                      <div className="text-xs text-white/55">Codice: {r.code}</div>
                    </div>
                    <button
                      onClick={() => router.push(`/room/${r.code}?user=${encodeURIComponent(me?.username ?? 'Pilota')}`)}
                      className="rounded-xl bg-purple-500/80 px-3.5 py-2 text-xs font-semibold"
                    >
                      Entra
                    </button>
                  </div>
                ))}
                {publicRooms.length === 0 && <p className="text-xs text-white/50">Nessuna stanza pubblica attiva.</p>}
              </div>
            </div>
          </section>

          <aside className="rounded-3xl border border-white/15 bg-white/10 backdrop-blur-2xl p-5 space-y-4">
            <h2 className="text-sm font-semibold flex items-center gap-2"><Users className="h-4 w-4 text-purple-300" /> Amici ({acceptedFriends.length})</h2>

            <form onSubmit={sendFriendRequest} className="flex gap-2">
              <input
                value={friendQuery}
                onChange={(e) => setFriendQuery(e.target.value)}
                placeholder="Aggiungi username..."
                className="flex-1 rounded-xl bg-black/35 border border-white/15 px-3 py-2 text-xs"
              />
              <button className="rounded-xl bg-purple-500/80 px-3 py-2 text-xs font-semibold">Aggiungi</button>
            </form>

            {incomingRequests.length > 0 && (
              <div className="space-y-2">
                <div className="text-[11px] uppercase tracking-wider text-amber-300">Richieste ricevute</div>
                {incomingRequests.map((req) => {
                  const sender = profileMap.get(req.requester_id)
                  return (
                    <div key={req.id} className="flex items-center justify-between rounded-xl bg-black/30 px-3 py-2 text-xs">
                      <span>{sender?.username ?? 'Utente'}</span>
                      <button onClick={() => acceptRequest(req.id)} className="rounded-lg bg-emerald-500/80 px-2.5 py-1 font-semibold">Accetta</button>
                    </div>
                  )
                })}
              </div>
            )}

            <div className="space-y-2">
              {acceptedFriends.map((f) => (
                <div key={f.id} className="flex items-center justify-between rounded-xl bg-black/25 border border-white/10 px-3 py-2.5 text-xs">
                  <div className="flex items-center gap-2">
                    <UserCheck className="h-4 w-4 text-emerald-300" />
                    <span className="font-medium">{f.username}</span>
                  </div>
                  <span className="text-white/55">{f.status ?? 'Online'}</span>
                </div>
              ))}
              {acceptedFriends.length === 0 && <p className="text-xs text-white/45">Ancora nessun amico aggiunto.</p>}
            </div>

            <div className="pt-2 border-t border-white/10 flex items-center gap-1.5 text-[11px] text-white/50">
              <Lock className="h-3.5 w-3.5" /> Stanze private accessibili solo tramite codice.
            </div>
          </aside>
        </div>
      </div>
    </main>
  )
}