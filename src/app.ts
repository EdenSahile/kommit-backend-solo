import express from 'express'

import { notFoundHandler } from '@/middlewares/notFoundHandler.js'
import { routes } from '@/routes/index.js'

export const app = express()

app.use(express.json())
app.use(routes)
app.use(notFoundHandler)
