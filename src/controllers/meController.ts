import type { Request, Response } from 'express'

import { toSessionUser } from '@/services/me/meService.js'

export const getMe = (_req: Request, res: Response) => {
  const { session } = res.locals

  // requireSession refuse la requete sans session : arriver ici sans elle veut dire que le
  // middleware manque sur la route. C'est un defaut de cablage, pas une erreur du visiteur,
  // donc une exception pour le middleware d'erreur, et non un 401.
  if (!session) throw new Error('getMe appele sur une route sans requireSession')

  res.json(toSessionUser(session.user))
}
