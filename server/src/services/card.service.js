import mongoose from 'mongoose'
import { Card } from '../models/card.model.js'
import { Deck } from '../models/deck.model.js'
import { ReviewEvent } from '../models/review-event.model.js'
import { ReviewProgress } from '../models/review-progress.model.js'
import { cleanText } from '../utils/clean-text.js'
import { HttpError } from '../utils/http-error.js'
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

function normalizeCardInput(input) {
  const contextInput = input.context !== undefined ? input.context : input.examples
  return {
    deckId: input.deckId,
    front: cleanText(input.front),
    back: cleanText(input.back),
    context: cleanText(contextInput || ''),
  }
}

export async function listCards(query) {
  const subject = resolveSubject(query.subject)
  const actor = normalizeActor(query.actorUsername)
  const subjectDecks = await Deck.find(andQuery([buildDeckSubjectFilter(subject), buildOwnedDeckFilter(actor)]))
    .select('_id')
    .lean()
  const subjectDeckIds = subjectDecks.map((deck) => deck._id)

  const filter = { deletedAt: null }
  filter.deckId = { $in: subjectDeckIds }
  if (query.deckId) {
    filter.deckId = { $in: subjectDeckIds.filter((deckId) => String(deckId) === String(query.deckId)) }
  }
  if (query.q) {
    filter.$text = { $search: query.q }
  }

  const limit = Math.max(1, Math.min(200, Number(query.limit || 50)))
  const offset = Math.max(0, Number(query.offset || 0))
  const order = query.order === 'asc' ? 1 : -1
  const sortField = ['createdAt', 'updatedAt', 'front'].includes(query.sort) ? query.sort : 'updatedAt'
  const sortSpec = { [sortField]: order, _id: order }

  if (query.dueOnly === 'true') {
    const cards = await Card.aggregate([
      { $match: filter },
      {
        $lookup: {
          from: 'reviewprogresses',
          localField: '_id',
          foreignField: 'cardId',
          as: 'progress',
        },
      },
      {
        $addFields: {
          progress: { $arrayElemAt: ['$progress', 0] },
        },
      },
      {
        $match: {
          $or: [
            { progress: { $eq: null } },
            { 'progress.dueAt': { $lte: new Date() } },
          ],
        },
      },
      { $sort: sortSpec },
      { $skip: offset },
      { $limit: limit },
    ])
    return cards
  }

  return Card.find(filter).sort(sortSpec).skip(offset).limit(limit).lean()
}

export async function getCardById(cardId, options = {}) {
  const subject = resolveSubject(options.subject)
  const actor = normalizeActor(options.actorUsername)
  const card = await Card.findOne({ _id: cardId, deletedAt: null }).lean()
  if (!card) throw new HttpError(404, 'CARD_NOT_FOUND', 'Card not found')
  const deck = await Deck.findOne(
    andQuery([{ _id: card.deckId }, buildDeckSubjectFilter(subject), buildOwnedDeckFilter(actor)]),
  ).lean()
  if (!deck) throw new HttpError(404, 'CARD_NOT_FOUND', 'Card not found')
  return card
}

export async function createCard(input) {
  const subject = resolveSubject(input.subject)
  const actor = normalizeActor(input.actorUsername)
  const normalized = normalizeCardInput(input)
  if (!normalized.deckId || !normalized.front || !normalized.back) {
    throw new HttpError(422, 'VALIDATION_ERROR', 'deckId, front, and back are required')
  }

  const deck = await Deck.findOne(
    andQuery([{ _id: normalized.deckId }, buildDeckSubjectFilter(subject), buildOwnedDeckFilter(actor)]),
  ).lean()
  if (!deck) throw new HttpError(404, 'DECK_NOT_FOUND', 'Deck not found')

  let card
  try {
    card = await Card.create({
      deckId: normalized.deckId,
      front: normalized.front,
      back: normalized.back,
      context: normalized.context,
      section: 'user_added',
      sourceName: 'local_collection',
      sourceLine: 0,
      type: 'user_basic',
    })
  } catch (error) {
    if (error?.code === 11000) {
      throw new HttpError(409, 'CARD_CONFLICT', 'Could not save card due to a uniqueness conflict')
    }
    throw error
  }

  return card.toObject()
}

