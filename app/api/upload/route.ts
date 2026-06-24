import { NextRequest, NextResponse } from 'next/server'
import { v2 as cloudinary } from 'cloudinary'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import connectDB from '@/lib/mongodb'
import DocumentModel from '@/lib/models/Document'

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
})

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)

  if (!session || !session.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const formData = await req.formData()
  const file = formData.get('file') as File

  if (!file) {
    return NextResponse.json({ error: 'No file provided' }, { status: 400 })
  }

  const bytes = await file.arrayBuffer()
  const buffer = Buffer.from(bytes)

  const uploadResult: any = await new Promise((resolve, reject) => {
    cloudinary.uploader
      .upload_stream(
        { 
        resource_type: 'raw', 
        folder: 'documind',
    },
        (error, result) => {
          if (error) reject(error)
          else resolve(result)
        }
      )
      .end(buffer)
  })

  try {
    await connectDB()
    console.log('MongoDB connected, attempting to save document...')

    const newDocument = await DocumentModel.create({
      userId: (session.user as any).id,
      fileName: file.name,
      fileUrl: uploadResult.secure_url,
      fileType: file.type,
      status: 'uploaded',
    })

    console.log('Document saved successfully:', newDocument._id)
    return NextResponse.json({ document: newDocument })
  } catch (dbError) {
    console.error('MongoDB save failed:', dbError)
    return NextResponse.json(
      { error: 'Database save failed', details: String(dbError) },
      { status: 500 }
    )
  }
}