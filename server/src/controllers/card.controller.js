import {
  createCard,
  deleteAllCards,
  deleteCard,
  getCardById,
  listCards,
  updateCard,
} from '../services/card.service.js'

export async function listCardsController(req, res) {
  const cards = await listCards({ ...req.query, actorUsername: req.auth?.username })
  res.json(cards)
}

export async function getCardController(req, res) {
  const card = await getCardById(req.params.cardId, {
    subject: req.query.subject,
    actorUsername: req.auth?.username,
  })
  res.json(card)
}

export async function createCardController(req, res) {
  const card = await createCard({
    ...req.body,
    subject: req.query.subject,
    actorUsername: req.auth?.username,
  })
  res.status(201).json(card)
}

export async function deleteAllCardsController(req, res) {
  await deleteAllCards({ ...req.query, actorUsername: req.auth?.username })
  res.status(204).end()
}

export async function updateCardController(req, res) {
  const card = await updateCard(req.params.cardId, req.body, {
    subject: req.query.subject,
    actorUsername: req.auth?.username,
  })
  res.json(card)
}

export async function deleteCardController(req, res) {
  await deleteCard(req.params.cardId, {
    subject: req.query.subject,
    actorUsername: req.auth?.username,
  })
  res.status(204).end()
}
