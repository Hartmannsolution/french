import mongoose from 'mongoose'

const appSettingsSchema = new mongoose.Schema(
  {
    ownerUsername: { type: String, default: '' },
    subject: { type: String, default: 'francais' },
    practiceDeckIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Deck' }],
    dailyNewLimit: { type: Number, default: 20 },
    dailyReviewLimit: { type: Number, default: 200 },
  },
  { timestamps: true },
)

appSettingsSchema.index({ ownerUsername: 1, subject: 1 }, { unique: true })

export const AppSettings = mongoose.model('AppSettings', appSettingsSchema)
