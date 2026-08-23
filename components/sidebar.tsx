'use client'

import { useState, useCallback } from 'react'
import { FileText, Database, Search, CheckCircle2, Loader2, AlertCircle, FileCheck, Trash2, LogOut, ChevronDown, Tag } from 'lucide-react'
import UploadZone from './upload-zone'
import { useChatContext, ActiveDocument } from './chat-provider'
import { signOut } from 'next-auth/react'
import { useSession } from 'next-auth/react'

// Category → color mapping
const CATEGORY_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  Contract:        { bg: 'bg-blue-900/30',   text: 'text-blue-400',   border: 'border-blue-700/40' },
  Invoice:         { bg: 'bg-green-900/30',  text: 'text-green-400',  border: 'border-green-700/40' },
  Resume:          { bg: 'bg-purple-900/30', text: 'text-purple-400', border: 'border-purple-700/40' },
  Report:          { bg: 'bg-cyan-900/30',   text: 'text-cyan-400',   border: 'border-cyan-700/40' },
  Legal:           { bg: 'bg-orange-900/30', text: 'text-orange-400', border: 'border-orange-700/40' },
  Insurance:       { bg: 'bg-yellow-900/30', text: 'text-yellow-400', border: 'border-yellow-700/40' },
  Financial:       { bg: 'bg-emerald-900/30','text': 'text-emerald-400', border: 'border-emerald-700/40' },
  'Financial Report': { bg: 'bg-emerald-900/30', text: 'text-emerald-400', border: 'border-emerald-700/40' },
  default:         { bg: 'bg-slate-800',     text: 'text-slate-400',  border: 'border-slate-700' },
}

function getCategoryStyle(category?: string) {
  if (!category) return CATEGORY_COLORS.default
  const key = Object.keys(CATEGORY_COLORS).find(k => category.toLowerCase().includes(k.toLowerCase()))
  return key ? CATEGORY_COLORS[key] : CATEGORY_COLORS.default
}

function getDocumentCategory(doc: any): string | null {
  if (!doc.summary) return null
  try {
    const parsed = JSON.parse(doc.summary)
    return parsed.documentType || null
  } catch {
    return null
  }
}

function getDocumentKeyDates(doc: any): string[] {
  if (!doc.summary) return []
  try {
    const parsed = JSON.parse(doc.summary)
    return (parsed.keyDates || []).slice(0, 2)
  } catch {
    return []
  }
}

function formatDate(dateStr: string) {
  try {
    return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
  } catch {
    return dateStr
  }
}

