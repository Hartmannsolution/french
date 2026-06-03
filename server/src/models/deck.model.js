import mongoose from 'mongoose'

const deckSchema = new mongoose.Schema(
  {
    subject: { type: String, default: 'francais' },
    ownerUsername: { type: String, default: '' },
    visibility: { type: String, enum: ['private', 'public'], default: 'private' },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    sourceType: { type: String, enum: ['seed', 'user'], default: 'user' },
    archived: { type: Boolean, default: false },
  },
  { timestamps: true },
)

deckSchema.index({ archived: 1 })
deckSchema.index({ subject: 1, ownerUsername: 1, slug: 1 }, { unique: true })
deckSchema.index({ subject: 1, visibility: 1 })

export const Deck = mongoose.model('Deck', deckSchema)
