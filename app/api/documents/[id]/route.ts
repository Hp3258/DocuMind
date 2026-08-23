import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import connectDB from '@/lib/mongodb'
import DocumentModel from '@/lib/models/Document'
import ChunkModel from '@/lib/models/Chunk'
import MessageModel from '@/lib/models/Message'

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)
  if (!session || !session.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id: documentId } = await params
  const userId = (session.user as any).id

  if (!documentId) {
    return NextResponse.json({ error: 'Document ID required' }, { status: 400 })
  }

  try {
    await connectDB()

    // Verify ownership before deletion
    const document = await DocumentModel.findOne({ _id: documentId, userId })
    if (!document) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 })
    }

    // Delete document, its chunks, and its chat history in parallel
    await Promise.all([
      DocumentModel.deleteOne({ _id: documentId, userId }),
      ChunkModel.deleteMany({ documentId, userId }),
      MessageModel.deleteMany({ documentId, userId }),
    ])

    return NextResponse.json({ success: true, message: 'Document deleted successfully' })
  } catch (error) {
    console.error('Delete failed:', error)
    return NextResponse.json({ error: 'Failed to delete document' }, { status: 500 })
  }
}
