import { createReview, getReviewQueue, resetReviewProgress } from '../services/review.service.js'

export async function getReviewQueueController(req, res) {
  const deckIds = Array.isArray(req.query.deckId)
    ? req.query.deckId
    : req.query.deckId
      ? [req.query.deckId]
      : []
  const queue = await getReviewQueue({
    deckIds,
    limit: Number(req.query.limit || 100),
    subject: req.query.subject,
  })
  res.json(queue)
}

export async function createReviewController(req, res) {
  const result = await createReview(req.body)
  res.status(201).json(result)
}

export async function resetReviewProgressController(req, res) {
  await resetReviewProgress()
  res.status(204).end()
}
