import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { searchRelevantChunks } from '@/lib/vectorSearch'
import { geminiModel } from '@/lib/gemini'
import connectDB from '@/lib/mongodb'
import DocumentModel from '@/lib/models/Document'
import MessageModel from '@/lib/models/Message'

// Map RRF scores to confidence levels
function getConfidence(chunks: any[]): 'high' | 'medium' | 'low' {
  if (!chunks || chunks.length === 0) return 'low'
  const topScore = chunks[0]?.rrfScore || chunks[0]?.score || 0
  if (topScore > 0.012) return 'high'
  if (topScore > 0.006) return 'medium'
  return 'low'
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session || !session.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { question, documentId } = await req.json()
  if (!question || !question.trim()) {
    return NextResponse.json({ error: 'Question required' }, { status: 400 })
  }

  const userId = (session.user as any).id
  const scopedDocId = documentId || null

  try {
    await connectDB()

    // 1. Fetch last 6 messages for conversation memory
    const historyDocs = await MessageModel.find({ userId, documentId: scopedDocId })
      .sort({ createdAt: -1 })
      .limit(6)
      .lean()

    const recentHistory = historyDocs.reverse()

    // 2. Query Rewriting — build a richer search query that includes recent context
    let searchOptimizedQuery = question
    try {
      const contextSummary = recentHistory
        .slice(-3)
        .map((m: any) => `${m.role}: ${m.content.slice(0, 200)}`)
        .join('\n')

      const rewritePrompt = `You are a search query optimizer. Based on the conversation history and the user's new question, rewrite the question to be a standalone, search-optimized query for finding relevant document chunks. Return ONLY the optimized query, no explanation.

${contextSummary ? `Conversation History:\n${contextSummary}\n` : ''}
New Question: ${question}
Optimized Search Query:`

      const rewriteResult = await geminiModel.generateContent(rewritePrompt)
      const rewritten = rewriteResult.response.text().trim()
      if (rewritten && rewritten.length > 0) {
        searchOptimizedQuery = rewritten
      }
    } catch (err) {
      console.error('Query rewrite failed, using original:', err)
    }

    // 3. Hybrid Search (Vector + Lexical RRF)
    const relevantChunks = await searchRelevantChunks(
      searchOptimizedQuery,
      userId,
      6,
      scopedDocId || undefined
    )

    if (relevantChunks.length === 0) {
      const noResultAnswer = scopedDocId
        ? 'No relevant information found in this document. The document may still be processing or the question may be out of scope.'
        : 'No relevant information found in your documents. Try uploading a document first.'

      // Save the exchange even for empty results
      await MessageModel.create({ userId, documentId: scopedDocId, role: 'user', content: question })
      await MessageModel.create({ userId, documentId: scopedDocId, role: 'assistant', content: noResultAnswer, sources: [], confidence: 'low' })

      return NextResponse.json({ answer: noResultAnswer, sources: [], confidence: 'low', chunksUsed: 0 })
    }

    // 4. Build context and doc map
    const context = relevantChunks
      .map((chunk: any, i: number) => `[Source ${i + 1} | Doc: "${chunk.fileName || 'Document'}" | Page ${chunk.pageNumber || 'N/A'}]: ${chunk.text}`)
      .join('\n\n')

    const docIds = [...new Set(relevantChunks.map((c: any) => c.documentId))]
    const docs = await DocumentModel.find({ _id: { $in: docIds } }).lean()
    const docMap: Record<string, string> = {}
    docs.forEach((d: any) => { docMap[d._id.toString()] = d.fileName })

    // 5. Build conversation history for Gemini
    const conversationHistory = recentHistory.map((m: any) => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: m.content }],
    }))

    const scopeNote = scopedDocId ? `the document "${docs[0]?.fileName || 'the specified document'}"` : "the user's document library"

    // 6. Generate answer with conversation context
    const systemPrompt = `You are DocuMind, a precise document assistant. Answer the user's question using ONLY the provided context from ${scopeNote}.

Rules:
- Be concise and precise
- If the answer spans multiple pages or documents, synthesize clearly
- ALWAYS end your answer with citations in this exact format:
  📄 Sources: [filename] (Page [number]) — repeat for each source used
- If information comes from multiple pages: 📄 Sources: Contract.pdf (Pages 3, 7) | Report.pdf (Page 12)
- Never make up information not in the context

Context from documents:
${context}`

    const chat = geminiModel.startChat({
      history: [
        { role: 'user', parts: [{ text: systemPrompt }] },
        { role: 'model', parts: [{ text: 'Understood. I will answer based only on the provided document context and always include source citations.' }] },
        ...conversationHistory,
      ],
    })

    const chatResult = await chat.sendMessage(question)
    let answer = chatResult.response.text()

    // 7. Self-Critique / Hallucination Check
    let critiqueStatus = 'passed'
    try {
      const critiquePrompt = `You are a rigorous fact-checker. Compare the answer below against the document context. Check for hallucinations (claims NOT in the context). Return ONLY valid JSON:
{
  "isGrounded": true,
  "revisedAnswer": "the original answer if correct, or corrected answer if hallucination found"
}

Context:
${context}

Proposed Answer:
${answer}`

      const critiqueResult = await geminiModel.generateContent(critiquePrompt)
      const critiqueText = critiqueResult.response.text()
      const cleaned = critiqueText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
      const critiqueJson = JSON.parse(cleaned)

      if (critiqueJson.revisedAnswer && critiqueJson.revisedAnswer !== answer) {
        answer = critiqueJson.revisedAnswer
        critiqueStatus = 'revised'
      }
    } catch (err) {
      console.error('Self-critique failed:', err)
    }

    // 8. Build structured citations
    const pagesBydoc: Record<string, Set<number>> = {}
    relevantChunks.forEach((c: any) => {
      const fname = docMap[c.documentId?.toString()] || 'Document'
      if (!pagesBydoc[fname]) pagesBydoc[fname] = new Set()
      if (c.pageNumber) pagesBydoc[fname].add(c.pageNumber)
    })

    const sources = Object.entries(pagesBydoc).map(([fname, pages]) => {
      const sortedPages = [...pages].sort((a, b) => a - b)
      if (sortedPages.length === 1) return `${fname} (Page ${sortedPages[0]})`
      return `${fname} (Pages ${sortedPages.join(', ')})`
    })

    const uniqueSources = [...new Set(sources)]

    // 9. Build retrieval trace
    const retrievalTrace = relevantChunks.map((c: any) => ({
      fileName: docMap[c.documentId?.toString()] || 'Unknown',
      pageNumber: c.pageNumber || 'N/A',
      text: c.text,
      score: c.rrfScore || c.score || 0,
    }))

    // 10. Compute confidence
    const confidence = getConfidence(relevantChunks)

    // 11. Persist messages to DB
    await MessageModel.create({ userId, documentId: scopedDocId, role: 'user', content: question })
    await MessageModel.create({
      userId,
      documentId: scopedDocId,
      role: 'assistant',
      content: answer,
      sources: uniqueSources,
      confidence,
      critiqueStatus,
    })

    return NextResponse.json({
      answer,
      sources: uniqueSources,
      chunksUsed: relevantChunks.length,
      retrievalTrace,
      critiqueStatus,
      confidence,
    })

  } catch (error: any) {
    console.error('Chat error:', error)

    // Handle Gemini rate limiting gracefully
    if (error?.status === 429 || error?.message?.includes('429')) {
      return NextResponse.json(
        { error: 'Processing limit reached. Please wait a moment and try again.' },
        { status: 429 }
      )
    }

    return NextResponse.json(
      { error: 'AI service encountered an error. Please try again.' },
      { status: 500 }
    )
  }
}