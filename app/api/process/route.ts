import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import connectDB from '@/lib/mongodb'
import DocumentModel from '@/lib/models/Document'
import { extractTextFromPDF } from '@/lib/extractText'
import { generateSummary } from '@/lib/gemini'
import { chunkText } from '@/lib/chunking'
import { generateEmbedding } from '@/lib/embeddings'
import ChunkModel from '@/lib/models/Chunk'

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)

  if (!session || !session.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { documentId } = await req.json()

  if (!documentId) {
    return NextResponse.json({ error: 'documentId required' }, { status: 400 })
  }

  try {
    await connectDB()

    const document = await DocumentModel.findById(documentId)

    if (!document) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 })
    }

    document.status = 'processing'
    await document.save()

    console.log('Extracting text from PDF...')
    const extractedText = await extractTextFromPDF(document.fileUrl)
    console.log('Text extracted, length:', extractedText.length)

    console.log('Generating summary with Gemini...')
    const analysis = await generateSummary(extractedText)
    console.log('Summary generated successfully')

    document.extractedText = extractedText
    document.summary = JSON.stringify(analysis)

    console.log('Chunking text...')
    const textChunks = chunkText(extractedText)
    console.log(`Created ${textChunks.length} chunks`)

    console.log('Generating embeddings...')
    const chunkDocs = []
    for (let i = 0; i < textChunks.length; i++) {
      const embedding = await generateEmbedding(textChunks[i])
      chunkDocs.push({
        documentId: document._id.toString(),
        userId: (session.user as any).id,
        text: textChunks[i],
        embedding: embedding,
        chunkIndex: i,
      })
      console.log(`Embedded chunk ${i + 1}/${textChunks.length}`)
    }

    await ChunkModel.insertMany(chunkDocs)
    console.log('All chunks saved to database')

    document.status = 'ready'
    await document.save()

    return NextResponse.json({ document, analysis, chunksCreated: textChunks.length })
    
  } catch (error) {
    console.error('Processing failed:', error)

    await connectDB()
    await DocumentModel.findByIdAndUpdate(documentId, { status: 'failed' })

    return NextResponse.json(
      { error: 'Processing failed', details: String(error) },
      { status: 500 }
    )
  }
}