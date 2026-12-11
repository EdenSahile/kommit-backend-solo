import express from 'express'

import { authHandler } from '@/middlewares/authHandler.js'
import { corsHandler } from '@/middlewares/corsHandler.js'
import { errorHandler } from '@/middlewares/errorHandler.js'
import { notFoundHandler } from '@/middlewares/notFoundHandler.js'
import { validateBody } from '@/middlewares/validateBody.js'
import { routes } from '@/routes/index.js'
import {
  signinSchema,
  signupSchema,
} from '@/services/auth/authValidation/authValidation.js'

export const app = express()

app.use(corsHandler)
app.use(express.json())

// La validation du signup est montee sur la route, avant le handler d'auth, et jamais
// dans ce handler (architecture-backend.md). Elle doit donc passer apres express.json(),
// qui lui donne un corps parse, et elle pose le corps normalise dans res.locals.body.
app.post('/api/auth/sign-up/email', validateBody(signupSchema))

// Le signin normalise aussi, sinon ' MARC@x.com ' ne retrouve pas le compte cree sous
// 'marc@x.com' (RM21). Releve par le smoke RM21 etape 2, qui repondait INVALID_CREDENTIALS.
app.post('/api/auth/sign-in/email', validateBody(signinSchema))

// Better Auth sert ses propres routes (CT4) : on les monte, on n'en ecrit aucune.
app.all('/api/auth/*splat', authHandler)

app.use(routes)
app.use(notFoundHandler)
app.use(errorHandler)
