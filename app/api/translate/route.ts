import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { generateBilingualSummary } from '@/lib/gemini'

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { summary } = await req.json()
  if (!summary) {
    return NextResponse.json({ error: 'Summary required' }, { status: 400 })
  }

  try {
    const result = await generateBilingualSummary(summary)
    return NextResponse.json(result)
  } catch (error) {
    return NextResponse.json(
      { error: 'Translation failed' },
      { status: 500 }
    )
  }
}