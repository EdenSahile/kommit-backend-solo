import * as Sentry from '@sentry/node'
import express from 'express'

import { corsHandler } from '@/middlewares/corsHandler.js'
import { errorHandler } from '@/middlewares/errorHandler.js'
import { notFoundHandler } from '@/middlewares/notFoundHandler.js'
import { routes } from '@/routes/index.js'

export const app = express()

app.use(corsHandler)
app.use(express.json())
app.use(routes)
app.use(notFoundHandler)

// Avant errorHandler, qui repond au client et arrete la chaine : Sentry doit voir l'erreur
// avant qu'elle soit transformee en reponse. Il ne retient que les 500 et les erreurs sans
// statut, donc les erreurs metier en 4xx ne partent pas.
Sentry.setupExpressErrorHandler(app)

app.use(errorHandler)
