import type { Metadata } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import './globals.css'
import { Providers } from '@/components/providers'

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
})

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
})

export const metadata: Metadata = {
  title: 'DocuMind — AI-Powered Document Intelligence',
  description:
    'Upload PDFs, ask questions, get instant answers with citations. Powered by Gemini AI and hybrid vector search.',
  keywords: ['document AI', 'PDF chat', 'RAG', 'document analysis', 'Gemini AI'],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased dark`}
    >
      <body className="min-h-full flex flex-col bg-slate-950 text-white">
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  )
}
