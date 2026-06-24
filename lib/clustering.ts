import connectDB from '@/lib/mongodb'
import ChunkModel from '@/lib/models/Chunk'
import DocumentModel from '@/lib/models/Document'
import { kmeans } from 'ml-kmeans'

export async function clusterUserDocuments(userId: string) {
  await connectDB()

  // Get one embedding per document (first chunk only — representative)
  const chunks = await ChunkModel.find({
    userId,
    chunkIndex: 0,
  }).lean()

  if (chunks.length < 2) {
    return { clusters: [], message: 'Need at least 2 documents to cluster' }
  }

  // K = square root of number of documents, minimum 2, maximum 5
  // This is a common heuristic — not too many clusters for few docs
  const k = Math.min(5, Math.max(2, Math.round(Math.sqrt(chunks.length))))

  const embeddings = chunks.map((c: any) => c.embedding)

  // Run K-Means
  const result = kmeans(embeddings, k, {
    initialization: 'kmeans++',
    maxIterations: 100,
  })

  // Map each document to its cluster
  const documentClusters = chunks.map((chunk: any, i: number) => ({
    documentId: chunk.documentId,
    clusterId: result.clusters[i],
  }))

  // Find similar documents for each document
  // "Similar" = same cluster
  const similarityMap: Record<string, string[]> = {}

  for (const doc of documentClusters) {
    const sameCluster = documentClusters
      .filter(d => d.clusterId === doc.clusterId && d.documentId !== doc.documentId)
      .map(d => d.documentId)

    similarityMap[doc.documentId] = sameCluster
  }

  return { documentClusters, similarityMap, k, totalDocuments: chunks.length }
}

export async function getDocumentRecommendations(
  documentId: string,
  userId: string
) {
  await connectDB()

  const { similarityMap } = await clusterUserDocuments(userId)

  const similarDocumentIds = similarityMap?.[documentId] || []

  if (similarDocumentIds.length === 0) {
    return []
  }

  const similarDocuments = await DocumentModel.find({
    _id: { $in: similarDocumentIds },
    userId,
  })
    .select('fileName summary status')
    .lean()

  return JSON.parse(JSON.stringify(similarDocuments))
}