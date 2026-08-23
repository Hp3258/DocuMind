'use client'

import { useState, useRef, useEffect } from 'react'
import {
  Send, Loader2, Sparkles, FileText, HelpCircle, ListTodo, Cpu,
  FileCheck, Globe, RefreshCw, BarChart2, Table, Columns, Layers,
  Info, Check, AlertCircle, ArrowRight, Download, Trash2, History,
  MessageSquare, TrendingUp
} from 'lucide-react'
import { useChatContext, ChatMessage } from '@/components/chat-provider'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

const ACTION_CARDS = [
  {
    title: 'Summarize Key Points',
    icon: <FileText className="h-4 w-4 text-blue-400" />,
    prompt: 'Summarize the key points and executive highlights of this document in a well-structured format.',
    desc: 'Get a structured executive summary of the document.',
  },
  {
    title: 'Q&A Insights',
    icon: <HelpCircle className="h-4 w-4 text-red-400" />,
    prompt: 'What are the most critical questions and answers covered in this document? List them in a Q&A format.',
    desc: 'Extract critical questions and answers from the document.',
  },
  {
    title: 'Action Items & Deadlines',
    icon: <ListTodo className="h-4 w-4 text-yellow-400" />,
    prompt: 'List all actionable takeaways, deadlines, and responsibilities mentioned in this document.',
    desc: 'Find all action items, deadlines, and responsibilities.',
  },
  {
    title: 'Technical Deep Dive',
    icon: <Cpu className="h-4 w-4 text-purple-400" />,
    prompt: 'Explain the main technical concepts, methodologies, and architecture described in this document in simple terms.',
    desc: 'Break down technical concepts and architecture clearly.',
  },
]

const CATEGORY_SUGGESTIONS: Record<string, string[]> = {
  Contract: ['What are the key obligations of each party?', 'What are the termination clauses?', 'What penalties are mentioned?'],
  Invoice: ['What is the total amount due?', 'What are the payment terms?', 'What items are listed?'],
  Resume: ['What are the key skills?', 'Summarize the work experience.', 'What is the education background?'],
  Report: ['What are the main findings?', 'What recommendations are made?', 'What data supports the conclusions?'],
  Legal: ['What are the legal obligations?', 'What are the liability clauses?', 'What jurisdiction applies?'],
  Insurance: ['What is covered by this policy?', 'What are the exclusions?', 'What is the premium amount?'],
  default: ['Summarize this document.', 'What are the key dates?', 'What are the main topics covered?'],
}

