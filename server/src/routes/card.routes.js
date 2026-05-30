import { Router } from 'express'
import {
  createCardController,
  deleteAllCardsController,
  deleteCardController,
  getCardController,
  listCardsController,
  updateCardController,
} from '../controllers/card.controller.js'
import { asyncHandler } from '../utils/async-handler.js'

const router = Router()

router.get('/', asyncHandler(listCardsController))
router.post('/', asyncHandler(createCardController))
router.delete('/', asyncHandler(deleteAllCardsController))
router.get('/:cardId', asyncHandler(getCardController))
router.patch('/:cardId', asyncHandler(updateCardController))
router.delete('/:cardId', asyncHandler(deleteCardController))

export default router
