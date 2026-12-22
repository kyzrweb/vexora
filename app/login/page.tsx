'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Radio } from 'lucide-react'
import { supabase } from '@/lib/supabase'

export default function LoginPage() {
  const router = useRouter()
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [username, setUsername] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      if (mode === 'signup') {
        const { data, error: signUpErr } = await supabase.auth.signUp({ email, password })
        if (signUpErr) throw signUpErr
        if (data.user) {
          const cleanNick = (username || email.split('@')[0]).toLowerCase().replace(/\s+/g, '_')
          await supabase.from('profiles').upsert({
            id: data.user.id,
            username: cleanNick,
            status: 'Online',
          })
        }
      } else {
        const { error: signInErr } = await supabase.auth.signInWithPassword({ email, password })
        if (signInErr) throw signInErr
      }
      router.push('/dashboard')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Errore di autenticazione')
    } finally {
      setLoading(false)
    }
  }

  const handleGoogleLogin = async () => {
    setError(null)
    const { error: oauthErr } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/dashboard`,
      },
    })
    if (oauthErr) setError(oauthErr.message)
  }

  return (
    <main className="relative min-h-screen flex items-center justify-center p-4 text-white overflow-hidden">
      <div
        className="absolute inset-0 bg-cover bg-center scale-105"
        style={{ backgroundImage: "url('/images/purple-white-glass.png')" }}
      />
      <div className="absolute inset-0 bg-black/55" />

      <div className="relative z-10 w-full max-w-md rounded-3xl border border-white/20 bg-white/10 backdrop-blur-2xl p-8 shadow-2xl">
        <div className="flex items-center justify-center gap-2 mb-6">
          <Radio className="h-6 w-6 text-purple-300" />
          <h1 className="text-2xl font-bold">Vexora</h1>
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-xl bg-black/30 p-1 mb-5">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`py-2 rounded-lg text-xs font-semibold ${mode === 'login' ? 'bg-purple-500/80' : 'text-white/60'}`}
          >
            Accedi
          </button>
          <button
            type="button"
            onClick={() => setMode('signup')}
            className={`py-2 rounded-lg text-xs font-semibold ${mode === 'signup' ? 'bg-purple-500/80' : 'text-white/60'}`}
          >
            Registrati
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'signup' && (
            <input
              type="text"
              required
              placeholder="Username (es. samu_gt)"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-xl bg-black/35 border border-white/15 px-4 py-3 text-sm"
            />
          )}
          <input
            type="email"
            required
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl bg-black/35 border border-white/15 px-4 py-3 text-sm"
          />
          <input
            type="password"
            required
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl bg-black/35 border border-white/15 px-4 py-3 text-sm"
          />
          {error && <p className="text-xs text-rose-300">{error}</p>}
          <button
            disabled={loading}
            className="w-full rounded-xl bg-purple-500/85 hover:bg-purple-500 py-3 text-sm font-semibold"
          >
            {loading ? 'Attendere...' : mode === 'login' ? 'Entra in Vexora' : 'Crea account'}
          </button>
        </form>

        <div className="my-4 flex items-center gap-3 text-xs text-white/40">
          <div className="h-px flex-1 bg-white/15" />
          oppure
          <div className="h-px flex-1 bg-white/15" />
        </div>

        <button
          type="button"
          onClick={handleGoogleLogin}
          className="w-full flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/15 hover:bg-white/25 py-3 text-sm font-semibold transition"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24">
            <path
              fill="currentColor"
              d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81z"
            />
          </svg>
          Continua con Google
        </button>
      </div>
    </main>
  )
}