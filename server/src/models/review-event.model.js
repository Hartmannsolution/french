import mongoose from 'mongoose'

const reviewEventSchema = new mongoose.Schema(
  {
    cardId: { type: mongoose.Schema.Types.ObjectId, ref: 'Card', required: true, index: true },
    grade: { type: String, enum: ['again', 'hard', 'good', 'easy'], required: true },
    reviewedAt: { type: Date, required: true, index: true },
    day: { type: String, required: true, index: true },
    intervalBefore: { type: Number, required: true },
    intervalAfter: { type: Number, required: true },
    easeBefore: { type: Number, required: true },
    easeAfter: { type: Number, required: true },
  },
  { timestamps: true },
)

export const ReviewEvent = mongoose.model('ReviewEvent', reviewEventSchema)
