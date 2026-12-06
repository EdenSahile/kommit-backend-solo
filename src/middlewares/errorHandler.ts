import type { NextFunction, Request, Response } from 'express'

// Express reconnait un middleware d'erreur a ses 4 parametres, pas a son nom :
// retirer _next, meme inutilise, le transformerait en middleware ordinaire
// qui ne recevrait plus jamais d'erreur.
export const errorHandler = (
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) => {
  console.error(error)

  res.status(500).json({ error: 'Erreur interne du serveur' })
}
