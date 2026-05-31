import { Router } from 'express'
import { getSettingsController, renameSubjectController, updateSettingsController } from '../controllers/settings.controller.js'
import { asyncHandler } from '../utils/async-handler.js'

const router = Router()

router.get('/', asyncHandler(getSettingsController))
router.patch('/', asyncHandler(updateSettingsController))
router.patch('/subject', asyncHandler(renameSubjectController))

export default router
