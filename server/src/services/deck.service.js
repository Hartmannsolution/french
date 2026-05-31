import { Card } from '../models/card.model.js'
import { Deck } from '../models/deck.model.js'
import { ReviewProgress } from '../models/review-progress.model.js'
import { HttpError } from '../utils/http-error.js'
import { slugify } from '../utils/slug.js'
import { buildDeckSubjectFilter, resolveSubject } from '../utils/subject.js'

export async function listDecks({ includeStats = false, archived, subject }) {
  const scopedSubject = resolveSubject(subject)
  const filter = {
    ...buildDeckSubjectFilter(scopedSubject),
  }
  if (archived !== undefined) {
    filter.archived = archived === 'true'
  }

  const decks = await Deck.find(filter).sort({ name: 1 }).lean()
  if (!includeStats) return decks

  const stats = await Promise.all(
    decks.map(async (deck) => {
      const cards = await Card.find({ deckId: deck._id, deletedAt: null }).select('_id').lean()
      const cardIds = cards.map((card) => card._id)
      const progressDocs = cardIds.length
        ? await ReviewProgress.find({ cardId: { $in: cardIds } }).lean()
        : []
      const now = Date.now()
      const progressByCardId = new Map(progressDocs.map((doc) => [String(doc.cardId), doc]))

      let due = 0
      let newCards = 0
      let mastered = 0
      for (const card of cards) {
        const progress = progressByCardId.get(String(card._id))
        const isDue = !progress || new Date(progress.dueAt).getTime() <= now
        const isNew = !progress || progress.reps === 0
        const isMastered = !!progress && progress.reps >= 3 && progress.intervalDays >= 21
        if (isDue) due += 1
        if (isNew) newCards += 1
        if (isMastered) mastered += 1
      }

      return {
        ...deck,
        total: cards.length,
        due,
        newCards,
        mastered,
      }
    }),
  )

  return stats
}

export async function getDeckById(deckId, { subject } = {}) {
  const scopedSubject = resolveSubject(subject)
  const deck = await Deck.findOne({ _id: deckId, ...buildDeckSubjectFilter(scopedSubject) }).lean()
  if (!deck) throw new HttpError(404, 'DECK_NOT_FOUND', 'Deck not found')
  return deck
}

export async function createDeck({ name, description = '', subject }) {
  const trimmedName = String(name || '').trim()
  if (!trimmedName) throw new HttpError(422, 'VALIDATION_ERROR', 'name is required')

  const slug = slugify(trimmedName)
  if (!slug) throw new HttpError(422, 'VALIDATION_ERROR', 'name must produce a valid slug')
  const scopedSubject = resolveSubject(subject)

  const existing = await Deck.findOne({
    ...buildDeckSubjectFilter(scopedSubject),
    slug,
  }).lean()
  if (existing) throw new HttpError(409, 'DECK_CONFLICT', 'A deck with this name already exists')

  const deck = await Deck.create({
    subject: scopedSubject,
    name: trimmedName,
    slug,
    description: String(description || '').trim(),
    sourceType: 'user',
  })

  return deck.toObject()
}

export async function updateDeck(deckId, updates, { subject } = {}) {
  const scopedSubject = resolveSubject(subject)
  const deck = await Deck.findOne({ _id: deckId, ...buildDeckSubjectFilter(scopedSubject) })
  if (!deck) throw new HttpError(404, 'DECK_NOT_FOUND', 'Deck not found')

  if (updates.name !== undefined) {
    const name = String(updates.name || '').trim()
    if (!name) throw new HttpError(422, 'VALIDATION_ERROR', 'name cannot be empty')
    const slug = slugify(name)
    const conflict = await Deck.findOne({
      ...buildDeckSubjectFilter(scopedSubject),
      slug,
      _id: { $ne: deckId },
    }).lean()
    if (conflict) throw new HttpError(409, 'DECK_CONFLICT', 'A deck with this name already exists')
    deck.name = name
    deck.slug = slug
  }

  if (updates.description !== undefined) {
    deck.description = String(updates.description || '').trim()
  }
  if (updates.archived !== undefined) {
    deck.archived = Boolean(updates.archived)
  }

  await deck.save()
  return deck.toObject()
}

export async function deleteDeck(deckId, { subject } = {}) {
  const scopedSubject = resolveSubject(subject)
  const deck = await Deck.findOne({ _id: deckId, ...buildDeckSubjectFilter(scopedSubject) })
  if (!deck) throw new HttpError(404, 'DECK_NOT_FOUND', 'Deck not found')

  const cardCount = await Card.countDocuments({ deckId, deletedAt: null })
  if (cardCount > 0) {
    throw new HttpError(409, 'DECK_NOT_EMPTY', 'Cannot delete a deck that still has cards')
  }

  await deck.deleteOne()
}
