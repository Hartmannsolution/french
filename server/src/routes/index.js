import { Router } from 'express'
import authRoutes from './auth.routes.js'
import cardRoutes from './card.routes.js'
import deckRoutes from './deck.routes.js'
import exportRoutes from './export.routes.js'
import importRoutes from './import.routes.js'
import healthRoutes from './health.routes.js'
import { requireAuth } from '../middleware/require-auth.js'
import reviewRoutes from './review.routes.js'
import settingsRoutes from './settings.routes.js'
import statsRoutes from './stats.routes.js'

const router = Router()

router.use('/health', healthRoutes)
router.use('/auth', authRoutes)
router.use(requireAuth)
router.use('/decks', deckRoutes)
router.use('/cards', cardRoutes)
router.use('/', reviewRoutes)
router.use('/settings', settingsRoutes)
router.use('/stats', statsRoutes)
router.use('/export', exportRoutes)
router.use('/import', importRoutes)

export default router
