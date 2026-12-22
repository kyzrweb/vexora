import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Vexora — Stanze vocali e chat',
  description: 'Crea stanze private e parla in tempo reale con i tuoi amici.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it">
      <body className="antialiased bg-[#0b0b12] text-white">{children}</body>
    </html>
  )
}