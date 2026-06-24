import { extractText, getDocumentProxy } from 'unpdf'

export async function extractTextFromPDF(fileUrl: string): Promise<string> {
  console.log('Fetching PDF from:', fileUrl)
  
  const response = await fetch(fileUrl)
  console.log('Fetch status:', response.status)
  console.log('Content-Type:', response.headers.get('content-type'))
  
  const arrayBuffer = await response.arrayBuffer()
  console.log('ArrayBuffer size:', arrayBuffer.byteLength)
  
  const buffer = new Uint8Array(arrayBuffer)

  const pdf = await getDocumentProxy(buffer)
  const { text } = await extractText(pdf, { mergePages: true })

  return text
}