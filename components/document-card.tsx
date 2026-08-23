'use client'

import { useEffect, useState } from 'react'
import {
  FileText, Loader2, AlertCircle, CheckCircle2, Link2, Globe,
  Calendar, Tag, ChevronDown, ChevronUp, Sparkles, MessageSquare,
  BarChart2, XCircle
} from 'lucide-react'
import { useChatContext } from './chat-provider'

const CATEGORY_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  Contract:        { bg: 'bg-blue-900/40',   text: 'text-blue-300',   border: 'border-blue-700/50' },
  Invoice:         { bg: 'bg-green-900/40',  text: 'text-green-300',  border: 'border-green-700/50' },
  Resume:          { bg: 'bg-purple-900/40', text: 'text-purple-300', border: 'border-purple-700/50' },
  Report:          { bg: 'bg-cyan-900/40',   text: 'text-cyan-300',   border: 'border-cyan-700/50' },
  Legal:           { bg: 'bg-orange-900/40', text: 'text-orange-300', border: 'border-orange-700/50' },
  Insurance:       { bg: 'bg-yellow-900/40', text: 'text-yellow-300', border: 'border-yellow-700/50' },
  Financial:       { bg: 'bg-emerald-900/40','text': 'text-emerald-300', border: 'border-emerald-700/50' },
  'Financial Report': { bg: 'bg-emerald-900/40', text: 'text-emerald-300', border: 'border-emerald-700/50' },
  default:         { bg: 'bg-slate-800',     text: 'text-slate-400',  border: 'border-slate-700' },
}

function getCategoryStyle(category?: string) {
  if (!category) return CATEGORY_COLORS.default
  const key = Object.keys(CATEGORY_COLORS).find(k =>
    category.toLowerCase().includes(k.toLowerCase())
  )
  return key ? CATEGORY_COLORS[key] : CATEGORY_COLORS.default
}

