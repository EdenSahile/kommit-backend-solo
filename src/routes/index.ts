import { Router } from 'express'

import { authRoutes } from '@/routes/authRoutes.js'
import { dbHealthRoutes } from '@/routes/dbHealthRoutes.js'
import { healthRoutes } from '@/routes/healthRoutes.js'
import { meRoutes } from '@/routes/meRoutes.js'
import { rootRoutes } from '@/routes/rootRoutes.js'

export const routes = Router()

routes.use('/', rootRoutes)
routes.use('/health', healthRoutes)
routes.use('/db-health', dbHealthRoutes)
routes.use('/me', meRoutes)

// validateBody a besoin d'un corps deja parse : ce router doit donc rester monte apres
// express.json(), ce que garantit l'ordre de app.ts.
routes.use('/api/auth', authRoutes)
