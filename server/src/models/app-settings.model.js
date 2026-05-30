import mongoose from 'mongoose'

const appSettingsSchema = new mongoose.Schema(
  {
    practiceDeckIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Deck' }],
    dailyNewLimit: { type: Number, default: 20 },
    dailyReviewLimit: { type: Number, default: 200 },
  },
  { timestamps: true },
)

export const AppSettings = mongoose.model('AppSettings', appSettingsSchema)
