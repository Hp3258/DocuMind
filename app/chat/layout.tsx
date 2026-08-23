import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { redirect } from 'next/navigation'
import Sidebar from '@/components/sidebar'
import { ChatProvider } from '@/components/chat-provider'
import { Brain } from 'lucide-react'

export default async function ChatLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await getServerSession(authOptions)

  if (!session || !session.user) {
    redirect('/auth/signin')
  }

  return (
    <ChatProvider>
      <div className="flex h-screen bg-slate-950 overflow-hidden font-sans">
        <Sidebar />

        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Navbar */}
          <header className="h-14 border-b border-slate-800 bg-slate-950 flex items-center justify-between px-4 shrink-0">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 bg-blue-600/10 px-3 py-1.5 rounded-lg border border-blue-500/20">
                <Brain className="h-4 w-4 text-blue-400" />
                <span className="text-white text-sm font-bold">
                  DocuMind <span className="text-blue-400 font-normal">AI</span>
                </span>
              </div>
              <span className="text-xs text-slate-600 hidden md:inline-block">
                Gemini 2.5 Flash · MongoDB Atlas · Next.js 16
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 bg-green-900/20 border border-green-800/30 px-2.5 py-1 rounded-full">
                <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                <span className="text-[10px] text-green-400 font-semibold">Hybrid RAG Active</span>
              </div>
            </div>
          </header>

          {/* Main Content Area */}
          <main className="flex-1 overflow-hidden flex flex-col relative bg-[#0B1120]">
            {children}
          </main>
        </div>
      </div>
    </ChatProvider>
  )
}
