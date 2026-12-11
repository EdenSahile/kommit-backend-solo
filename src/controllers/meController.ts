import type { Request, Response } from 'express'

import { toSessionUser } from '@/services/me/meService.js'

// requireSession a pose la session dans res.locals et refuse la requete sans elle : si on
// arrive ici, elle existe.
export const getMe = (_req: Request, res: Response) => {
  res.json(toSessionUser(res.locals.session.user))
}
