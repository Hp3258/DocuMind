import mongoose, { Schema, models } from 'mongoose'

const DocumentSchema = new Schema(
  {
    userId: {
      type: String,
      required: true,
    },
    fileName: {
      type: String,
      required: true,
    },
    fileUrl: {
      type: String,
      required: true,
    },
    fileType: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ['uploaded', 'processing', 'ready', 'failed'],
      default: 'uploaded',
    },
    extractedText: {
      type: String,
      default: '',
    },
    summary: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
)

const DocumentModel = models.Document || mongoose.model('Document', DocumentSchema)

export default DocumentModel