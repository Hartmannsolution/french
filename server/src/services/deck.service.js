import { Card } from '../models/card.model.js'
import { Deck } from '../models/deck.model.js'
import { ReviewProgress } from '../models/review-progress.model.js'
import { HttpError } from '../utils/http-error.js'
import { slugify } from '../utils/slug.js'
import { buildDeckSubjectFilter, resolveSubject } from '../utils/subject.js'

function normalizeActor(username) {
  const value = String(username || '').trim()
  return value || ''
}

function buildOwnedDeckClauses(actorUsername) {
  const owner = normalizeActor(actorUsername)
  if (!owner) return []
  return [{ ownerUsername: owner }, { ownerUsername: { $exists: false } }, { ownerUsername: '' }]
}

function toVisibility(value, fallback = 'private') {
  const normalized = String(value || '').trim().toLowerCase()
  if (normalized === 'public') return 'public'
  if (normalized === 'private') return 'private'
  return fallback
}

function andQuery(parts) {
  const clauses = (parts || []).filter(Boolean)
  if (clauses.length === 0) return {}
  if (clauses.length === 1) return clauses[0]
  return { $and: clauses }
}

function summarizeDeck(deck, actorUsername, stats = undefined) {
  const owner = normalizeActor(actorUsername)
  const deckOwner = String(deck.ownerUsername || '').trim()
  const isLegacyOwnerless = !deckOwner
  const ownedByActor = !owner || isLegacyOwnerless || deckOwner === owner

  return {
    ...deck,
    visibility: toVisibility(deck.visibility),
    ownerUsername: deckOwner,
    ownedByActor,
    canEdit: ownedByActor,
    ...(stats || {}),
  }
}

async function resolveAvailableDeckName(subject, ownerUsername, baseName) {
  const base = String(baseName || '').trim() || 'Imported Deck'
  for (let i = 0; i < 200; i += 1) {
    const suffix = i === 0 ? '' : ` (${i + 1})`
    const candidate = `${base}${suffix}`
    const slug = slugify(candidate)
    if (!slug) continue
    const existing = await Deck.findOne({ subject, ownerUsername, slug }).lean()
    if (!existing) return { name: candidate, slug }
  }
  throw new HttpError(409, 'DECK_CONFLICT', 'Could not generate a unique name for imported deck')
}

export async function listDecks({ includeStats = false, archived, subject, actorUsername, includeShared = false }) {
  const scopedSubject = resolveSubject(subject)
  const owner = normalizeActor(actorUsername)
  const subjectFilter = buildDeckSubjectFilter(scopedSubject)
  let accessFilter = {}

  if (owner) {
    const ownedClauses = buildOwnedDeckClauses(owner)
    if (includeShared) {
      accessFilter = {
        $or: [
        ...ownedClauses,
        {
          visibility: 'public',
          ownerUsername: { $nin: [owner, ''] },
        },
        ],
      }
    } else {
      accessFilter = { $or: ownedClauses }
    }
  }

  const archivedFilter =
    archived !== undefined
      ? {
          archived: archived === 'true',
        }
      : {}

  const filter = andQuery([subjectFilter, accessFilter, archivedFilter])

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

      return summarizeDeck(deck, owner, {
        total: cards.length,
        due,
        newCards,
        mastered,
      })
    }),
  )

  return stats
}

export async function getDeckById(deckId, { subject, actorUsername } = {}) {
  const scopedSubject = resolveSubject(subject)
  const owner = normalizeActor(actorUsername)
  const accessFilter = owner ? { $or: [...buildOwnedDeckClauses(owner), { visibility: 'public' }] } : {}
  const filter = andQuery([{ _id: deckId }, buildDeckSubjectFilter(scopedSubject), accessFilter])
  const deck = await Deck.findOne(filter).lean()
  if (!deck) throw new HttpError(404, 'DECK_NOT_FOUND', 'Deck not found')
  return summarizeDeck(deck, owner)
}

