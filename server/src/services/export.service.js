import { AppSettings } from '../models/app-settings.model.js'
import { Card } from '../models/card.model.js'
import { Deck } from '../models/deck.model.js'
import { ReviewEvent } from '../models/review-event.model.js'
import { ReviewProgress } from '../models/review-progress.model.js'
import { HttpError } from '../utils/http-error.js'

function sanitizeDocs(docs) {
  return (docs || []).map((doc) => {
    const clone = { ...doc }
    delete clone.__v
    return clone
  })
}

async function upsertManyById(Model, docs) {
  const rows = sanitizeDocs(docs)
  if (rows.length === 0) return

  await Model.bulkWrite(
    rows.map((doc) => ({
      replaceOne: {
        filter: doc._id ? { _id: doc._id } : { _id: undefined },
        replacement: doc,
        upsert: true,
      },
    })),
    { ordered: false },
  )
}

export async function exportSnapshot() {
  const [decks, cards, reviewProgress, reviewEvents, settings] = await Promise.all([
    Deck.find().lean(),
    Card.find().lean(),
    ReviewProgress.find().lean(),
    ReviewEvent.find().lean(),
    AppSettings.findOne().lean(),
  ])

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {
      decks,
      cards,
      reviewProgress,
      reviewEvents,
      settings,
    },
  }
}

export async function importSnapshot(snapshot, mode = 'restore') {
  if (!snapshot || snapshot.version !== 1 || !snapshot.data) {
    throw new HttpError(422, 'INVALID_SNAPSHOT', 'Snapshot must include version 1 and data')
  }

  if (!['restore', 'merge'].includes(mode)) {
    throw new HttpError(422, 'INVALID_IMPORT_MODE', 'mode must be one of: restore, merge')
  }

  const { decks = [], cards = [], reviewProgress = [], reviewEvents = [], settings = null } = snapshot.data

  if (mode === 'restore') {
    await Promise.all([
      Deck.deleteMany({}),
      Card.deleteMany({}),
      ReviewProgress.deleteMany({}),
      ReviewEvent.deleteMany({}),
      AppSettings.deleteMany({}),
    ])

    if (decks.length) await Deck.insertMany(sanitizeDocs(decks), { ordered: true })
    if (cards.length) await Card.insertMany(sanitizeDocs(cards), { ordered: true })
    if (reviewProgress.length) await ReviewProgress.insertMany(sanitizeDocs(reviewProgress), { ordered: true })
    if (reviewEvents.length) await ReviewEvent.insertMany(sanitizeDocs(reviewEvents), { ordered: true })
    if (settings) await AppSettings.create(settings)

    return { imported: true, mode: 'restore' }
  }

  await upsertManyById(Deck, decks)
  await upsertManyById(Card, cards)
  await upsertManyById(ReviewProgress, reviewProgress)
  await upsertManyById(ReviewEvent, reviewEvents)

  if (settings) {
    const settingsDoc = { ...settings }
    delete settingsDoc.__v
    if (settingsDoc._id) {
      await AppSettings.replaceOne({ _id: settingsDoc._id }, settingsDoc, { upsert: true })
    } else {
      const existing = await AppSettings.findOne().lean()
      if (existing?._id) {
        await AppSettings.replaceOne({ _id: existing._id }, settingsDoc)
      } else {
        await AppSettings.create(settingsDoc)
      }
    }
  }

  return { imported: true, mode: 'merge' }
}