export async function updateCard(cardId, input, options = {}) {
  const subject = resolveSubject(options.subject || input.subject)
  const actor = normalizeActor(options.actorUsername || input.actorUsername)
  const card = await Card.findOne({ _id: cardId, deletedAt: null })
  if (!card) throw new HttpError(404, 'CARD_NOT_FOUND', 'Card not found')

  const existingDeck = await Deck.findOne(
    andQuery([{ _id: card.deckId }, buildDeckSubjectFilter(subject), buildOwnedDeckFilter(actor)]),
  ).lean()
  if (!existingDeck) throw new HttpError(404, 'CARD_NOT_FOUND', 'Card not found')

  if (input.deckId !== undefined) {
    if (!mongoose.Types.ObjectId.isValid(input.deckId)) {
      throw new HttpError(422, 'VALIDATION_ERROR', 'deckId must be a valid id')
    }
    const deck = await Deck.findOne(
      andQuery([{ _id: input.deckId }, buildDeckSubjectFilter(subject), buildOwnedDeckFilter(actor)]),
    ).lean()
    if (!deck) throw new HttpError(404, 'DECK_NOT_FOUND', 'Deck not found')
    card.deckId = input.deckId
  }
  if (input.front !== undefined) {
    const front = cleanText(input.front)
    if (!front) throw new HttpError(422, 'VALIDATION_ERROR', 'front cannot be empty')
    card.front = front
  }
  if (input.back !== undefined) {
    const back = cleanText(input.back)
    if (!back) throw new HttpError(422, 'VALIDATION_ERROR', 'back cannot be empty')
    card.back = back
  }
  if (input.context !== undefined || input.examples !== undefined) {
    const contextInput = input.context !== undefined ? input.context : input.examples
    card.context = cleanText(contextInput || '')
  }

  await card.save()
  return card.toObject()
}

export async function deleteCard(cardId, options = {}) {
  const subject = resolveSubject(options.subject)
  const actor = normalizeActor(options.actorUsername)
  const card = await Card.findOne({ _id: cardId, deletedAt: null })
  if (!card) throw new HttpError(404, 'CARD_NOT_FOUND', 'Card not found')
  const deck = await Deck.findOne(
    andQuery([{ _id: card.deckId }, buildDeckSubjectFilter(subject), buildOwnedDeckFilter(actor)]),
  ).lean()
  if (!deck) throw new HttpError(404, 'CARD_NOT_FOUND', 'Card not found')

  card.deletedAt = new Date()
  await card.save()
  await ReviewProgress.deleteOne({ cardId: card._id })
}

export async function deleteAllCards(query) {
  if (query.all !== 'true') {
    throw new HttpError(422, 'VALIDATION_ERROR', 'Pass all=true to confirm deleting all cards')
  }

  const subject = resolveSubject(query.subject)
  const actor = normalizeActor(query.actorUsername)
  const subjectDecks = await Deck.find(andQuery([buildDeckSubjectFilter(subject), buildOwnedDeckFilter(actor)]))
    .select('_id')
    .lean()
  const subjectDeckIds = subjectDecks.map((deck) => deck._id)
  const cards = await Card.find({ deckId: { $in: subjectDeckIds } }).select('_id').lean()
  const cardIds = cards.map((card) => card._id)

  await Promise.all([
    Card.deleteMany({ deckId: { $in: subjectDeckIds } }),
    ReviewProgress.deleteMany({ cardId: { $in: cardIds } }),
    ReviewEvent.deleteMany({ cardId: { $in: cardIds } }),
  ])
}
