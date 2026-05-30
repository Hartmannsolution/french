import { Router } from 'express'
import { exportSnapshotController } from '../controllers/export.controller.js'
import { asyncHandler } from '../utils/async-handler.js'

const router = Router()

router.get('/', asyncHandler(exportSnapshotController))

export default router
