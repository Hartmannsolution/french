import { Router } from 'express'
import { getOverviewStatsController } from '../controllers/stats.controller.js'
import { asyncHandler } from '../utils/async-handler.js'

const router = Router()

router.get('/overview', asyncHandler(getOverviewStatsController))

export default router
