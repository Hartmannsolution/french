import { Router } from 'express'
import { getSettingsController, updateSettingsController } from '../controllers/settings.controller.js'
import { asyncHandler } from '../utils/async-handler.js'

const router = Router()

router.get('/', asyncHandler(getSettingsController))
router.patch('/', asyncHandler(updateSettingsController))

export default router
