import connectDB from '@/lib/mongodb'
import ChunkModel from '@/lib/models/Chunk'
import { generateEmbedding } from '@/lib/embeddings'

export async function searchRelevantChunks(
  query: string,
  userId: string,
  limit: number = 5,
  documentId?: string
) {
  await connectDB()

  const queryEmbedding = await generateEmbedding(query)

  // 1. Vector Search Query
  const vectorMatchStage: any = { userId }
  if (documentId) {
    vectorMatchStage.documentId = documentId
  }

  const vectorResults = await (ChunkModel as any).aggregate([
    {
      $vectorSearch: {
        index: 'vector_index',
        path: 'embedding',
        queryVector: queryEmbedding,
        numCandidates: 200,
        limit: 50,
      },
    },
    {
      $match: vectorMatchStage,
    },
    {
      $project: {
        text: 1,
        documentId: 1,
        chunkIndex: 1,
        pageNumber: 1,
        score: { $meta: 'vectorSearchScore' },
      },
    },
  ])

  // 2. Lexical / Keyword Search Query (Regex fallback for out-of-the-box support)
  const words = query.split(/\s+/).filter((w) => w.length > 2)
  const regexConditions = words.map((w) => ({
    text: { $regex: w.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&'), $options: 'i' },
  }))

  let lexicalResults: any[] = []
  if (regexConditions.length > 0) {
    const lexicalMatch: any = { userId }
    if (documentId) {
      lexicalMatch.documentId = documentId
    }
    lexicalMatch.$or = regexConditions

    lexicalResults = await ChunkModel.find(lexicalMatch)
      .select('text documentId chunkIndex pageNumber')
      .limit(50)
      .lean()
  }

  // 3. Reciprocal Rank Fusion (RRF) to merge and re-rank results
  const rrfScores: Record<string, { chunk: any; score: number }> = {}
  const k = 60 // RRF constant

  // Helper to add RRF score
  const addRrfScore = (results: any[], weight: number = 1.0) => {
    results.forEach((chunk, index) => {
      const id = chunk._id ? chunk._id.toString() : `${chunk.documentId}_${chunk.chunkIndex}`
      const rank = index + 1
      const scoreContribution = weight * (1 / (k + rank))

      if (rrfScores[id]) {
        rrfScores[id].score += scoreContribution
      } else {
        rrfScores[id] = {
          chunk,
          score: scoreContribution,
        }
      }
    })
  }

  addRrfScore(vectorResults, 1.0) // Vector search weight
  addRrfScore(lexicalResults, 0.7) // Lexical search weight (slightly lower weight to prevent keyword noise)

  // Sort by final RRF score descending
  const sortedHybridResults = Object.values(rrfScores)
    .sort((a, b) => b.score - a.score)
    .map((item) => ({
      ...item.chunk,
      rrfScore: item.score,
    }))
    .slice(0, limit)

  return sortedHybridResults
}