import { Router } from 'express'

import { authHandler } from '@/middlewares/authHandler/authHandler.js'
import { validateBody } from '@/middlewares/validateBody/validateBody.js'
import {
  signinSchema,
  signupSchema,
} from '@/services/auth/authValidation/authValidation.js'

export const authRoutes = Router()

// L'ordre compte : la validation est montee sur les 2 routes nommees avant le splat, pour
// que res.locals.body contienne le corps normalise quand authHandler reconstruit la requete.
authRoutes.post('/sign-up/email', validateBody(signupSchema))

// Le signin normalise aussi, sinon ' MARC@x.com ' ne retrouve pas le compte cree sous
// 'marc@x.com' (RM21). Releve par le smoke RM21 etape 2, qui repondait INVALID_CREDENTIALS.
authRoutes.post('/sign-in/email', validateBody(signinSchema))

// Better Auth sert ses propres routes (CT4) : on les monte, on n'en ecrit aucune.
authRoutes.all('/*splat', authHandler)
