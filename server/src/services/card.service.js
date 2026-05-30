import mongoose from 'mongoose'
import { Card } from '../models/card.model.js'
import { Deck } from '../models/deck.model.js'
import { ReviewEvent } from '../models/review-event.model.js'
import { ReviewProgress } from '../models/review-progress.model.js'
import { cleanText } from '../utils/clean-text.js'
import { HttpError } from '../utils/http-error.js'

function normalizeCardInput(input) {
  return {
    deckId: input.deckId,
    front: cleanText(input.front),
    back: cleanText(input.back),
    examples: cleanText(input.examples || ''),
  }
}

export async function listCards(query) {
  const filter = { deletedAt: null }
  if (query.deckId) {
    filter.deckId = query.deckId
  }
  if (query.q) {
    filter.$text = { $search: query.q }
  }

  const limit = Math.max(1, Math.min(200, Number(query.limit || 50)))
  const offset = Math.max(0, Number(query.offset || 0))
  const order = query.order === 'asc' ? 1 : -1
  const sortField = ['createdAt', 'updatedAt', 'front'].includes(query.sort) ? query.sort : 'updatedAt'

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
      { $sort: { [sortField]: order } },
      { $skip: offset },
      { $limit: limit },
    ])
    return cards
  }

  return Card.find(filter).sort({ [sortField]: order }).skip(offset).limit(limit).lean()
}

export async function getCardById(cardId) {
  const card = await Card.findOne({ _id: cardId, deletedAt: null }).lean()
  if (!card) throw new HttpError(404, 'CARD_NOT_FOUND', 'Card not found')
  return card
}

export async function createCard(input) {
  const normalized = normalizeCardInput(input)
  if (!normalized.deckId || !normalized.front || !normalized.back) {
    throw new HttpError(422, 'VALIDATION_ERROR', 'deckId, front, and back are required')
  }

  const deck = await Deck.findById(normalized.deckId).lean()
  if (!deck) throw new HttpError(404, 'DECK_NOT_FOUND', 'Deck not found')

  const card = await Card.create({
    deckId: normalized.deckId,
    front: normalized.front,
    back: normalized.back,
    examples: normalized.examples,
    section: 'user_added',
    sourceName: 'local_collection',
    sourceLine: 0,
    type: 'user_basic',
  })

  return card.toObject()
}

export async function updateCard(cardId, input) {
  const card = await Card.findOne({ _id: cardId, deletedAt: null })
  if (!card) throw new HttpError(404, 'CARD_NOT_FOUND', 'Card not found')

  if (input.deckId !== undefined) {
    if (!mongoose.Types.ObjectId.isValid(input.deckId)) {
      throw new HttpError(422, 'VALIDATION_ERROR', 'deckId must be a valid id')
    }
    const deck = await Deck.findById(input.deckId).lean()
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
  if (input.examples !== undefined) {
    card.examples = cleanText(input.examples || '')
  }

  await card.save()
  return card.toObject()
}

export async function deleteCard(cardId) {
  const card = await Card.findOne({ _id: cardId, deletedAt: null })
  if (!card) throw new HttpError(404, 'CARD_NOT_FOUND', 'Card not found')

  card.deletedAt = new Date()
  await card.save()
  await ReviewProgress.deleteOne({ cardId: card._id })
}

export async function deleteAllCards(query) {
  if (query.all !== 'true') {
    throw new HttpError(422, 'VALIDATION_ERROR', 'Pass all=true to confirm deleting all cards')
  }

  await Promise.all([
    Card.deleteMany({}),
    ReviewProgress.deleteMany({}),
    ReviewEvent.deleteMany({}),
  ])
}
