import { listDecks, getDeckById, createDeck, updateDeck, deleteDeck } from '../services/deck.service.js'

export async function listDecksController(req, res) {
  const decks = await listDecks({
    includeStats: req.query.includeStats === 'true',
    archived: req.query.archived,
    subject: req.query.subject,
  })
  res.json(decks)
}

export async function getDeckController(req, res) {
  const deck = await getDeckById(req.params.deckId, { subject: req.query.subject })
  res.json(deck)
}

export async function createDeckController(req, res) {
  const deck = await createDeck({ ...req.body, subject: req.query.subject })
  res.status(201).json(deck)
}

export async function updateDeckController(req, res) {
  const deck = await updateDeck(req.params.deckId, req.body, { subject: req.query.subject })
  res.json(deck)
}

export async function deleteDeckController(req, res) {
  await deleteDeck(req.params.deckId, { subject: req.query.subject })
  res.status(204).end()
}
