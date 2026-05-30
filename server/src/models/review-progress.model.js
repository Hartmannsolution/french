import mongoose from 'mongoose'

const reviewProgressSchema = new mongoose.Schema(
  {
    cardId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Card',
      required: true,
      unique: true,
      index: true,
    },
    ease: { type: Number, default: 2.5 },
    intervalDays: { type: Number, default: 0 },
    reps: { type: Number, default: 0 },
    lapses: { type: Number, default: 0 },
    dueAt: { type: Date, default: Date.now, index: true },
    lastGrade: { type: String, enum: ['again', 'hard', 'good', 'easy', null], default: null },
    lastReviewedAt: { type: Date, default: null },
  },
  { timestamps: true },
)

export const ReviewProgress = mongoose.model('ReviewProgress', reviewProgressSchema)
