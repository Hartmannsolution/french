import { Router } from 'express'
import { importSnapshotController } from '../controllers/export.controller.js'
import { asyncHandler } from '../utils/async-handler.js'

const router = Router()

router.post('/', asyncHandler(importSnapshotController))

export default router
