import { Router } from 'express'
import {
	createReviewController,
	getReviewQueueController,
	resetReviewProgressController,
} from '../controllers/review.controller.js'
import { asyncHandler } from '../utils/async-handler.js'

const router = Router()

router.get('/review-queue', asyncHandler(getReviewQueueController))
router.post('/reviews', asyncHandler(createReviewController))
router.delete('/review-progress', asyncHandler(resetReviewProgressController))

export default router