export default function Sidebar() {
  const { activeDocument, setActiveDocument, scope, setScope, documents, refreshDocuments } = useChatContext()
  const { data: session } = useSession()
  const [searchQuery, setSearchQuery] = useState('')
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [showUserMenu, setShowUserMenu] = useState(false)

  const handleUploaded = async (doc: ActiveDocument & { summary?: string }) => {
    await refreshDocuments()
    setActiveDocument(doc)
    setScope('document')
  }

  const handleDelete = async (e: React.MouseEvent, docId: string) => {
    e.stopPropagation()
    if (!confirm('Delete this document and all its chat history?')) return
    setDeletingId(docId)
    try {
      const res = await fetch(`/api/documents/${docId}`, { method: 'DELETE' })
      if (res.ok) {
        // If deleted doc was active, clear it
        if (activeDocument?._id === docId) {
          setActiveDocument(null)
        }
        await refreshDocuments()
      } else {
        alert('Failed to delete document.')
      }
    } catch {
      alert('Failed to delete document.')
    } finally {
      setDeletingId(null)
    }
  }

  const filteredDocs = documents.filter(doc =>
    doc.fileName.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const pastDocuments = filteredDocs.filter(doc => doc._id !== activeDocument?._id)

  return (
    <div className="w-72 border-r border-slate-800 bg-slate-950 flex flex-col h-screen overflow-hidden shrink-0">

      {/* Sidebar Header */}
      <div className="p-4 border-b border-slate-800">
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-blue-400" />
            <h2 className="text-white font-semibold text-sm">Knowledge Base</h2>
          </div>
          <span className="text-[10px] text-slate-500 bg-slate-900 px-2 py-0.5 rounded-full border border-slate-800">
            {documents.length} doc{documents.length !== 1 ? 's' : ''}
          </span>
        </div>
        <p className="text-xs text-slate-500 mb-3">Indexed vector documents</p>

        {/* Upload Zone */}
        <div className="bg-slate-900 border border-dashed border-slate-700 rounded-xl p-3">
          <UploadZone compact={true} onUploaded={handleUploaded} />
        </div>
      </div>

      {/* Scope Toggle */}
      <div className="px-4 py-3 border-b border-slate-800">
        <div className="flex rounded-lg overflow-hidden border border-slate-800 text-xs font-medium">
          <button
            onClick={() => setScope('all')}
            className={`flex-1 py-1.5 transition-colors flex items-center justify-center gap-1 ${
              scope === 'all' ? 'bg-blue-600 text-white' : 'bg-slate-900 text-slate-400 hover:text-white'
            }`}
          >
            📚 All Docs
          </button>
          <button
            onClick={() => setScope('document')}
            disabled={!activeDocument}
            className={`flex-1 py-1.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-1 ${
              scope === 'document' ? 'bg-blue-600 text-white' : 'bg-slate-900 text-slate-400 hover:text-white'
            }`}
          >
            📄 This Doc
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="px-4 pt-3 pb-2">
        <div className="relative">
          <Search className="h-3.5 w-3.5 text-slate-500 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Filter documents..."
            className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-8 pr-3 py-2 text-xs text-white placeholder:text-slate-500 outline-none focus:border-blue-500 transition-colors"
          />
        </div>
      </div>

      {/* Documents List */}
      <div className="flex-1 overflow-y-auto px-2 pb-4 space-y-1">

        {/* Active Document */}
        {activeDocument && (
          <div className="mb-2">
            <div className="px-2 py-1.5 flex items-center gap-1.5 text-[10px] font-semibold text-green-500 tracking-wider">
              <div className="w-1.5 h-1.5 rounded-full bg-green-500 shadow-[0_0_6px_rgba(34,197,94,0.8)]" />
              ACTIVE
            </div>
            <div className="p-3 bg-green-900/10 border border-green-800/30 rounded-xl">
              <div className="flex items-start gap-2.5">
                <FileCheck className="h-4 w-4 text-green-400 shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-green-300 font-medium truncate">{activeDocument.fileName}</p>
                  <p className="text-[10px] text-green-700 mt-0.5">Currently chatting</p>
                </div>
                <button
                  onClick={(e) => handleDelete(e, activeDocument._id)}
                  disabled={deletingId === activeDocument._id}
                  className="shrink-0 p-1 text-slate-600 hover:text-red-400 transition-colors"
                  title="Delete document"
                >
                  {deletingId === activeDocument._id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* No docs empty state */}
        {documents.length === 0 && (
          <div className="text-center py-10 px-4">
            <div className="w-12 h-12 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center mx-auto mb-3">
              <Database className="h-6 w-6 text-slate-700" />
            </div>
            <p className="text-slate-400 text-xs font-medium mb-1">No documents yet</p>
            <p className="text-slate-600 text-xs">Upload your first PDF above to get started</p>
          </div>
        )}

        {/* Past Documents */}
        {pastDocuments.length > 0 && (
          <div>
            <div className="px-2 py-1.5 text-[10px] font-semibold text-slate-500 tracking-wider">
              {activeDocument ? 'OTHER DOCUMENTS' : `ALL DOCUMENTS (${filteredDocs.length})`}
            </div>

            {pastDocuments.map((doc) => {
              const category = getDocumentCategory(doc)
              const keyDates = getDocumentKeyDates(doc)
              const catStyle = getCategoryStyle(category || undefined)
              const isDeleting = deletingId === doc._id

              return (
                <div
                  key={doc._id}
                  onClick={() => {
                    if (isDeleting) return
                    setActiveDocument({ _id: doc._id, fileName: doc.fileName, status: doc.status, summary: doc.summary })
                    setScope('document')
                  }}
                  className="p-3 hover:bg-slate-900 rounded-xl cursor-pointer group transition-colors mb-1 border border-transparent hover:border-slate-800"
                >
                  <div className="flex items-start gap-2.5">
                    <FileText className="h-4 w-4 text-slate-500 shrink-0 mt-0.5 group-hover:text-blue-400 transition-colors" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-slate-400 font-medium truncate group-hover:text-white transition-colors">
                        {doc.fileName}
                      </p>

                      {/* Category tag */}
                      {category && (
                        <span className={`inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded border font-medium mt-1 ${catStyle.bg} ${catStyle.text} ${catStyle.border}`}>
                          <Tag className="h-2.5 w-2.5" /> {category}
                        </span>
                      )}

                      {/* Key dates preview */}
                      {keyDates.length > 0 && (
                        <p className="text-[10px] text-slate-600 mt-1 truncate">
                          📅 {keyDates[0]}
                        </p>
                      )}

                      {/* Page count + upload date */}
                      <div className="flex items-center gap-2 mt-1">
                        {doc.pageCount > 0 && (
                          <span className="text-[10px] text-slate-600">{doc.pageCount} pages</span>
                        )}
                        <span className="text-[10px] text-slate-700">
                          {formatDate(doc.createdAt)}
                        </span>
                      </div>
                    </div>

                    <div className="shrink-0 flex flex-col items-end gap-1.5 mt-0.5">
                      {/* Status badge */}
                      {doc.status === 'ready' && (
                        <span className="flex items-center gap-1 text-[10px] text-green-500">
                          <div className="w-1.5 h-1.5 rounded-full bg-green-500" />
                          Ready
                        </span>
                      )}
                      {doc.status === 'processing' && (
                        <Loader2 className="h-3 w-3 text-yellow-500 animate-spin" />
                      )}
                      {doc.status === 'failed' && (
                        <AlertCircle className="h-3 w-3 text-red-500" />
                      )}
                      {doc.status === 'uploaded' && (
                        <span className="text-[10px] text-slate-600">Queued</span>
                      )}

                      {/* Delete button */}
                      <button
                        onClick={(e) => handleDelete(e, doc._id)}
                        disabled={isDeleting}
                        className="opacity-0 group-hover:opacity-100 p-0.5 text-slate-600 hover:text-red-400 transition-all"
                        title="Delete document"
                      >
                        {isDeleting ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Footer: User profile + logout */}
      <div className="border-t border-slate-800 p-3">
        <div className="relative">
          <button
            onClick={() => setShowUserMenu(!showUserMenu)}
            className="w-full flex items-center gap-2.5 p-2 rounded-lg hover:bg-slate-900 transition-colors group"
          >
            {session?.user?.image ? (
              <img
                src={session.user.image}
                alt="profile"
                className="w-7 h-7 rounded-full border border-slate-700 shrink-0"
              />
            ) : (
              <div className="w-7 h-7 rounded-full bg-blue-600 flex items-center justify-center shrink-0 text-xs font-bold text-white">
                {session?.user?.name?.[0] || session?.user?.email?.[0] || '?'}
              </div>
            )}
            <div className="flex-1 min-w-0 text-left">
              <p className="text-xs text-white font-medium truncate">{session?.user?.name || 'User'}</p>
              <p className="text-[10px] text-slate-500 truncate">{session?.user?.email}</p>
            </div>
            <ChevronDown className={`h-3.5 w-3.5 text-slate-500 transition-transform ${showUserMenu ? 'rotate-180' : ''}`} />
          </button>

          {showUserMenu && (
            <div className="absolute bottom-full left-0 right-0 mb-1 bg-slate-900 border border-slate-700 rounded-xl overflow-hidden shadow-xl">
              <button
                onClick={() => signOut({ callbackUrl: '/auth/signin' })}
                className="w-full flex items-center gap-2 px-3 py-2.5 text-xs text-red-400 hover:bg-red-900/20 transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
