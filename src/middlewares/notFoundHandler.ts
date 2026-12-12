import type { Request, Response } from 'express'

import type { ApiError } from '@/types/apiContract.js'

// Le code reste INTERNAL_ERROR faute de mieux : le contrat n'a pas de code pour une route
// inconnue. Le front le traite comme une panne re-tentable, ce qui est faux pour une URL qui
// n'existera jamais. Ajouter ROUTE_NOT_FOUND au contrat se decide avec le front, en KOM-07.
//
// Le message ne reprend ni la methode ni l'URL : c'etait renvoyer a l'appelant du texte
// qu'il a lui-meme choisi, et ca n'apprend rien au visiteur.
export const notFoundHandler = (_req: Request, res: Response) => {
  const apiError: ApiError = {
    code: 'INTERNAL_ERROR',
    message: 'Route introuvable',
  }
  res.status(404).json(apiError)
}
