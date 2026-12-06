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
app.use(errorHandler)
