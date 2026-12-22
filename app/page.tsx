'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Radio } from 'lucide-react'
import { supabase } from '@/lib/supabase'

export default function HomePage() {
  const router = useRouter()

  useEffect(() => {
    ;(async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (session) {
        router.replace('/dashboard')
      } else {
        router.replace('/login')
      }
    })()
  }, [router])

  return (
    <main className="relative min-h-screen flex items-center justify-center text-white overflow-hidden">
      <div
        className="absolute inset-0 bg-cover bg-center scale-105"
        style={{ backgroundImage: "url('/images/purple-white-glass.png')" }}
      />
      <div className="absolute inset-0 bg-black/60" />
      <div className="relative z-10 flex items-center gap-3 rounded-2xl border border-white/20 bg-white/10 backdrop-blur-xl px-6 py-4">
        <Radio className="h-5 w-5 text-purple-300 animate-pulse" />
        <span className="text-sm font-semibold">Caricamento Vexora...</span>
      </div>
    </main>
  )
}