function ConfidenceBadge({ level }: { level?: 'high' | 'medium' | 'low' }) {
  if (!level) return null
  const config = {
    high: { color: 'text-green-400 bg-green-900/20 border-green-800/40', icon: '🟢', label: 'High confidence' },
    medium: { color: 'text-yellow-400 bg-yellow-900/20 border-yellow-800/40', icon: '🟡', label: 'Medium confidence' },
    low: { color: 'text-red-400 bg-red-900/20 border-red-800/40', icon: '🔴', label: 'Low confidence' },
  }
  const c = config[level]
  return (
    <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${c.color}`}>
      {c.icon} {c.label}
    </span>
  )
}

export default function ChatPage() {
  const { activeDocument, scope, setScope, documents, messages, setMessages, historyLoading, refreshDocuments } = useChatContext()
  const [activeTab, setActiveTab] = useState<'chat' | 'extraction' | 'compare'>('chat')
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [loadingPhase, setLoadingPhase] = useState<'searching' | 'generating' | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const [selectedTrace, setSelectedTrace] = useState<any[] | null>(null)
  const [selectedCritique, setSelectedCritique] = useState<string | null>(null)

  const [extractionLoading, setExtractionLoading] = useState(false)
  const [extractedData, setExtractedData] = useState<any | null>(null)

  const [compareWithId, setCompareWithId] = useState('')
  const [compareLoading, setCompareLoading] = useState(false)
  const [compareData, setCompareData] = useState<any | null>(null)

  const [deletingHistory, setDeletingHistory] = useState(false)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  const sendMessage = async (overridePrompt?: string) => {
    const textToSend = overridePrompt || input
    if (!textToSend.trim() || loading) return

    setInput('')
    const userMsg: ChatMessage = { role: 'user', content: textToSend }
    setMessages([...messages, userMsg])
    setLoading(true)
    setLoadingPhase('searching')
    setSelectedTrace(null)

    try {
      const body: any = { question: textToSend }
      if (scope === 'document' && activeDocument) {
        body.documentId = activeDocument._id
      }

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      setLoadingPhase('generating')
      const data = await res.json()

      if (!res.ok) {
        const errMsg = data.error || 'Something went wrong. Please try again.'
        setMessages(prev => [...prev, { role: 'assistant', content: `❌ ${errMsg}` }])
        return
      }

      const assistantMsg: ChatMessage = {
        role: 'assistant',
        content: data.answer,
        sources: data.sources,
        retrievalTrace: data.retrievalTrace,
        critiqueStatus: data.critiqueStatus,
        confidence: data.confidence,
      }
      setMessages(prev => [...prev, assistantMsg])
    } catch {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: '❌ Connection error. Please check your network and try again.',
      }])
    } finally {
      setLoading(false)
      setLoadingPhase(null)
    }
  }

  const runExtraction = async () => {
    if (!activeDocument) return
    setExtractionLoading(true)
    setExtractedData(null)
    try {
      const res = await fetch(`/api/extract?documentId=${activeDocument._id}`)
      if (res.ok) {
        const data = await res.json()
        setExtractedData(data.structuredData)
      } else {
        const d = await res.json()
        alert(d.error || 'Extraction failed')
      }
    } catch {
      alert('Extraction failed. Please try again.')
    } finally {
      setExtractionLoading(false)
    }
  }

  const runComparison = async () => {
    if (!activeDocument || !compareWithId) return
    setCompareLoading(true)
    setCompareData(null)
    try {
      const res = await fetch('/api/compare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ docId1: activeDocument._id, docId2: compareWithId }),
      })
      if (res.ok) setCompareData(await res.json())
    } catch {}
    finally { setCompareLoading(false) }
  }

  const exportChat = () => {
    if (messages.length === 0) return
    const date = new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' })
    let content = `DocuMind Chat Export\n`
    content += `${'='.repeat(50)}\n`
    content += `Document: ${activeDocument?.fileName || 'All Documents'}\n`
    content += `Date: ${date}\n`
    content += `${'='.repeat(50)}\n\n`

    messages.forEach(msg => {
      if (msg.role === 'user') {
        content += `[You]: ${msg.content}\n\n`
      } else {
        content += `[DocuMind]: ${msg.content}\n`
        if (msg.sources && msg.sources.length > 0) {
          content += `📄 Sources: ${msg.sources.join(' | ')}\n`
        }
        content += '\n'
      }
    })

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `docuMind_chat_${activeDocument?.fileName?.replace('.pdf', '') || 'export'}_${Date.now()}.txt`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const clearHistory = async () => {
    if (!confirm('Clear this conversation history? This cannot be undone.')) return
    setDeletingHistory(true)
    try {
      const docId = scope === 'document' && activeDocument ? activeDocument._id : null
      const url = docId ? `/api/chat/history?documentId=${docId}` : '/api/chat/history'
      await fetch(url, { method: 'DELETE' })
      setMessages([])
    } catch {}
    finally { setDeletingHistory(false) }
  }

  const exportToCSV = (data: any) => {
    let csvContent = 'data:text/csv;charset=utf-8,'
    csvContent += 'Category,Name/Title,Type/Amount,Description\n'
    data.entities?.forEach((e: any) => { csvContent += `"Entity","${e.name}","${e.type}","${e.description}"\n` })
    data.figures?.forEach((f: any) => { csvContent += `"Figure","","${f.amount}","${f.description}"\n` })
    data.dates?.forEach((d: any) => { csvContent += `"Date","${d.date}","","${d.description}"\n` })
    data.clauses?.forEach((c: any) => { csvContent += `"Clause","${c.title}","","${c.summary}"\n` })
    const link = document.createElement('a')
    link.href = encodeURI(csvContent)
    link.download = `${activeDocument?.fileName || 'document'}_data.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  // Get suggested questions based on document category
  const getSuggestedQuestions = (): string[] => {
    if (!activeDocument?.summary) return CATEGORY_SUGGESTIONS.default
    try {
      const parsed = JSON.parse(activeDocument.summary)
      const cat = parsed.documentType || 'default'
      return CATEGORY_SUGGESTIONS[cat] || CATEGORY_SUGGESTIONS.default
    } catch {
      return CATEGORY_SUGGESTIONS.default
    }
  }

  const isDocScope = scope === 'document' && !!activeDocument

  return (
    <div className="flex-1 flex flex-col h-full w-full overflow-hidden">

      {/* Top Tabs */}
      <div className="flex border-b border-slate-800 bg-slate-950 px-6 justify-between items-center shrink-0">
        <div className="flex gap-4">
          {[
            { id: 'chat', icon: <MessageSquare className="h-3.5 w-3.5" />, label: 'Chat Assistant' },
            { id: 'extraction', icon: <Table className="h-3.5 w-3.5" />, label: 'Structured Insights' },
            { id: 'compare', icon: <Columns className="h-3.5 w-3.5" />, label: 'Compare Docs' },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`py-3 text-xs font-semibold uppercase tracking-wider border-b-2 transition-all flex items-center gap-1.5 ${
                activeTab === tab.id ? 'border-blue-500 text-white' : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              {tab.icon} {tab.label}
            </button>
          ))}
        </div>

        {/* Chat actions */}
        {activeTab === 'chat' && messages.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              onClick={exportChat}
              className="flex items-center gap-1.5 text-[11px] text-slate-400 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-800 px-2.5 py-1.5 rounded-lg transition-colors"
            >
              <Download className="h-3 w-3" /> Export
            </button>
            <button
              onClick={clearHistory}
              disabled={deletingHistory}
              className="flex items-center gap-1.5 text-[11px] text-slate-400 hover:text-red-400 bg-slate-900 hover:bg-slate-800 border border-slate-800 px-2.5 py-1.5 rounded-lg transition-colors"
            >
              <Trash2 className="h-3 w-3" /> Clear
            </button>
          </div>
        )}
      </div>

      {/* Active Document Banner */}
      {activeDocument && (
        <div className={`flex items-center gap-2.5 px-6 py-2 border-b shrink-0 ${
          isDocScope ? 'bg-green-900/10 border-green-900/20' : 'bg-slate-900/50 border-slate-800'
        }`}>
          {isDocScope
            ? <FileCheck className="h-3.5 w-3.5 text-green-400 shrink-0" />
            : <Globe className="h-3.5 w-3.5 text-blue-400 shrink-0" />
          }
          <p className="text-xs font-medium text-slate-300">
            {isDocScope ? (
              <>Chatting with: <span className="text-green-400">{activeDocument.fileName}</span></>
            ) : (
              <>Searching across <span className="text-blue-400">all {documents.length} documents</span> · Focus: <span className="text-slate-400">{activeDocument.fileName}</span></>
            )}
          </p>
          <span className={`ml-auto text-[10px] px-2 py-0.5 rounded-full font-medium ${
            isDocScope ? 'bg-green-900/30 text-green-400 border border-green-800/30' : 'bg-blue-900/30 text-blue-400 border border-blue-800/30'
          }`}>
            {isDocScope ? '📄 This Doc' : `📚 ${documents.length} Docs`}
          </span>
        </div>
      )}

      {/* TAB: CHAT */}
      {activeTab === 'chat' && (
        <div className="flex-1 flex overflow-hidden">
          <div className="flex-1 flex flex-col overflow-hidden relative">
            <div className="flex-1 overflow-y-auto w-full flex flex-col">

              {/* History loading skeleton */}
              {historyLoading && (
                <div className="max-w-4xl mx-auto w-full px-6 py-6 space-y-4">
                  {[1, 2, 3].map(i => (
                    <div key={i} className={`flex ${i % 2 === 0 ? 'justify-end' : 'justify-start'}`}>
                      <div className={`h-12 rounded-2xl animate-pulse bg-slate-800 ${i % 2 === 0 ? 'w-48' : 'w-72'}`} />
                    </div>
                  ))}
                  <div className="flex items-center justify-center gap-2 text-slate-600 text-xs">
                    <History className="h-3 w-3" /> Loading conversation history...
                  </div>
                </div>
              )}

              {/* Empty State */}
              {!historyLoading && messages.length === 0 && (
                <div className="flex-1 flex flex-col items-center justify-center px-6 max-w-4xl mx-auto w-full pb-24">
                  <div className="bg-blue-500 rounded-2xl p-4 mb-5 shadow-[0_0_40px_rgba(59,130,246,0.3)]">
                    <Sparkles className="h-9 w-9 text-white" />
                  </div>
                  <h1 className="text-2xl font-bold text-white mb-2">DocuMind AI Assistant</h1>

                  {!activeDocument ? (
                    <div className="text-center">
                      <p className="text-slate-400 text-sm max-w-md mb-6">
                        Upload your first PDF in the sidebar to start asking questions.
                      </p>
                      <div className="bg-slate-900/50 border border-dashed border-slate-700 rounded-xl p-6 text-slate-500 text-sm">
                        ⬆️ Use the sidebar to upload a PDF document
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="text-slate-400 text-center text-sm max-w-md mb-8">
                        Ask anything about <span className="text-blue-400 font-medium">"{activeDocument.fileName}"</span> or use a quick action below.
                      </p>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 w-full mb-6">
                        {ACTION_CARDS.map((card, i) => (
                          <button
                            key={i}
                            onClick={() => sendMessage(card.prompt)}
                            disabled={activeDocument.status !== 'ready'}
                            className="bg-slate-900/50 border border-slate-800 hover:border-blue-600/50 hover:bg-slate-800/60 rounded-xl p-4 cursor-pointer transition-all text-left disabled:opacity-40 disabled:cursor-not-allowed group"
                          >
                            <div className="flex items-center gap-2 mb-1.5">
                              {card.icon}
                              <h3 className="text-sm font-semibold text-slate-200 group-hover:text-white transition-colors">{card.title}</h3>
                            </div>
                            <p className="text-xs text-slate-500 leading-relaxed group-hover:text-slate-400 transition-colors">{card.desc}</p>
                          </button>
                        ))}
                      </div>

                      {/* Suggested questions based on category */}
                      <div className="w-full">
                        <p className="text-xs text-slate-500 mb-2 font-medium tracking-wider uppercase">Or try:</p>
                        <div className="flex flex-wrap gap-2">
                          {getSuggestedQuestions().map((q, i) => (
                            <button
                              key={i}
                              onClick={() => sendMessage(q)}
                              disabled={activeDocument.status !== 'ready'}
                              className="text-xs text-slate-400 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-slate-600 px-3 py-1.5 rounded-full transition-colors disabled:opacity-40"
                            >
                              {q}
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Messages */}
              {!historyLoading && messages.length > 0 && (
                <div className="max-w-4xl mx-auto w-full px-6 py-6 space-y-5 pb-36">
                  {messages.map((msg, i) => (
                    <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      {msg.role === 'assistant' && (
                        <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center mr-3 shrink-0 mt-1">
                          <Sparkles className="h-3.5 w-3.5 text-white" />
                        </div>
                      )}

                      <div className="flex flex-col max-w-2xl w-full">
                        <div className={`px-5 py-4 rounded-2xl text-base leading-relaxed ${
                          msg.role === 'user'
                            ? 'bg-blue-600 text-white rounded-br-sm'
                            : 'bg-slate-900 border border-slate-800 text-slate-100 rounded-bl-sm'
                        }`}>
                          {msg.role === 'user' ? (
                            <p className="whitespace-pre-wrap">{msg.content}</p>
                          ) : (
                            <div className="space-y-3 font-sans text-[15px] text-slate-200">
                              <ReactMarkdown
                                remarkPlugins={[remarkGfm]}
                                components={{
                                  p: ({ children }) => <p className="mb-3 last:mb-0 leading-relaxed">{children}</p>,
                                  ul: ({ children }) => <ul className="list-disc pl-6 mb-3 space-y-1.5">{children}</ul>,
                                  ol: ({ children }) => <ol className="list-decimal pl-6 mb-3 space-y-1.5">{children}</ol>,
                                  li: ({ children }) => <li className="text-slate-300">{children}</li>,
                                  h1: ({ children }) => <h1 className="text-xl font-bold text-white mt-4 mb-2">{children}</h1>,
                                  h2: ({ children }) => <h2 className="text-lg font-semibold text-white mt-3.5 mb-2">{children}</h2>,
                                  h3: ({ children }) => <h3 className="text-base font-semibold text-slate-200 mt-3 mb-1.5">{children}</h3>,
                                  strong: ({ children }) => <strong className="font-bold text-white">{children}</strong>,
                                  code: ({ children }) => <code className="bg-slate-950 px-1.5 py-0.5 rounded text-blue-400 font-mono text-sm">{children}</code>,
                                  blockquote: ({ children }) => <blockquote className="border-l-4 border-slate-700 pl-4 italic text-slate-400 my-3">{children}</blockquote>,
                                }}
                              >
                                {msg.content}
                              </ReactMarkdown>
                            </div>
                          )}

                          {/* Citation chips */}
                          {msg.sources && msg.sources.length > 0 && (
                            <div className="mt-3 pt-3 border-t border-slate-800/50">
                              <p className="text-xs text-slate-400 mb-2 font-medium">📎 Sources:</p>
                              <div className="flex flex-wrap gap-1.5">
                                {msg.sources.map((src, idx) => (
                                  <div key={idx} className="flex items-center gap-1.5 bg-slate-950 hover:bg-slate-900 px-2.5 py-1 rounded-full border border-slate-800 hover:border-blue-700/50 text-xs text-slate-300 cursor-default transition-colors">
                                    <FileText className="h-3 w-3 text-blue-400" />
                                    {src}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Confidence + Trace */}
                        {msg.role === 'assistant' && (
                          <div className="flex items-center gap-3 mt-1.5 px-1 flex-wrap">
                            <ConfidenceBadge level={msg.confidence} />
                            {msg.retrievalTrace && (
                              <button
                                onClick={() => {
                                  setSelectedTrace(msg.retrievalTrace || null)
                                  setSelectedCritique(msg.critiqueStatus || null)
                                }}
                                className="text-[10px] text-blue-400 hover:underline flex items-center gap-1"
                              >
                                <Layers className="h-3 w-3" /> View Retrieval Trace
                              </button>
                            )}
                            {msg.critiqueStatus === 'revised' && (
                              <span className="text-[10px] text-yellow-500 flex items-center gap-1">
                                <AlertCircle className="h-3 w-3" /> Self-Critique revised answer
                              </span>
                            )}
                            {msg.critiqueStatus === 'passed' && (
                              <span className="text-[10px] text-green-500 flex items-center gap-1">
                                <Check className="h-3 w-3" /> Grounding verified
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}

                  {loading && (
                    <div className="flex justify-start">
                      <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center mr-3 shrink-0 mt-1">
                        <Sparkles className="h-3.5 w-3.5 text-white" />
                      </div>
                      <div className="bg-slate-900 border border-slate-800 px-4 py-3.5 rounded-2xl rounded-bl-sm">
                        <div className="flex items-center gap-2">
                          <div className="flex items-center gap-1">
                            <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" />
                            <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce [animation-delay:0.15s]" />
                            <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce [animation-delay:0.3s]" />
                          </div>
                          <span className="text-xs text-slate-500">
                            {loadingPhase === 'searching' ? 'Searching documents...' : 'Generating answer...'}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>
              )}
            </div>

            {/* Input Box */}
            <div className="px-6 pb-5 pt-2 bg-gradient-to-t from-[#0B1120] via-[#0B1120]/95 to-transparent shrink-0 absolute bottom-0 left-0 right-0">
              <div className="max-w-4xl mx-auto w-full relative">
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      sendMessage()
                    }
                  }}
                  placeholder={
                    !activeDocument
                      ? 'Upload a document to start asking questions...'
                      : isDocScope
                        ? `Ask anything about ${activeDocument.fileName}...`
                        : 'Ask anything across all your documents...'
                  }
                  disabled={loading}
                  className="w-full bg-slate-900 border border-slate-700 hover:border-slate-600 focus:border-blue-500 rounded-xl pl-4 pr-14 py-4 text-base text-white placeholder-slate-500 outline-none resize-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  rows={1}
                  style={{ minHeight: '56px' }}
                />
                <button
                  onClick={() => sendMessage()}
                  disabled={loading || !input.trim()}
                  className="absolute right-3 top-3 p-2 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-600 text-white rounded-lg transition-colors"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </button>

                <div className="absolute -bottom-5 left-0 w-full flex justify-between items-center px-1">
                  <div className="flex items-center gap-1.5 text-[10px] text-slate-600">
                    Press <kbd className="bg-slate-800 px-1.5 py-0.5 rounded border border-slate-700 text-slate-500">Enter</kbd> to send
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] font-medium">
                    <span className={`flex items-center gap-1 ${isDocScope ? 'text-green-500' : 'text-blue-400'}`}>
                      <Sparkles className="h-3 w-3" />
                      {isDocScope ? 'Hybrid RAG + Memory · Single Doc' : 'Hybrid RAG + Memory · All Docs'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT: RETRIEVAL TRACE PANEL */}
          {selectedTrace && (
            <div className="w-80 border-l border-slate-800 bg-slate-950 flex flex-col h-full overflow-hidden shrink-0">
              <div className="p-4 border-b border-slate-800 flex justify-between items-center shrink-0">
                <div className="flex items-center gap-1.5">
                  <BarChart2 className="h-4 w-4 text-blue-400" />
                  <span className="text-sm font-semibold text-white">Retrieval Trace</span>
                </div>
                <button onClick={() => setSelectedTrace(null)} className="text-slate-500 hover:text-white text-xs">Close ✕</button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                <div className="bg-slate-900 border border-slate-800 rounded-lg p-3">
                  <span className="text-xs font-semibold text-slate-400">Grounding Status:</span>
                  <div className="mt-2 flex items-center gap-1.5">
                    {selectedCritique === 'revised' ? (
                      <>
                        <div className="w-2.5 h-2.5 rounded-full bg-yellow-500 animate-pulse" />
                        <span className="text-xs text-yellow-500 font-semibold">Hallucination corrected</span>
                      </>
                    ) : (
                      <>
                        <div className="w-2.5 h-2.5 rounded-full bg-green-500" />
                        <span className="text-xs text-green-500 font-semibold">Answer fully grounded</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="text-xs font-bold text-slate-500 tracking-wider">RETRIEVED CHUNKS ({selectedTrace.length})</div>

                {selectedTrace.map((chunk, idx) => (
                  <div key={idx} className="bg-slate-900 border border-slate-800 rounded-lg p-3 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] text-blue-400 font-bold truncate max-w-[130px]">{chunk.fileName}</span>
                      <span className="text-[10px] bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded">Page {chunk.pageNumber}</span>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-relaxed font-sans">{chunk.text}</p>
                    <div className="text-[10px] text-slate-500 text-right">RRF Score: {(chunk.score || 0).toFixed(4)}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB: STRUCTURED INSIGHTS */}
      {activeTab === 'extraction' && (
        <div className="flex-1 overflow-y-auto p-6 max-w-4xl mx-auto w-full">
          {!activeDocument ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <Table className="h-12 w-12 text-slate-700 mb-4" />
              <h2 className="text-white font-semibold mb-1">No Active Document</h2>
              <p className="text-slate-500 text-sm max-w-xs">Select a document in the sidebar to unlock structured data extraction.</p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex justify-between items-center bg-slate-900 border border-slate-800 rounded-xl p-4">
                <div>
                  <h2 className="text-white font-semibold text-sm">Metadata & Entities Extraction</h2>
                  <p className="text-xs text-slate-500 mt-0.5">Run Gemini structured parsing to extract dates, figures, and clauses.</p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={runExtraction}
                    disabled={extractionLoading}
                    className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-4 py-2 rounded-lg flex items-center gap-1.5 transition-colors disabled:opacity-50"
                  >
                    {extractionLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                    Extract Data
                  </button>
                  {extractedData && (
                    <button
                      onClick={() => exportToCSV(extractedData)}
                      className="bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors"
                    >
                      Export CSV
                    </button>
                  )}
                </div>
              </div>

              {extractionLoading && (
                <div className="text-center py-20">
                  <Loader2 className="h-8 w-8 text-blue-500 animate-spin mx-auto mb-4" />
                  <p className="text-slate-400 text-sm">Gemini is parsing your document...</p>
                </div>
              )}

              {extractedData && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[
                    { key: 'dates', title: 'Key Dates', icon: <ListTodo className="h-4 w-4 text-blue-400" />, render: (d: any) => <><span className="text-white font-semibold">{d.date}</span><p className="text-slate-400 mt-0.5">{d.description}</p></> },
                    { key: 'figures', title: 'Financials & Figures', icon: <BarChart2 className="h-4 w-4 text-green-400" />, render: (d: any) => <><span className="text-white font-semibold">{d.amount}</span><p className="text-slate-400 mt-0.5">{d.description}</p></> },
                    { key: 'entities', title: 'Entities & Names', icon: <Globe className="h-4 w-4 text-red-400" />, render: (d: any) => <><span className="text-white font-semibold">{d.name}</span><span className="ml-2 text-[9px] bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded uppercase font-bold">{d.type}</span><p className="text-slate-400 mt-0.5">{d.description}</p></> },
                    { key: 'clauses', title: 'Key Clauses', icon: <Cpu className="h-4 w-4 text-purple-400" />, render: (d: any) => <><span className="text-white font-semibold">{d.title}</span><p className="text-slate-400 mt-0.5">{d.summary}</p></> },
                  ].map(section => (
                    <div key={section.key} className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                      <h3 className="text-white font-semibold text-xs uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1">
                        {section.icon} {section.title}
                      </h3>
                      <div className="space-y-2.5">
                        {(extractedData[section.key] || []).length === 0 ? (
                          <p className="text-slate-600 text-xs">None found in this document.</p>
                        ) : (
                          (extractedData[section.key] || []).map((d: any, idx: number) => (
                            <div key={idx} className="border-b border-slate-800/80 pb-2 text-xs last:border-0">
                              {section.render(d)}
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB: COMPARE */}
      {activeTab === 'compare' && (
        <div className="flex-1 overflow-y-auto p-6 max-w-4xl mx-auto w-full">
          {!activeDocument ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <Columns className="h-12 w-12 text-slate-700 mb-4" />
              <h2 className="text-white font-semibold mb-1">No Active Document</h2>
              <p className="text-slate-500 text-sm max-w-xs">Select a document in the sidebar, then choose another to compare.</p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-white font-semibold text-sm">Compare Documents</h2>
                  <p className="text-xs text-slate-500 mt-0.5">Find similarities, differences, and term changes between two documents.</p>
                </div>
                <div className="flex gap-2">
                  <select
                    value={compareWithId}
                    onChange={(e) => setCompareWithId(e.target.value)}
                    className="bg-slate-950 border border-slate-700 text-xs text-white rounded-lg px-3 py-2 outline-none focus:border-blue-500"
                  >
                    <option value="">Choose document to compare...</option>
                    {documents.filter((d) => d._id !== activeDocument._id && d.status === 'ready').map((d) => (
                      <option key={d._id} value={d._id}>{d.fileName}</option>
                    ))}
                  </select>
                  <button
                    onClick={runComparison}
                    disabled={compareLoading || !compareWithId}
                    className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-lg flex items-center gap-1.5 transition-colors"
                  >
                    {compareLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Columns className="h-3.5 w-3.5" />}
                    Compare
                  </button>
                </div>
              </div>

              {compareLoading && (
                <div className="text-center py-20">
                  <Loader2 className="h-8 w-8 text-blue-500 animate-spin mx-auto mb-4" />
                  <p className="text-slate-400 text-sm">Running semantic document comparison...</p>
                </div>
              )}

              {compareData && (
                <div className="space-y-5">
                  <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                    <span className="text-slate-400 text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5 mb-2">
                      <Info className="h-4 w-4 text-blue-400" /> Comparison Summary
                    </span>
                    <p className="text-sm text-slate-200 leading-relaxed">{compareData.comparison.summary}</p>
                  </div>

                  <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                    <span className="text-slate-400 text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5 mb-4">
                      <Columns className="h-4 w-4 text-red-400" /> Key Differences
                    </span>
                    <div className="space-y-4">
                      {(compareData.comparison.differences || []).map((diff: any, idx: number) => (
                        <div key={idx} className="border border-slate-800 rounded-lg p-3 space-y-2 bg-slate-950/50">
                          <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider">{diff.topic}</span>
                          <div className="grid grid-cols-2 gap-4 text-xs">
                            <div className="space-y-1">
                              <span className="text-[10px] text-slate-500">{compareData.doc1Name}</span>
                              <p className="text-red-300">{diff.doc1Value}</p>
                            </div>
                            <div className="space-y-1">
                              <span className="text-[10px] text-slate-500">{compareData.doc2Name}</span>
                              <p className="text-green-300">{diff.doc2Value}</p>
                            </div>
                          </div>
                          <div className="text-[10px] text-slate-500 border-t border-slate-800/80 pt-1.5 flex items-center gap-1">
                            <ArrowRight className="h-3 w-3 text-blue-400" /> {diff.significance}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                    <span className="text-slate-400 text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5 mb-3">
                      <FileCheck className="h-4 w-4 text-green-400" /> Similarities
                    </span>
                    <div className="space-y-2">
                      {(compareData.comparison.similarities || []).map((sim: any, idx: number) => (
                        <div key={idx} className="border-b border-slate-800/80 pb-2 text-xs last:border-0">
                          <span className="text-slate-200 font-semibold">{sim.topic}</span>
                          <p className="text-slate-400 mt-0.5">{sim.details}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}