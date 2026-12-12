import type { NextFunction, Request, Response } from 'express'

import { statusFor, toApiError } from '@/services/errors/apiErrors/apiErrors.js'

// Les APIError de Better Auth portent leur statut. Sans le relire, une erreur metier
// reconnue par toApiError sortirait en 500 avec un code 4xx dans le corps, et le front,
// qui distingue les pannes des erreurs metier (RM18, RM19), recevrait un couple incoherent.
const statusOf = (error: unknown): number => {
  if (typeof error !== 'object' || error === null) return 500
  const { statusCode } = error as { statusCode?: unknown }
  return typeof statusCode === 'number' ? statusCode : 500
}

export const errorHandler = (
  error: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  console.error(error)

  // Les en-tetes sont deja partis (flux SSE de F2, reponse en cours d'envoi) : on ne peut
  // plus ecrire de statut sans lever ERR_HTTP_HEADERS_SENT. Express ferme la connexion.
  if (res.headersSent) {
    next(error)
    return
  }

  // Le front ne connait que la forme ApiError { code, message } du contrat. Le detail
  // technique reste dans les logs du serveur, il ne part jamais au client.
  const apiError = toApiError(error)

  res.status(statusFor(apiError, statusOf(error))).json(apiError)
}
