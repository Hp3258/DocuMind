import mongoose, { Schema, models } from 'mongoose'

const ChunkSchema = new Schema(
  {
    documentId: {
      type: String,
      required: true,
    },
    userId: {
      type: String,
      required: true,
    },
    text: {
      type: String,
      required: true,
    },
    embedding: {
      type: [Number],
      required: true,
    },
    chunkIndex: {
      type: Number,
      required: true,
    },
    pageNumber: {
      type: Number,
      required: true,
    },
  },
  { timestamps: true }
)

const ChunkModel = models.Chunk || mongoose.model('Chunk', ChunkSchema)

export default ChunkModel