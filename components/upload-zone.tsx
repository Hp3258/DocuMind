'use client'

import { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { Upload, FileText, Loader2, CheckCircle } from 'lucide-react'

export default function UploadZone() {
  const [uploading, setUploading] = useState(false)
  const [uploadedFile, setUploadedFile] = useState<string | null>(null)

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    const file = acceptedFiles[0]
    if (!file) return

    setUploading(true)

    const formData = new FormData()
    formData.append('file', file)

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      })

      const data = await res.json()

      if (res.ok) {
        setUploadedFile(file.name)
        
        const documentId = data.document._id
        await fetch('/api/process', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ documentId }),
        })

        // Refresh page to show new document card
        window.location.reload()
      
      } else {
        alert('Upload failed: ' + data.error)
      }
    } catch (err) {
      alert('Upload failed. Please try again.')
    } finally {
      setUploading(false)
    }
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf'],
      'image/*': ['.png', '.jpg', '.jpeg'],
    },
    maxFiles: 1,
    maxSize: 10 * 1024 * 1024, // 10MB
  })

  return (
    <div
      {...getRootProps()}
      className={`border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-colors ${
        isDragActive
          ? 'border-blue-500 bg-blue-500/10'
          : 'border-slate-700 hover:border-slate-500'
      }`}
    >
      <input {...getInputProps()} />

      {uploading ? (
        <>
          <Loader2 className="h-10 w-10 text-blue-400 mx-auto mb-4 animate-spin" />
          <p className="text-white font-medium">Uploading and processing...</p>
        </>
      ) : uploadedFile ? (
        <>
          <CheckCircle className="h-10 w-10 text-green-400 mx-auto mb-4" />
          <p className="text-white font-medium">{uploadedFile} uploaded</p>
          <p className="text-slate-400 text-sm mt-1">
            Click or drag to upload another document
          </p>
        </>
      ) : (
        <>
          <Upload className="h-10 w-10 text-slate-500 mx-auto mb-4" />
          <p className="text-white font-medium mb-1">
            {isDragActive ? 'Drop your file here' : 'Drag & drop a document'}
          </p>
          <p className="text-slate-400 text-sm">
            or click to browse — PDF or image, max 10MB
          </p>
        </>
      )}
    </div>
  )
}