export default function DocumentCard({ document: doc }: { document: any }) {
  const { setActiveDocument, setScope } = useChatContext()
  const [recommendations, setRecommendations] = useState<any[]>([])
  const [loadingRecs, setLoadingRecs] = useState(false)
  const [language, setLanguage] = useState<'english' | 'hindi'>('english')
  const [hindiSummary, setHindiSummary] = useState('')
  const [loadingHindi, setLoadingHindi] = useState(false)
  const [showAllKeyPoints, setShowAllKeyPoints] = useState(false)
  const [translateError, setTranslateError] = useState(false)

  let parsedSummary: any = null
  if (doc.status === 'ready' && doc.summary) {
    try { parsedSummary = JSON.parse(doc.summary) } catch {}
  }

  const category = parsedSummary?.documentType
  const catStyle = getCategoryStyle(category)

  useEffect(() => {
    if (doc.status === 'ready') {
      setLoadingRecs(true)
      fetch(`/api/recommendations?documentId=${doc._id}`)
        .then(res => res.json())
        .then(data => setRecommendations(data.recommendations || []))
        .catch(() => setRecommendations([]))
        .finally(() => setLoadingRecs(false))
    }
  }, [doc._id, doc.status])

  const translateHindi = async () => {
    if (hindiSummary) { setLanguage('hindi'); return }
    setLoadingHindi(true)
    setLanguage('hindi')
    setTranslateError(false)
    try {
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ summary: parsedSummary.summary }),
      })
      if (!res.ok) throw new Error('Translation failed')
      const data = await res.json()
      if (!data.hindi) throw new Error('No translation returned')
      setHindiSummary(data.hindi)
    } catch {
      setTranslateError(true)
      setHindiSummary('')
    } finally {
      setLoadingHindi(false)
    }
  }

  const handleChatWith = () => {
    setActiveDocument({ _id: doc._id, fileName: doc.fileName, status: doc.status, summary: doc.summary })
    setScope('document')
    // Scroll to top / switch to chat view happens automatically via context
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const uploadDate = doc.createdAt
    ? new Date(doc.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : 'Unknown'

  const keyPoints = parsedSummary?.keyPoints || []
  const visibleKeyPoints = showAllKeyPoints ? keyPoints : keyPoints.slice(0, 3)

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden hover:border-slate-700 transition-colors group">

      {/* Card Header */}
      <div className="p-5 pb-4">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-start gap-3 flex-1 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0 mt-0.5">
              <FileText className="h-4 w-4 text-blue-400" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-white font-semibold text-sm leading-tight truncate" title={doc.fileName}>
                {doc.fileName}
              </h3>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                {category && (
                  <span className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full border font-semibold ${catStyle.bg} ${catStyle.text} ${catStyle.border}`}>
                    <Tag className="h-2.5 w-2.5" /> {category}
                  </span>
                )}
                <span className="text-[10px] text-slate-600">📅 {uploadDate}</span>
                {doc.pageCount > 0 && (
                  <span className="text-[10px] text-slate-600">📄 {doc.pageCount} pages</span>
                )}
              </div>
            </div>
          </div>

          {/* Status Badge */}
          <div className="shrink-0">
            {doc.status === 'ready' && (
              <span className="flex items-center gap-1 text-[10px] font-semibold text-green-400 bg-green-900/20 border border-green-800/30 px-2 py-0.5 rounded-full">
                <CheckCircle2 className="h-3 w-3" /> Ready
              </span>
            )}
            {doc.status === 'processing' && (
              <span className="flex items-center gap-1 text-[10px] font-semibold text-yellow-400 bg-yellow-900/20 border border-yellow-800/30 px-2 py-0.5 rounded-full">
                <Loader2 className="h-3 w-3 animate-spin" /> Processing
              </span>
            )}
            {doc.status === 'failed' && (
              <span className="flex items-center gap-1 text-[10px] font-semibold text-red-400 bg-red-900/20 border border-red-800/30 px-2 py-0.5 rounded-full">
                <XCircle className="h-3 w-3" /> Failed
              </span>
            )}
            {doc.status === 'uploaded' && (
              <span className="flex items-center gap-1 text-[10px] font-semibold text-slate-400 bg-slate-800 border border-slate-700 px-2 py-0.5 rounded-full">
                Queued
              </span>
            )}
          </div>
        </div>

        {/* Summary Content */}
        {parsedSummary && (
          <div className="space-y-4">
            {/* Language Toggle */}
            <div className="flex gap-2 items-center">
              <button
                onClick={() => setLanguage('english')}
                className={`text-[11px] px-3 py-1 rounded-full font-semibold transition-colors border ${
                  language === 'english'
                    ? 'bg-blue-600 text-white border-blue-500'
                    : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-white'
                }`}
              >
                EN English
              </button>
              <button
                onClick={translateHindi}
                className={`text-[11px] px-3 py-1 rounded-full font-semibold transition-colors border ${
                  language === 'hindi'
                    ? 'bg-orange-600 text-white border-orange-500'
                    : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-white'
                }`}
              >
                {loadingHindi ? <Loader2 className="h-3 w-3 animate-spin inline" /> : 'हिं Hindi'}
              </button>
              {translateError && (
                <span className="text-[10px] text-red-400">Translation failed</span>
              )}
            </div>

            {/* Summary Text */}
            <p className="text-slate-300 text-sm leading-relaxed">
              {language === 'hindi'
                ? (loadingHindi ? 'Translating...' : hindiSummary || parsedSummary.summary)
                : parsedSummary.summary}
            </p>

            {/* Key Dates */}
            {parsedSummary.keyDates?.length > 0 && (
              <div className="bg-slate-800/50 rounded-xl p-3 border border-slate-700/50">
                <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider mb-2 flex items-center gap-1">
                  <Calendar className="h-3 w-3 text-blue-400" /> Key Dates
                </p>
                <div className="space-y-1">
                  {parsedSummary.keyDates.map((date: string, i: number) => (
                    <p key={i} className="text-xs text-slate-300 flex items-start gap-1.5">
                      <span className="text-blue-400 mt-0.5">→</span>
                      {date}
                    </p>
                  ))}
                </div>
              </div>
            )}

            {/* Key Points */}
            {keyPoints.length > 0 && (
              <div>
                <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider mb-2 flex items-center gap-1">
                  <BarChart2 className="h-3 w-3 text-purple-400" /> Key Points
                </p>
                <ul className="space-y-1.5">
                  {visibleKeyPoints.map((point: string, i: number) => (
                    <li key={i} className="text-xs text-slate-300 flex items-start gap-2">
                      <span className="text-blue-400 shrink-0 mt-0.5">•</span>
                      {point}
                    </li>
                  ))}
                </ul>
                {keyPoints.length > 3 && (
                  <button
                    onClick={() => setShowAllKeyPoints(!showAllKeyPoints)}
                    className="text-[10px] text-blue-400 hover:text-blue-300 mt-2 flex items-center gap-1"
                  >
                    {showAllKeyPoints
                      ? <><ChevronUp className="h-3 w-3" /> Show less</>
                      : <><ChevronDown className="h-3 w-3" /> +{keyPoints.length - 3} more</>
                    }
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {doc.status === 'failed' && (
          <div className="mt-3 bg-red-900/10 border border-red-800/30 rounded-lg p-3 text-xs text-red-400">
            ❌ Processing failed. Please try re-uploading this document.
          </div>
        )}

        {doc.status === 'processing' && (
          <div className="mt-3 bg-yellow-900/10 border border-yellow-800/30 rounded-lg p-3 text-xs text-yellow-400 flex items-center gap-2">
            <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
            Document is being processed and indexed. This may take a minute.
          </div>
        )}
      </div>

      {/* Card Footer: Actions */}
      {doc.status === 'ready' && (
        <div className="border-t border-slate-800 px-5 py-3 flex items-center gap-2">
          <button
            onClick={handleChatWith}
            className="flex-1 flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold py-2 rounded-lg transition-colors"
          >
            <MessageSquare className="h-3.5 w-3.5" /> Chat with Doc
          </button>
        </div>
      )}

      {/* Recommendations */}
      {doc.status === 'ready' && (
        <div className="border-t border-slate-800 px-5 py-4">
          {loadingRecs ? (
            <div className="flex items-center gap-2">
              <Loader2 className="h-3 w-3 text-slate-600 animate-spin" />
              <p className="text-slate-600 text-[10px]">Finding similar documents...</p>
            </div>
          ) : recommendations.length > 0 ? (
            <div>
              <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider mb-2 flex items-center gap-1">
                <Sparkles className="h-3 w-3 text-blue-400" /> Similar Documents
              </p>
              <div className="flex flex-wrap gap-1.5">
                {recommendations.map((rec: any) => (
                  <button
                    key={rec._id}
                    onClick={() => {
                      setActiveDocument({ _id: rec._id, fileName: rec.fileName, status: rec.status })
                      setScope('document')
                    }}
                    className="flex items-center gap-1 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-[11px] px-2.5 py-1 rounded-full border border-slate-700 hover:border-slate-600 transition-colors"
                  >
                    <Link2 className="h-3 w-3 text-blue-400" />
                    {rec.fileName.slice(0, 25)}{rec.fileName.length > 25 ? '...' : ''}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-[10px] text-slate-700">Upload at least 2 more documents to see similar document recommendations.</p>
          )}
        </div>
      )}
    </div>
  )
}