import cors from 'cors'
import express from 'express'

import { ALLOWED_ORIGINS } from '@/config/cors.js'
import { errorHandler } from '@/middlewares/errorHandler.js'
import { notFoundHandler } from '@/middlewares/notFoundHandler.js'
import { routes } from '@/routes/index.js'

export const app = express()

app.use(cors({ origin: ALLOWED_ORIGINS }))
app.use(express.json())
app.use(routes)
app.use(notFoundHandler)
app.use(errorHandler)
