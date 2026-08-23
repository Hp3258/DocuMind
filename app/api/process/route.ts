import { NextRequest } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import connectDB from '@/lib/mongodb'
import DocumentModel from '@/lib/models/Document'
import { extractTextFromPDF } from '@/lib/extractText'
import { generateSummary } from '@/lib/gemini'
import { chunkText } from '@/lib/chunking'
import { generateEmbedding } from '@/lib/embeddings'
import ChunkModel from '@/lib/models/Chunk'

export const maxDuration = 300 // 5 minute timeout for large PDFs

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)

  if (!session || !session.user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 })
  }

  const { documentId } = await req.json()
  if (!documentId) {
    return new Response(JSON.stringify({ error: 'documentId required' }), { status: 400 })
  }

  const encoder = new TextEncoder()

  // SSE stream helper
  const stream = new TransformStream()
  const writer = stream.writable.getWriter()

  const sendEvent = async (data: object) => {
    try {
      await writer.write(encoder.encode(`data: ${JSON.stringify(data)}\n\n`))
    } catch {
      // stream may have been closed
    }
  }

  // Run processing in background and stream progress
  const runProcessing = async () => {
    try {
      await connectDB()

      const document = await DocumentModel.findById(documentId)
      if (!document) {
        await sendEvent({ step: 0, status: 'error', message: 'Document not found' })
        await writer.close()
        return
      }

      // Verify ownership
      if (document.userId !== (session.user as any).id) {
        await sendEvent({ step: 0, status: 'error', message: 'Unauthorized' })
        await writer.close()
        return
      }

      document.status = 'processing'
      await document.save()

      // Step 1: PDF uploaded (already done)
      await sendEvent({ step: 1, status: 'done', message: '✅ PDF uploaded to Cloudinary' })

      // Step 2: Extract text
      await sendEvent({ step: 2, status: 'loading', message: '⏳ Extracting text from PDF...' })
      let pagesText
      try {
        pagesText = await extractTextFromPDF(document.fileUrl)
      } catch (err: any) {
        await sendEvent({ step: 2, status: 'error', message: `Text extraction failed: ${err.message}` })
        document.status = 'failed'
        await document.save()
        await writer.close()
        return
      }

      const fullText = pagesText.map((p: any) => p.text).join('\n')
      const pageCount = pagesText.length
      document.extractedText = fullText
      document.pageCount = pageCount
      await sendEvent({ step: 2, status: 'done', message: `✅ Text extracted (${pageCount} pages found)` })

      // Step 3: Generate AI summary
      await sendEvent({ step: 3, status: 'loading', message: '⏳ Generating AI summary...' })
      let analysis: any = {}
      try {
        analysis = await generateSummary(fullText)
        document.summary = JSON.stringify(analysis)
      } catch (err: any) {
        // Don't fail the whole process if summary fails
        console.error('Summary generation failed:', err)
        document.summary = JSON.stringify({ summary: 'Summary unavailable', documentType: 'Unknown', keyDates: [], keyPoints: [] })
      }
      await sendEvent({ step: 3, status: 'done', message: '✅ AI summary and classification generated' })

      // Step 4: Chunk text
      await sendEvent({ step: 4, status: 'loading', message: '⏳ Chunking document...' })
      const chunkDocs: any[] = []
      let totalChunkIndex = 0

      for (const page of pagesText) {
        const textChunks = chunkText(page.text)
        for (let i = 0; i < textChunks.length; i++) {
          const trimmedChunk = textChunks[i].trim()
          if (!trimmedChunk) continue
          chunkDocs.push({
            documentId: document._id.toString(),
            userId: (session.user as any).id,
            text: trimmedChunk,
            chunkIndex: totalChunkIndex++,
            pageNumber: page.pageNumber,
            // embedding added below
          })
        }
      }

      document.chunkCount = chunkDocs.length
      await sendEvent({ step: 4, status: 'done', message: `✅ ${chunkDocs.length} chunks created` })

      // Step 5: Generate embeddings with progress
      await sendEvent({ step: 5, status: 'loading', message: `⏳ Generating embeddings (0%)...`, progress: 0 })

      const embeddedChunks: any[] = []
      for (let i = 0; i < chunkDocs.length; i++) {
        try {
          const embedding = await generateEmbedding(chunkDocs[i].text)
          embeddedChunks.push({ ...chunkDocs[i], embedding })
        } catch (embErr: any) {
          console.error(`Embedding failed for chunk ${i}:`, embErr)
          // If rate limited, wait and retry once
          if (embErr?.status === 429 || embErr?.message?.includes('429')) {
            await new Promise(resolve => setTimeout(resolve, 5000))
            try {
              const embedding = await generateEmbedding(chunkDocs[i].text)
              embeddedChunks.push({ ...chunkDocs[i], embedding })
            } catch {
              // Skip this chunk on second failure
            }
          }
        }

        const progress = Math.round(((i + 1) / chunkDocs.length) * 100)
        if (progress % 10 === 0 || i === chunkDocs.length - 1) {
          await sendEvent({
            step: 5,
            status: progress === 100 ? 'done' : 'loading',
            message: progress === 100 ? `✅ Embeddings generated (${embeddedChunks.length} chunks)` : `⏳ Generating embeddings (${progress}%)...`,
            progress,
          })
        }
      }

      // Step 6: Save to database
      await sendEvent({ step: 6, status: 'loading', message: '⏳ Saving to database...' })
      if (embeddedChunks.length > 0) {
        await ChunkModel.insertMany(embeddedChunks)
      }

      document.status = 'ready'
      await document.save()

      await sendEvent({
        step: 6,
        status: 'done',
        message: '✅ Document ready to chat!',
        document: {
          _id: document._id.toString(),
          fileName: document.fileName,
          status: 'ready',
          pageCount,
          chunkCount: embeddedChunks.length,
          summary: document.summary,
        },
      })

    } catch (error: any) {
      console.error('Processing pipeline failed:', error)
      await sendEvent({
        step: 0,
        status: 'error',
        message: error?.status === 429
          ? 'AI processing limit reached. Please wait a moment and re-upload.'
          : 'Document processing failed. Please try again.',
      })
      try {
        await connectDB()
        await DocumentModel.findByIdAndUpdate(documentId, { status: 'failed' })
      } catch {}
    } finally {
      try {
        await writer.close()
      } catch {}
    }
  }

  // Kick off the processing without awaiting it
  runProcessing()

  return new Response(stream.readable, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  })
}