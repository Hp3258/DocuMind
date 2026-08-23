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

const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10MB
const ALLOWED_TYPES = ['application/pdf']

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)

  if (!session || !session.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let formData: FormData
  try {
    formData = await req.formData()
  } catch {
    return NextResponse.json({ error: 'Invalid form data' }, { status: 400 })
  }

  const file = formData.get('file') as File

  if (!file) {
    return NextResponse.json({ error: 'No file provided' }, { status: 400 })
  }

  // File type validation — PDF only
  if (!ALLOWED_TYPES.includes(file.type)) {
    return NextResponse.json(
      { error: 'Invalid file type. Only PDF files are accepted.' },
      { status: 400 }
    )
  }

  // File size validation
  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json(
      { error: 'File is too large. Maximum allowed size is 10MB.' },
      { status: 400 }
    )
  }

  let bytes: ArrayBuffer
  try {
    bytes = await file.arrayBuffer()
  } catch {
    return NextResponse.json({ error: 'Failed to read file' }, { status: 400 })
  }

  const buffer = Buffer.from(bytes)

  let uploadResult: any
  try {
    uploadResult = await new Promise((resolve, reject) => {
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
  } catch (cloudErr: any) {
    console.error('Cloudinary upload failed:', cloudErr)
    return NextResponse.json(
      { error: 'File upload service is unavailable. Please try again.' },
      { status: 503 }
    )
  }

  try {
    await connectDB()

    const newDocument = await DocumentModel.create({
      userId: (session.user as any).id,
      fileName: file.name,
      fileUrl: uploadResult.secure_url,
      fileType: file.type,
      status: 'uploaded',
    })

    return NextResponse.json({ document: newDocument })
  } catch (dbError: any) {
    console.error('MongoDB save failed:', dbError)
    return NextResponse.json(
      { error: 'Failed to save document record. Please try again.' },
      { status: 500 }
    )
  }
}