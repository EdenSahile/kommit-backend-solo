import { Router } from 'express'

import { authHandler } from '@/middlewares/authHandler/authHandler.js'
import { validateBody } from '@/middlewares/validateBody/validateBody.js'
import {
  signinSchema,
  signupSchema,
} from '@/services/auth/authValidation/authValidation.js'

export const authRoutes = Router()

// L'ordre compte : les 2 routes nommees passent avant le splat, pour que la validation
// refuse en 400 avant que Better Auth ne soit appele. Ce router doit aussi etre monte apres
// express.json(), sans quoi validateBody lit un corps vide (voir routes/index.ts).
authRoutes.post('/sign-up/email', validateBody(signupSchema))
authRoutes.post('/sign-in/email', validateBody(signinSchema))

// Better Auth sert ses propres routes (CT4) : on les monte, on n'en ecrit aucune.
authRoutes.all('/*splat', authHandler)
