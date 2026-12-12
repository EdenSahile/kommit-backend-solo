import { fromNodeHeaders } from 'better-auth/node'
import type { NextFunction, Request, Response } from 'express'

import { auth } from '@/config/auth.js'
import type { ApiError } from '@/types/apiContract.js'

const UNAUTHORIZED: ApiError = {
  code: 'UNAUTHORIZED',
  message: 'Authentification requise',
}

export const requireSession = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const session = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  })

  if (!session) {
    res.status(401).json(UNAUTHORIZED)
    return
  }

  res.locals.session = session
  next()
}
