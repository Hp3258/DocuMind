import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import connectDB from '@/lib/mongodb'
import DocumentModel from '@/lib/models/Document'
import { geminiModel } from '@/lib/gemini'

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session || !session.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const documentId = req.nextUrl.searchParams.get('documentId')
  if (!documentId) {
    return NextResponse.json({ error: 'documentId required' }, { status: 400 })
  }

  try {
    await connectDB()
    const doc = await DocumentModel.findOne({
      _id: documentId,
      userId: (session.user as any).id,
    }).lean()

    if (!doc) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 })
    }

    const text = doc.extractedText || ''
    if (!text) {
      return NextResponse.json({ error: 'Document text is empty or still processing' }, { status: 400 })
    }

    const prompt = `Analyze the following document text and extract structured data (Key Dates, Key Figures/Amounts, Key Entities/Names, and Important Clauses).
Return ONLY valid JSON in this exact structure, with no extra text:
{
  "entities": [
    {"name": "Entity Name", "type": "Company/Individual/Government/etc", "description": "Context of occurrence"}
  ],
  "figures": [
    {"amount": "$100,000 / 5% / etc", "description": "What this figure represents"}
  ],
  "dates": [
    {"date": "Date value", "description": "Significance of this date"}
  ],
  "clauses": [
    {"title": "Clause Title (e.g. Termination, Liability)", "summary": "One sentence summary of clause"}
  ]
}

Document Text:
${text.slice(0, 18000)}`

    const result = await geminiModel.generateContent(prompt)
    const responseText = result.response.text()
    const cleaned = responseText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
    const structuredData = JSON.parse(cleaned)

    return NextResponse.json({ structuredData })
  } catch (error) {
    console.error('Structured extraction failed:', error)
    return NextResponse.json({ error: 'Extraction failed' }, { status: 500 })
  }
}
