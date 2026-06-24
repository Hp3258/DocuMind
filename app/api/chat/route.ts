import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { searchRelevantChunks } from '@/lib/vectorSearch'
import { geminiModel } from '@/lib/gemini'

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session || !session.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { question } = await req.json()
  if (!question) {
    return NextResponse.json({ error: 'Question required' }, { status: 400 })
  }

  const userId = (session.user as any).id

  const relevantChunks = await searchRelevantChunks(question, userId, 5)

  if (relevantChunks.length === 0) {
    return NextResponse.json({
      answer: 'No relevant information found in your documents. Try uploading more documents first.',
      sources: []
    })
  }

  const context = relevantChunks
    .map((chunk: any, i: number) => `[Source ${i + 1}]: ${chunk.text}`)
    .join('\n\n')

  const prompt = `You are a helpful document assistant. Answer the user's question using ONLY the provided context from their documents. If the answer is not in the context, say so clearly. Always cite which source number you used.

Context from user's documents:
${context}

User's question: ${question}

Answer:`

  const result = await geminiModel.generateContent(prompt)
  const answer = result.response.text()

  const sources = [...new Set(relevantChunks.map((c: any) => c.documentId))]

  return NextResponse.json({ answer, sources, chunksUsed: relevantChunks.length })
}