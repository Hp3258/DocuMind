'use client'

import { createContext, useContext, useState, useEffect, useCallback, ReactNode, Dispatch, SetStateAction } from 'react'

export interface ActiveDocument {
  _id: string
  fileName: string
  status: string
  summary?: string
}

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
  sources?: string[]
  retrievalTrace?: any[]
  critiqueStatus?: string
  confidence?: 'high' | 'medium' | 'low'
  _id?: string
  createdAt?: string
}

interface ChatContextType {
  activeDocument: ActiveDocument | null
  setActiveDocument: (doc: ActiveDocument | null) => void
  scope: 'all' | 'document'
  setScope: (scope: 'all' | 'document') => void
  documents: any[]
  setDocuments: (docs: any[]) => void
  refreshDocuments: () => Promise<void>
  // Chat history
  messages: ChatMessage[]
  setMessages: Dispatch<SetStateAction<ChatMessage[]>>
  historyLoading: boolean
}

const ChatContext = createContext<ChatContextType | null>(null)

export function ChatProvider({ children }: { children: ReactNode }) {
  const [activeDocument, setActiveDocumentState] = useState<ActiveDocument | null>(null)
  const [scope, setScopeState] = useState<'all' | 'document'>('all')
  const [documents, setDocuments] = useState<any[]>([])
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)

  // Load from localStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem('docuMind_activeDoc')
      if (saved) setActiveDocumentState(JSON.parse(saved))
      const savedScope = localStorage.getItem('docuMind_scope') as 'all' | 'document'
      if (savedScope) setScopeState(savedScope)
    } catch {}
    refreshDocuments()
  }, [])

  // Load chat history whenever activeDocument or scope changes
  useEffect(() => {
    loadChatHistory()
  }, [activeDocument?._id, scope])

  const loadChatHistory = async () => {
    setHistoryLoading(true)
    setMessages([])
    try {
      // For 'document' scope: load by documentId. For 'all' scope: no documentId (global)
      const docId = scope === 'document' && activeDocument ? activeDocument._id : null
      const url = docId
        ? `/api/chat/history?documentId=${docId}`
        : `/api/chat/history`

      const res = await fetch(url)
      if (res.ok) {
        const data = await res.json()
        // Map DB messages to ChatMessage interface
        const mapped: ChatMessage[] = (data.messages || []).map((m: any) => ({
          role: m.role,
          content: m.content,
          sources: m.sources || [],
          confidence: m.confidence || undefined,
          critiqueStatus: m.critiqueStatus || undefined,
          _id: m._id,
          createdAt: m.createdAt,
        }))
        setMessages(mapped)
      }
    } catch {
      setMessages([])
    } finally {
      setHistoryLoading(false)
    }
  }

  const setActiveDocument = (doc: ActiveDocument | null) => {
    setActiveDocumentState(doc)
    if (doc) {
      localStorage.setItem('docuMind_activeDoc', JSON.stringify(doc))
    } else {
      localStorage.removeItem('docuMind_activeDoc')
    }
  }

  const setScope = (s: 'all' | 'document') => {
    setScopeState(s)
    localStorage.setItem('docuMind_scope', s)
  }

  const refreshDocuments = useCallback(async () => {
    try {
      const res = await fetch('/api/documents')
      if (res.ok) {
        const data = await res.json()
        setDocuments(data.documents || [])
      }
    } catch {}
  }, [])

  return (
    <ChatContext.Provider value={{
      activeDocument,
      setActiveDocument,
      scope,
      setScope,
      documents,
      setDocuments,
      refreshDocuments,
      messages,
      setMessages,
      historyLoading,
    }}>
      {children}
    </ChatContext.Provider>
  )
}

export function useChatContext() {
  const ctx = useContext(ChatContext)
  if (!ctx) throw new Error('useChatContext must be used within ChatProvider')
  return ctx
}
