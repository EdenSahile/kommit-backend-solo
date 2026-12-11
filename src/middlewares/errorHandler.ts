import type { NextFunction, Request, Response } from 'express'

import { toApiError } from '@/services/auth/authErrors/authErrors.js'

export const errorHandler = (
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) => {
  console.error(error)
  // Le front ne connait que la forme ApiError { code, message } du contrat. Le detail
  // technique reste dans les logs du serveur, il ne part jamais au client.
  res.status(500).json(toApiError(error))
}
