import { extractText, getDocumentProxy } from 'unpdf'

export interface PageText {
  pageNumber: number
  text: string
}

export async function extractTextFromPDF(fileUrl: string): Promise<PageText[]> {
  console.log('Fetching PDF from:', fileUrl)
  
  const response = await fetch(fileUrl)
  console.log('Fetch status:', response.status)
  
  const arrayBuffer = await response.arrayBuffer()
  const buffer = new Uint8Array(arrayBuffer)

  const pdf = await getDocumentProxy(buffer)
  const numPages = pdf.numPages
  console.log(`PDF loaded. Total pages: ${numPages}`)

  const pagesText: PageText[] = []

  for (let i = 1; i <= numPages; i++) {
    const page = await pdf.getPage(i)
    const textContent = await page.getTextContent()
    const pageText = textContent.items.map((item: any) => item.str).join(' ')
    pagesText.push({
      pageNumber: i,
      text: pageText,
    })
  }

  return pagesText;
}