import mongoose from 'mongoose'

const deckSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true, unique: true },
    description: { type: String, default: '' },
    sourceType: { type: String, enum: ['seed', 'user'], default: 'user' },
    archived: { type: Boolean, default: false },
  },
  { timestamps: true },
)

deckSchema.index({ archived: 1 })

export const Deck = mongoose.model('Deck', deckSchema)