export async function createDeck({ name, description = '', subject, actorUsername, visibility = 'private' }) {
  const trimmedName = String(name || '').trim()
  if (!trimmedName) throw new HttpError(422, 'VALIDATION_ERROR', 'name is required')

  const slug = slugify(trimmedName)
  if (!slug) throw new HttpError(422, 'VALIDATION_ERROR', 'name must produce a valid slug')
  const scopedSubject = resolveSubject(subject)
  const owner = normalizeActor(actorUsername)

  const existing = await Deck.findOne({
    subject: scopedSubject,
    ownerUsername: owner,
    slug,
  }).lean()
  if (existing) throw new HttpError(409, 'DECK_CONFLICT', 'A deck with this name already exists')

  const deck = await Deck.create({
    subject: scopedSubject,
    ownerUsername: owner,
    visibility: toVisibility(visibility),
    name: trimmedName,
    slug,
    description: String(description || '').trim(),
    sourceType: 'user',
  })

  return summarizeDeck(deck.toObject(), owner)
}

export async function updateDeck(deckId, updates, { subject, actorUsername } = {}) {
  const scopedSubject = resolveSubject(subject)
  const owner = normalizeActor(actorUsername)
  const deck = await Deck.findOne({
    ...andQuery([
      { _id: deckId },
      buildDeckSubjectFilter(scopedSubject),
      owner ? { $or: buildOwnedDeckClauses(owner) } : {},
    ]),
  })
  if (!deck) throw new HttpError(404, 'DECK_NOT_FOUND', 'Deck not found')

  if (!deck.ownerUsername && owner) {
    deck.ownerUsername = owner
  }

  if (updates.name !== undefined) {
    const name = String(updates.name || '').trim()
    if (!name) throw new HttpError(422, 'VALIDATION_ERROR', 'name cannot be empty')
    const slug = slugify(name)
    const conflict = await Deck.findOne({
      subject: scopedSubject,
      ownerUsername: String(deck.ownerUsername || owner),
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
  if (updates.visibility !== undefined) {
    deck.visibility = toVisibility(updates.visibility, toVisibility(deck.visibility))
  }

  await deck.save()
  return summarizeDeck(deck.toObject(), owner)
}

export async function deleteDeck(deckId, { subject, actorUsername } = {}) {
  const scopedSubject = resolveSubject(subject)
  const owner = normalizeActor(actorUsername)
  const deck = await Deck.findOne({
    ...andQuery([
      { _id: deckId },
      buildDeckSubjectFilter(scopedSubject),
      owner ? { $or: buildOwnedDeckClauses(owner) } : {},
    ]),
  })
  if (!deck) throw new HttpError(404, 'DECK_NOT_FOUND', 'Deck not found')

  const cardCount = await Card.countDocuments({ deckId, deletedAt: null })
  if (cardCount > 0) {
    throw new HttpError(409, 'DECK_NOT_EMPTY', 'Cannot delete a deck that still has cards')
  }

  await deck.deleteOne()
}

export async function incorporatePublicDeck(sourceDeckId, { subject, actorUsername }) {
  const scopedSubject = resolveSubject(subject)
  const owner = normalizeActor(actorUsername)
  if (!owner) {
    throw new HttpError(422, 'VALIDATION_ERROR', 'Authenticated user is required to incorporate a deck')
  }

  const sourceDeck = await Deck.findOne({
    ...andQuery([{ _id: sourceDeckId }, buildDeckSubjectFilter(scopedSubject), { visibility: 'public' }]),
  }).lean()
  if (!sourceDeck) {
    throw new HttpError(404, 'DECK_NOT_FOUND', 'Public deck not found')
  }

  if (String(sourceDeck.ownerUsername || '') === owner) {
    throw new HttpError(409, 'DECK_CONFLICT', 'You already own this deck')
  }

  const { name, slug } = await resolveAvailableDeckName(scopedSubject, owner, `${sourceDeck.name} (copy)`)

  const newDeck = await Deck.create({
    subject: scopedSubject,
    ownerUsername: owner,
    visibility: 'private',
    name,
    slug,
    description: String(sourceDeck.description || '').trim(),
    sourceType: 'user',
    archived: false,
  })

  const sourceCards = await Card.find({ deckId: sourceDeck._id, deletedAt: null }).lean()
  if (sourceCards.length) {
    await Card.insertMany(
      sourceCards.map((card) => ({
        deckId: newDeck._id,
        front: card.front,
        back: card.back,
        context: card.context || '',
        section: card.section || 'root',
        sourceName: card.sourceName || 'shared_deck',
        sourceLine: Number(card.sourceLine || 0),
        type: card.type || 'user_basic',
        deletedAt: null,
      })),
      { ordered: true },
    )
  }

  return {
    deck: summarizeDeck(newDeck.toObject(), owner),
    copiedCards: sourceCards.length,
  }
}
