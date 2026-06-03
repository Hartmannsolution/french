import { Card } from '../models/card.model.js'
import { Deck } from '../models/deck.model.js'
import { ReviewEvent } from '../models/review-event.model.js'
import { ReviewProgress } from '../models/review-progress.model.js'
import { toDayKey } from '../utils/srs.js'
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

function computeStreak(events) {
  const byDay = new Set(events.map((event) => event.day))
  let streak = 0
  const date = new Date()

  for (;;) {
    const key = date.toISOString().slice(0, 10)
    if (!byDay.has(key)) break
    streak += 1
    date.setDate(date.getDate() - 1)
  }

  return streak
}

export async function getOverviewStats({ subject, actorUsername } = {}) {
  const scopedSubject = resolveSubject(subject)
  const subjectDecks = await Deck.find(
    andQuery([buildDeckSubjectFilter(scopedSubject), buildOwnedDeckFilter(actorUsername)]),
  )
    .select('_id')
    .lean()
  const subjectDeckIds = subjectDecks.map((deck) => deck._id)

  const cards = await Card.find({ deletedAt: null, deckId: { $in: subjectDeckIds } }).select('_id deckId').lean()
  const progressDocs = cards.length
    ? await ReviewProgress.find({ cardId: { $in: cards.map((card) => card._id) } }).lean()
    : []
  const reviewEvents = cards.length
    ? await ReviewEvent.find({ cardId: { $in: cards.map((card) => card._id) } }).sort({ reviewedAt: -1 }).lean()
    : []
  const now = Date.now()
  const today = toDayKey(Date.now())

  const progressByCardId = new Map(progressDocs.map((doc) => [String(doc.cardId), doc]))
  const dueNow = cards.filter((card) => {
    const progress = progressByCardId.get(String(card._id))
    return !progress || new Date(progress.dueAt).getTime() <= now
  }).length

  const reviewedToday = reviewEvents.filter((event) => event.day === today).length
  const successful = reviewEvents.filter((event) => event.grade !== 'again').length
  const masteredCards = progressDocs.filter((doc) => doc.reps >= 3 && doc.intervalDays >= 21).length

  return {
    totalCards: cards.length,
    dueNow,
    reviewedToday,
    totalReviews: reviewEvents.length,
    retentionRate: reviewEvents.length ? Math.round((successful / reviewEvents.length) * 100) : 0,
    currentStreak: computeStreak(reviewEvents),
    masteredCards,
  }
}
