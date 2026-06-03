import { Router } from 'express'
import { getAuthStatusController, getMeController, loginController, registerController } from '../controllers/auth.controller.js'
import { requireAuth } from '../middleware/require-auth.js'

const router = Router()

router.get('/status', getAuthStatusController)
router.post('/login', loginController)
router.post('/register', registerController)
router.get('/me', requireAuth, getMeController)

export default router
