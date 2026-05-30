import { Router } from 'express'
import {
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
router.get('/:deckId', asyncHandler(getDeckController))
router.patch('/:deckId', asyncHandler(updateDeckController))
router.delete('/:deckId', asyncHandler(deleteDeckController))

export default router
