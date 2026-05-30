import mongoose from 'mongoose'

const cardSchema = new mongoose.Schema(
  {
    seedId: { type: String, default: null },
    deckId: { type: mongoose.Schema.Types.ObjectId, ref: 'Deck', required: true, index: true },
    front: { type: String, required: true, trim: true },
    back: { type: String, required: true, trim: true },
    examples: { type: String, default: '' },
    section: { type: String, default: 'root' },
    sourceName: { type: String, default: 'local_collection' },
    sourceLine: { type: Number, default: 0 },
    type: { type: String, default: 'user_basic' },
    deletedAt: { type: Date, default: null, index: true },
  },
  { timestamps: true },
)

cardSchema.index({ seedId: 1 }, { unique: true, sparse: true })
cardSchema.index({ front: 'text', back: 'text', examples: 'text' })

export const Card = mongoose.model('Card', cardSchema)
