import { GoogleGenerativeAI } from '@google/generative-ai'

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!)

export const geminiModel = genAI.getGenerativeModel({
  model: 'gemini-2.5-flash',
})

export async function generateSummary(extractedText: string) {
  const prompt = `
You are a document analysis assistant. Read the following document text and respond ONLY with valid JSON in this exact format, no extra text:

{
  "summary": "A clear 3-4 sentence summary of what this document is about",
  "documentType": "category like Insurance, Contract, Invoice, Resume, Report, etc.",
  "keyDates": ["any important dates mentioned, formatted as readable text, empty array if none"],
  "keyPoints": ["3-5 important points or facts from the document"]
}

Document text:
${extractedText.slice(0, 15000)}
`

  const result = await geminiModel.generateContent(prompt)
  const responseText = result.response.text()

  const cleanedText = responseText
    .replace(/```json\n?/g, '')
    .replace(/```\n?/g, '')
    .trim()

  return JSON.parse(cleanedText)
}

export async function generateBilingualSummary(summary: string) {
  const prompt = `Translate the following document summary into Hindi (Devanagari script). Return ONLY valid JSON, no extra text:

{
  "english": "${summary.replace(/"/g, "'")}",
  "hindi": "Hindi translation here"
}

Summary to translate: ${summary}`

  const result = await geminiModel.generateContent(prompt)
  const responseText = result.response.text()
  const cleaned = responseText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
  return JSON.parse(cleaned)
}