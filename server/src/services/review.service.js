import { Card } from '../models/card.model.js'
import { Deck } from '../models/deck.model.js'
import { ReviewEvent } from '../models/review-event.model.js'
import { ReviewProgress } from '../models/review-progress.model.js'
import { HttpError } from '../utils/http-error.js'
import { computeNextState, toDayKey } from '../utils/srs.js'
import { buildDeckSubjectFilter, resolveSubject } from '../utils/subject.js'

function normalizeActor(username) {
  const value = String(username || '').trim()
  return value || ''
}

function buildOwnedDeckFilter(actorUsername) {
  const owner = normalizeActor(actorUsername)
  if (!owner) return {}
  return {
    $or: [{ ownerUsername: owner }, { ownerUsername: { $exists: false } }, { ownerUsername: '' }],
  }
}

function andQuery(parts) {
  const clauses = (parts || []).filter(Boolean)
  if (clauses.length === 0) return {}
  if (clauses.length === 1) return clauses[0]
  return { $and: clauses }
}

export async function getReviewQueue({ deckIds = [], limit = 100, subject, actorUsername }) {
  const scopedSubject = resolveSubject(subject)
  const subjectDecks = await Deck.find(
    andQuery([buildDeckSubjectFilter(scopedSubject), buildOwnedDeckFilter(actorUsername)]),
  )
    .select('_id')
    .lean()
  const subjectDeckIds = subjectDecks.map((deck) => String(deck._id))
  const requestedDeckIds = new Set(deckIds.map(String))

  const cardFilter = { deletedAt: null }
  if (deckIds.length > 0) {
    cardFilter.deckId = {
      $in: subjectDeckIds.filter((deckId) => requestedDeckIds.has(deckId)),
    }
  } else {
    cardFilter.deckId = { $in: subjectDeckIds }
  }

  const cards = await Card.find(cardFilter).lean()
  const progressDocs = cards.length
    ? await ReviewProgress.find({ cardId: { $in: cards.map((card) => card._id) } }).lean()
    : []
  const progressByCardId = new Map(progressDocs.map((doc) => [String(doc.cardId), doc]))
  const now = Date.now()

  const dueCards = cards
    .filter((card) => {
      const progress = progressByCardId.get(String(card._id))
      return !progress || new Date(progress.dueAt).getTime() <= now
    })
    .sort((a, b) => {
      const aDue = progressByCardId.get(String(a._id))?.dueAt
      const bDue = progressByCardId.get(String(b._id))?.dueAt
      return new Date(aDue || 0).getTime() - new Date(bDue || 0).getTime()
    })
    .slice(0, limit)

  const deckIdsUsed = [...new Set(dueCards.map((card) => String(card.deckId)))]
  const decks = deckIdsUsed.length ? await Deck.find({ _id: { $in: deckIdsUsed } }).lean() : []
  const deckNameById = new Map(decks.map((deck) => [String(deck._id), deck.name]))
  const countsByDeck = new Map()
  for (const card of dueCards) {
    const key = String(card.deckId)
    countsByDeck.set(key, (countsByDeck.get(key) || 0) + 1)
  }

  return {
    totalDue: dueCards.length,
    byDeck: Array.from(countsByDeck.entries()).map(([deckId, count]) => ({
      deckId,
      deckName: deckNameById.get(deckId) || 'Unknown',
      count,
    })),
    items: dueCards,
  }
}

export async function createReview({ cardId, grade, subject, actorUsername }) {
  if (!cardId || !grade) {
    throw new HttpError(422, 'VALIDATION_ERROR', 'cardId and grade are required')
  }
  if (!['again', 'hard', 'good', 'easy'].includes(grade)) {
    throw new HttpError(422, 'VALIDATION_ERROR', 'grade must be one of again, hard, good, easy')
  }

  const card = await Card.findOne({ _id: cardId, deletedAt: null }).lean()
  if (!card) throw new HttpError(404, 'CARD_NOT_FOUND', 'Card not found')
  const scopedSubject = resolveSubject(subject)
  const deck = await Deck.findOne(
    andQuery([
      { _id: card.deckId },
      buildDeckSubjectFilter(scopedSubject),
      buildOwnedDeckFilter(actorUsername),
    ]),
  ).lean()
  if (!deck) throw new HttpError(404, 'CARD_NOT_FOUND', 'Card not found')

  const existing = await ReviewProgress.findOne({ cardId }).lean()
  const nextState = computeNextState(existing, grade)

  const progress = await ReviewProgress.findOneAndUpdate(
    { cardId },
    {
      $set: nextState,
      $setOnInsert: { cardId },
    },
    { new: true, upsert: true },
  ).lean()

  const now = new Date()
  await ReviewEvent.create({
    cardId,
    grade,
    reviewedAt: now,
    day: toDayKey(now),
    intervalBefore: existing?.intervalDays || 0,
    intervalAfter: progress.intervalDays,
    easeBefore: existing?.ease || 2.5,
    easeAfter: progress.ease,
  })

  return {
    cardId,
    progress,
  }
}

export async function resetReviewProgress() {
  await Promise.all([ReviewProgress.deleteMany({}), ReviewEvent.deleteMany({})])
}
