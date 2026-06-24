import connectDB from '@/lib/mongodb'
import ChunkModel from '@/lib/models/Chunk'
import { generateEmbedding } from '@/lib/embeddings'

export async function searchRelevantChunks(
  query: string,
  userId: string,
  limit: number = 5
) {
  await connectDB()

  const queryEmbedding = await generateEmbedding(query)

  const results = await (ChunkModel as any).aggregate([
    {
      $vectorSearch: {
        index: 'vector_index',
        path: 'embedding',
        queryVector: queryEmbedding,
        numCandidates: 100,
        limit: limit,
      },
    },
    {
      $match: {
        userId: userId,
      },
    },
    {
      $project: {
        text: 1,
        documentId: 1,
        chunkIndex: 1,
        score: { $meta: 'vectorSearchScore' },
      },
    },
  ])

  return results
}