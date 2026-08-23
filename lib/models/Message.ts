import mongoose, { Schema, models } from 'mongoose'

const MessageSchema = new Schema(
  {
    userId: {
      type: String,
      required: true,
      index: true,
    },
    // null means "All Documents" scope chat
    documentId: {
      type: String,
      default: null,
      index: true,
    },
    role: {
      type: String,
      enum: ['user', 'assistant'],
      required: true,
    },
    content: {
      type: String,
      required: true,
    },
    sources: {
      type: [String],
      default: [],
    },
    confidence: {
      type: String,
      enum: ['high', 'medium', 'low', null],
      default: null,
    },
    critiqueStatus: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
)

const MessageModel = models.Message || mongoose.model('Message', MessageSchema)

export default MessageModel
