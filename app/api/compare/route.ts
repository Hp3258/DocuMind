import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import connectDB from '@/lib/mongodb'
import DocumentModel from '@/lib/models/Document'
import { geminiModel } from '@/lib/gemini'

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session || !session.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { docId1, docId2 } = await req.json()
  if (!docId1 || !docId2) {
    return NextResponse.json({ error: 'Both docId1 and docId2 are required' }, { status: 400 })
  }

  try {
    await connectDB()
    const docs = await DocumentModel.find({
      _id: { $in: [docId1, docId2] },
      userId: (session.user as any).id,
    }).lean()

    if (docs.length < 2) {
      return NextResponse.json({ error: 'One or both documents not found' }, { status: 404 })
    }

    const doc1 = docs.find((d: any) => d._id.toString() === docId1)
    const doc2 = docs.find((d: any) => d._id.toString() === docId2)

    const prompt = `You are an expert contract and document analyst. Compare the following two documents.
Identify key differences, similarities, and highlights in each category (Scope, Terms/Durations, Financials, Liability/Risk).
Return ONLY valid JSON in this exact structure, with no extra text:
{
  "similarities": [
    {"topic": "Topic Name", "details": "How they are similar"}
  ],
  "differences": [
    {"topic": "Topic Name", "doc1Value": "Value in Doc 1", "doc2Value": "Value in Doc 2", "significance": "Importance of difference"}
  ],
  "summary": "High-level comparative analysis summary (2-3 sentences)"
}

Document 1 (${doc1.fileName}):
${(doc1.extractedText || '').slice(0, 10000)}

Document 2 (${doc2.fileName}):
${(doc2.extractedText || '').slice(0, 10000)}`

    const result = await geminiModel.generateContent(prompt)
    const responseText = result.response.text()
    const cleaned = responseText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
    const comparison = JSON.parse(cleaned)

    return NextResponse.json({ comparison, doc1Name: doc1.fileName, doc2Name: doc2.fileName })
  } catch (error) {
    console.error('Comparison failed:', error)
    return NextResponse.json({ error: 'Comparison failed' }, { status: 500 })
  }
}
