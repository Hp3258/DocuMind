import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { clusterUserDocuments } from '@/lib/clustering'

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions)

  if (!session || !session.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const userId = (session.user as any).id

  try {
    const result = await clusterUserDocuments(userId)
    return NextResponse.json(result)
  } catch (error) {
    console.error('Clustering failed:', error)
    return NextResponse.json(
      { error: 'Clustering failed', details: String(error) },
      { status: 500 }
    )
  }
}