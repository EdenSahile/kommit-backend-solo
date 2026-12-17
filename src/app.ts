import express from 'express'

import { corsHandler } from '@/middlewares/corsHandler.js'
import { errorHandler } from '@/middlewares/errorHandler.js'
import { notFoundHandler } from '@/middlewares/notFoundHandler.js'
import { routes } from '@/routes/index.js'

export const app = express()

// MESURE TEMPORAIRE, A RETIRER. Render ne documente pas les en-tetes poses par son
// proxy, et Better Auth refuse un x-forwarded-for a plusieurs valeurs faute de
// trustedProxies. On regarde donc ce qui arrive reellement avant de configurer quoi
// que ce soit. Seule la forme de l'en-tete est journalisee, jamais un corps de requete.
app.use((req, _res, next) => {
  console.log('[mesure proxy]', req.method, req.path, {
    'x-forwarded-for': req.headers['x-forwarded-for'],
    'x-real-ip': req.headers['x-real-ip'],
    'x-forwarded-proto': req.headers['x-forwarded-proto'],
    'cf-connecting-ip': req.headers['cf-connecting-ip'],
    'true-client-ip': req.headers['true-client-ip'],
  })
  next()
})

app.use(corsHandler)
app.use(express.json())
app.use(routes)
app.use(notFoundHandler)
app.use(errorHandler)
