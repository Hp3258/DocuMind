import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { Brain, Calendar, AlertTriangle, Clock } from 'lucide-react'
import connectDB from '@/lib/mongodb'
import DocumentModel from '@/lib/models/Document'

function getDaysUntil(dateStr: string): number | null {
  const patterns = [
    /(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/,
    /(\w+ \d{1,2},? \d{4})/,
    /(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/,
  ]
  
  for (const pattern of patterns) {
    const match = dateStr.match(pattern)
    if (match) {
      const date = new Date(dateStr)
      if (!isNaN(date.getTime())) {
        const today = new Date()
        const diff = Math.ceil(
          (date.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
        )
        return diff
      }
    }
  }
  return null
}

export default async function DeadlinesPage() {
  const session = await getServerSession(authOptions)
  if (!session || !session.user) {
    redirect('/auth/signin')
  }

  await connectDB()

  const rawDocuments = await DocumentModel.find({
    userId: (session.user as any).id,
    status: 'ready',
  }).lean()

  const documents = JSON.parse(JSON.stringify(rawDocuments))

  interface DeadlineItem {
    fileName: string
    dateText: string
    daysUntil: number | null
  }

  const allDeadlines: DeadlineItem[] = []

  for (const doc of documents) {
    if (!doc.summary) continue
    try {
      const parsed = JSON.parse(doc.summary)
      if (parsed.keyDates && Array.isArray(parsed.keyDates)) {
        for (const dateStr of parsed.keyDates) {
          const days = getDaysUntil(dateStr)
          allDeadlines.push({
            fileName: doc.fileName,
            dateText: dateStr,
            daysUntil: days,
          })
        }
      }
    } catch (e) {
      continue
    }
  }

  const sorted = allDeadlines.sort((a, b) => {
    if (a.daysUntil === null) return 1
    if (b.daysUntil === null) return -1
    return a.daysUntil - b.daysUntil
  })

  const urgent = sorted.filter(d => d.daysUntil !== null && d.daysUntil <= 7 && d.daysUntil >= 0)
  const upcoming = sorted.filter(d => d.daysUntil !== null && d.daysUntil > 7 && d.daysUntil <= 30)
  const past = sorted.filter(d => d.daysUntil !== null && d.daysUntil < 0)
  const unknown = sorted.filter(d => d.daysUntil === null)

  return (
    <main className="min-h-screen bg-slate-950">
      <header className="border-b border-slate-800 px-8 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Brain className="h-6 w-6 text-blue-400" />
          <span className="text-white font-semibold text-lg">DocuMind — Deadlines</span>
        </div>
        <a href="/dashboard" className="text-slate-400 text-sm hover:text-white">
          ← Back to documents
        </a>
      </header>

      <div className="max-w-3xl mx-auto px-6 py-12">
        {/* Summary metrics */}
        <div className="grid grid-cols-3 gap-4 mb-10">
          <div className="bg-red-900/20 border border-red-800/50 rounded-xl p-4 text-center">
            <div className="text-2xl font-semibold text-red-400">{urgent.length}</div>
            <div className="text-xs text-red-400/70 mt-1">Urgent (≤7 days)</div>
          </div>
          <div className="bg-yellow-900/20 border border-yellow-800/50 rounded-xl p-4 text-center">
            <div className="text-2xl font-semibold text-yellow-400">{upcoming.length}</div>
            <div className="text-xs text-yellow-400/70 mt-1">Upcoming (≤30 days)</div>
          </div>
          <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-4 text-center">
            <div className="text-2xl font-semibold text-slate-300">{allDeadlines.length}</div>
            <div className="text-xs text-slate-500 mt-1">Total dates found</div>
          </div>
        </div>

        {/* Urgent */}
        {urgent.length > 0 && (
          <div className="mb-8">
            <h2 className="text-white font-semibold mb-3 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-red-400" />
              Urgent — Due within 7 days
            </h2>
            <div className="space-y-2">
              {urgent.map((d, i) => (
                <div key={i} className="bg-red-900/10 border border-red-800/30 rounded-lg p-4 flex items-center justify-between">
                  <div>
                    <p className="text-white text-sm font-medium">{d.dateText}</p>
                    <p className="text-slate-400 text-xs mt-1">{d.fileName}</p>
                  </div>
                  <span className="text-red-400 text-sm font-medium">
                    {d.daysUntil === 0 ? 'Today' : `${d.daysUntil} day${d.daysUntil === 1 ? '' : 's'}`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Upcoming */}
        {upcoming.length > 0 && (
          <div className="mb-8">
            <h2 className="text-white font-semibold mb-3 flex items-center gap-2">
              <Clock className="h-4 w-4 text-yellow-400" />
              Upcoming — Next 30 days
            </h2>
            <div className="space-y-2">
              {upcoming.map((d, i) => (
                <div key={i} className="bg-yellow-900/10 border border-yellow-800/30 rounded-lg p-4 flex items-center justify-between">
                  <div>
                    <p className="text-white text-sm font-medium">{d.dateText}</p>
                    <p className="text-slate-400 text-xs mt-1">{d.fileName}</p>
                  </div>
                  <span className="text-yellow-400 text-sm font-medium">
                    {d.daysUntil} days
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* All dates */}
        {unknown.length > 0 && (
          <div className="mb-8">
            <h2 className="text-white font-semibold mb-3 flex items-center gap-2">
              <Calendar className="h-4 w-4 text-slate-400" />
              Other dates found
            </h2>
            <div className="space-y-2">
              {unknown.map((d, i) => (
                <div key={i} className="bg-slate-800/50 border border-slate-700 rounded-lg p-4">
                  <p className="text-white text-sm">{d.dateText}</p>
                  <p className="text-slate-400 text-xs mt-1">{d.fileName}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {allDeadlines.length === 0 && (
          <div className="text-center py-16">
            <Calendar className="h-12 w-12 text-slate-700 mx-auto mb-4" />
            <p className="text-slate-400">No dates found in your documents yet.</p>
            <p className="text-slate-500 text-sm mt-1">Upload documents with dates to see them here.</p>
          </div>
        )}
      </div>
    </main>
  )
}