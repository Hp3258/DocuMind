import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import connectDB from '@/lib/mongodb'
import MessageModel from '@/lib/models/Message'

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session || !session.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const userId = (session.user as any).id
  const documentId = req.nextUrl.searchParams.get('documentId') || null

  try {
    await connectDB()

    const query: any = { userId }
    // null means "All Docs" scope; specific ID means single-doc scope
    query.documentId = documentId

    const messages = await MessageModel.find(query)
      .sort({ createdAt: 1 })
      .lean()

    return NextResponse.json({ messages: JSON.parse(JSON.stringify(messages)) })
  } catch (error) {
    console.error('Failed to fetch chat history:', error)
    return NextResponse.json({ error: 'Failed to fetch history' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session || !session.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const userId = (session.user as any).id
  const documentId = req.nextUrl.searchParams.get('documentId') || null

  try {
    await connectDB()
    await MessageModel.deleteMany({ userId, documentId })
    return NextResponse.json({ success: true })
  } catch (error) {
    return NextResponse.json({ error: 'Failed to clear history' }, { status: 500 })
  }
}
