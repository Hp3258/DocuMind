'use client'

import { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { CloudUpload, CheckCircle, XCircle, Loader2, FileText } from 'lucide-react'

interface ProcessStep {
  step: number
  status: 'idle' | 'loading' | 'done' | 'error'
  message: string
  progress?: number
}

const INITIAL_STEPS: ProcessStep[] = [
  { step: 1, status: 'idle', message: 'Upload to Cloudinary' },
  { step: 2, status: 'idle', message: 'Extract text from PDF' },
  { step: 3, status: 'idle', message: 'Generate AI summary' },
  { step: 4, status: 'idle', message: 'Chunk document' },
  { step: 5, status: 'idle', message: 'Generate embeddings' },
  { step: 6, status: 'idle', message: 'Save to database' },
]

interface UploadZoneProps {
  compact?: boolean
  onUploaded?: (doc: { _id: string; fileName: string; status: string; summary?: string }) => void
}

export default function UploadZone({ compact = false, onUploaded }: UploadZoneProps) {
  const [phase, setPhase] = useState<'idle' | 'uploading' | 'processing' | 'done' | 'error'>('idle')
  const [steps, setSteps] = useState<ProcessStep[]>(INITIAL_STEPS)
  const [fileName, setFileName] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const updateStep = (stepNum: number, update: Partial<ProcessStep>) => {
    setSteps(prev => prev.map(s => s.step === stepNum ? { ...s, ...update } : s))
  }

  const onDrop = useCallback(async (acceptedFiles: File[], fileRejections: any[]) => {
    // Handle rejected files
    if (fileRejections.length > 0) {
      const rejection = fileRejections[0]
      const code = rejection.errors?.[0]?.code
      if (code === 'file-too-large') {
        setErrorMsg('File exceeds 10MB limit. Please upload a smaller PDF.')
      } else if (code === 'file-invalid-type') {
        setErrorMsg('Only PDF files are accepted.')
      } else {
        setErrorMsg('Invalid file. Please upload a PDF under 10MB.')
      }
      setPhase('error')
      setTimeout(() => { setPhase('idle'); setErrorMsg(null) }, 5000)
      return
    }

    const file = acceptedFiles[0]
    if (!file) return

    setFileName(file.name)
    setPhase('uploading')
    setSteps(INITIAL_STEPS.map(s => ({ ...s, status: 'idle' })))
    setErrorMsg(null)

    // Step 1: Upload to Cloudinary
    updateStep(1, { status: 'loading', message: '⏳ Uploading to Cloudinary...' })

    const formData = new FormData()
    formData.append('file', file)

    let documentId: string | null = null
    try {
      const res = await fetch('/api/upload', { method: 'POST', body: formData })
      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Upload failed')
      }

      documentId = data.document._id
      updateStep(1, { status: 'done', message: '✅ PDF uploaded to Cloudinary' })
    } catch (err: any) {
      updateStep(1, { status: 'error', message: `❌ ${err.message || 'Upload failed'}` })
      setErrorMsg(err.message || 'Upload failed. Please try again.')
      setPhase('error')
      setTimeout(() => { setPhase('idle'); setSteps(INITIAL_STEPS); setErrorMsg(null) }, 6000)
      return
    }

    // Step 2-6: Process via SSE
    setPhase('processing')
    let finalDocument: any = null

    try {
      const processRes = await fetch('/api/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documentId }),
      })

      if (!processRes.ok || !processRes.body) {
        throw new Error('Processing failed to start')
      }

      const reader = processRes.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          try {
            const event = JSON.parse(line.slice(6))

            if (event.step > 1 && event.step <= 6) {
              updateStep(event.step, {
                status: event.status === 'done' ? 'done' : event.status === 'error' ? 'error' : 'loading',
                message: event.message,
                progress: event.progress,
              })
            }

            if (event.status === 'error' && event.step === 0) {
              throw new Error(event.message)
            }

            if (event.document) {
              finalDocument = event.document
            }
          } catch (parseErr) {
            // skip malformed event
          }
        }
      }

      setPhase('done')
      if (onUploaded && finalDocument) {
        onUploaded(finalDocument)
      } else if (onUploaded && documentId) {
        // Fallback: pass minimal doc info if SSE document object wasn't received
        onUploaded({ _id: documentId, fileName: file.name, status: 'ready' })
      }

      setTimeout(() => {
        setPhase('idle')
        setSteps(INITIAL_STEPS)
        setFileName(null)
      }, 5000)

    } catch (err: any) {
      const msg = err.message || 'Processing failed. Please try again.'
      setErrorMsg(msg)
      setPhase('error')
      setTimeout(() => {
        setPhase('idle')
        setSteps(INITIAL_STEPS)
        setFileName(null)
        setErrorMsg(null)
      }, 7000)
    }
  }, [onUploaded])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'] },
    maxFiles: 1,
    maxSize: 10 * 1024 * 1024, // 10MB
    disabled: phase !== 'idle',
  })

  const isActive = phase !== 'idle'

  if (compact) {
    return (
      <div>
        {isActive ? (
          <div className="space-y-2">
            {/* Compact progress steps */}
            {steps.map((s) => (
              <div key={s.step} className={`flex items-center gap-2 text-[11px] transition-all ${
                s.status === 'idle' ? 'text-slate-600' :
                s.status === 'loading' ? 'text-blue-400' :
                s.status === 'done' ? 'text-green-400' :
                'text-red-400'
              }`}>
                {s.status === 'loading' && <Loader2 className="h-3 w-3 animate-spin shrink-0" />}
                {s.status === 'done' && <CheckCircle className="h-3 w-3 shrink-0" />}
                {s.status === 'error' && <XCircle className="h-3 w-3 shrink-0" />}
                {s.status === 'idle' && <div className="h-3 w-3 rounded-full border border-slate-700 shrink-0" />}
                <span className="truncate">{s.message}</span>
                {s.status === 'loading' && s.progress !== undefined && (
                  <span className="ml-auto shrink-0 text-blue-400">{s.progress}%</span>
                )}
              </div>
            ))}
            {errorMsg && (
              <p className="text-red-400 text-[11px] mt-1">{errorMsg}</p>
            )}
          </div>
        ) : (
          <div {...getRootProps()} className="cursor-pointer">
            <input {...getInputProps()} />
            <div className="flex flex-col items-center gap-2 py-2">
              <CloudUpload className={`h-6 w-6 ${isDragActive ? 'text-blue-400' : 'text-slate-500'}`} />
              <p className="text-xs text-slate-400 text-center">
                {isDragActive ? 'Drop PDF here' : (
                  <><span className="text-blue-400 font-medium">Upload PDF</span> or drag here</>
                )}
              </p>
              <p className="text-[10px] text-slate-600">PDF only · max 10MB</p>
            </div>
          </div>
        )}
      </div>
    )
  }

  // Full-size mode (used on standalone page if needed)
  return (
    <div
      {...(phase === 'idle' ? getRootProps() : {})}
      className={`border-2 border-dashed rounded-2xl p-10 text-center transition-all ${
        isDragActive ? 'border-blue-500 bg-blue-500/10' :
        phase !== 'idle' ? 'border-slate-700' :
        'border-slate-700 hover:border-slate-500 cursor-pointer'
      }`}
    >
      <input {...getInputProps()} />

      {phase === 'idle' && (
        <div className="flex flex-col items-center gap-3">
          <div className="w-16 h-16 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center">
            <CloudUpload className="h-8 w-8 text-slate-400" />
          </div>
          <div>
            <p className="text-white font-semibold text-lg">
              {isDragActive ? 'Drop your PDF here' : 'Drag & drop a PDF'}
            </p>
            <p className="text-slate-400 text-sm mt-1">or click to browse — PDF only, max 10MB</p>
          </div>
        </div>
      )}

      {(phase === 'uploading' || phase === 'processing') && (
        <div className="space-y-3">
          <div className="flex items-center justify-center gap-2 mb-4">
            <FileText className="h-5 w-5 text-blue-400" />
            <p className="text-white font-medium truncate max-w-xs">{fileName}</p>
          </div>
          {steps.map((s) => (
            <div key={s.step} className={`flex items-center gap-3 text-sm transition-all ${
              s.status === 'idle' ? 'text-slate-600' :
              s.status === 'loading' ? 'text-blue-400' :
              s.status === 'done' ? 'text-green-400' :
              'text-red-400'
            }`}>
              {s.status === 'loading' && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
              {s.status === 'done' && <CheckCircle className="h-4 w-4 shrink-0" />}
              {s.status === 'error' && <XCircle className="h-4 w-4 shrink-0" />}
              {s.status === 'idle' && <div className="h-4 w-4 rounded-full border border-slate-700 shrink-0" />}
              <span>{s.message}</span>
              {s.status === 'loading' && s.progress !== undefined && (
                <div className="ml-auto flex items-center gap-2">
                  <div className="w-24 bg-slate-800 rounded-full h-1.5">
                    <div className="bg-blue-500 h-1.5 rounded-full transition-all" style={{ width: `${s.progress}%` }} />
                  </div>
                  <span className="text-xs">{s.progress}%</span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {phase === 'done' && (
        <div className="flex flex-col items-center gap-3">
          <CheckCircle className="h-12 w-12 text-green-400" />
          <p className="text-white font-semibold">{fileName} is ready!</p>
          <p className="text-slate-400 text-sm">Document indexed and ready to chat.</p>
        </div>
      )}

      {phase === 'error' && (
        <div className="flex flex-col items-center gap-3">
          <XCircle className="h-12 w-12 text-red-400" />
          <p className="text-red-400 font-semibold">{errorMsg || 'Upload failed. Please try again.'}</p>
        </div>
      )}
    </div>
  )
}