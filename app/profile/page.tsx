'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Save, Upload, User } from 'lucide-react'
import { supabase } from '@/lib/supabase'

export default function ProfilePage() {
  const router = useRouter()
  const [userId, setUserId] = useState<string | null>(null)
  const [username, setUsername] = useState('')
  const [status, setStatus] = useState('Online')
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)

useEffect(() => {
    const loadProfile = async (id: string) => {
      setUserId(id)
      const { data } = await supabase
        .from('profiles')
        .select('username, status, avatar_url')
        .eq('id', id)
        .single()

      if (data) {
        setUsername(data.username ?? '')
        setStatus(data.status ?? 'Online')
        setAvatarUrl(data.avatar_url ?? null)
      }
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        loadProfile(session.user.id)
      } else {
        router.replace('/login')
      }
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        loadProfile(session.user.id)
      } else if (event === 'SIGNED_OUT') {
        router.replace('/login')
      }
    })

    return () => subscription.unsubscribe()
  }, [router])

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !userId) return
    setUploading(true)
    setFeedback(null)

    const ext = file.name.split('.').pop()
    const path = `${userId}/avatar.${ext}`

    const { error: uploadError } = await supabase.storage
      .from('avatars')
      .upload(path, file, { upsert: true })

    if (uploadError) {
      setFeedback(`Errore upload: ${uploadError.message}`)
      setUploading(false)
      return
    }

    const { data: { publicUrl } } = supabase.storage.from('avatars').getPublicUrl(path)
    setAvatarUrl(`${publicUrl}?t=${Date.now()}`)
    setUploading(false)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!userId) return
    setSaving(true)
    setFeedback(null)

    const cleanAvatar = avatarUrl ? avatarUrl.split('?')[0] : null
    const { error } = await supabase
      .from('profiles')
      .update({
        username: username.trim(),
        status: status.trim() || 'Online',
        avatar_url: cleanAvatar,
      })
      .eq('id', userId)

    setFeedback(error ? `Errore salvataggio: ${error.message}` : 'Profilo aggiornato!')
    setSaving(false)
  }

  return (
    <main className="relative min-h-screen text-white p-4 md:p-6 overflow-hidden">
      <div className="absolute inset-0 bg-cover bg-center scale-105" style={{ backgroundImage: "url('/images/purple-white-glass.png')" }} />
      <div className="absolute inset-0 bg-black/60" />

      <div className="relative z-10 max-w-xl mx-auto space-y-5">
        <header className="flex items-center justify-between rounded-3xl border border-white/15 bg-white/10 backdrop-blur-2xl px-6 py-4">
          <button onClick={() => router.push('/dashboard')} className="flex items-center gap-2 text-xs font-semibold text-white/80 hover:text-white">
            <ArrowLeft className="h-4 w-4" /> Dashboard
          </button>
          <h1 className="text-base font-bold">Profilo</h1>
        </header>

        <form onSubmit={handleSave} className="rounded-3xl border border-white/15 bg-white/10 backdrop-blur-2xl p-6 space-y-5">
          <div className="flex items-center gap-4">
            <div className="h-20 w-20 rounded-2xl bg-black/40 border border-white/15 overflow-hidden flex items-center justify-center">
              {avatarUrl ? (
                <img src={avatarUrl} alt="Avatar" className="h-full w-full object-cover" />
              ) : (
                <User className="h-8 w-8 text-white/50" />
              )}
            </div>
            <label className="cursor-pointer rounded-xl bg-white/15 hover:bg-white/20 px-4 py-2 text-xs font-semibold flex items-center gap-2">
              <Upload className="h-4 w-4" />
              {uploading ? 'Caricamento...' : 'Cambia avatar'}
              <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" disabled={uploading} />
            </label>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-white/75">Username</label>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              className="w-full rounded-xl bg-black/35 border border-white/15 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-white/75">Stato</label>
            <input
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              placeholder="Online, In pista, AFK..."
              className="w-full rounded-xl bg-black/35 border border-white/15 px-3.5 py-2.5 text-sm"
            />
          </div>

          {feedback && <div className="rounded-xl bg-purple-500/30 border border-purple-300/40 px-3.5 py-2 text-xs">{feedback}</div>}

          <button
            type="submit"
            disabled={saving}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-purple-500/85 hover:bg-purple-500 py-2.5 text-xs font-semibold"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Salvataggio...' : 'Salva modifiche'}
          </button>
        </form>
      </div>
    </main>
  )
}