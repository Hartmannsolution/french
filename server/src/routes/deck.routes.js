import { Router } from 'express'
import {
  incorporatePublicDeckController,
  createDeckController,
  deleteDeckController,
  getDeckController,
  listDecksController,
  updateDeckController,
} from '../controllers/deck.controller.js'
import { asyncHandler } from '../utils/async-handler.js'

const router = Router()

router.get('/', asyncHandler(listDecksController))
router.post('/', asyncHandler(createDeckController))
router.post('/:deckId/incorporate', asyncHandler(incorporatePublicDeckController))
router.get('/:deckId', asyncHandler(getDeckController))
router.patch('/:deckId', asyncHandler(updateDeckController))
router.delete('/:deckId', asyncHandler(deleteDeckController))

export default router
