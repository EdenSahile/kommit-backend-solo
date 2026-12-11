import type { NextFunction, Request, Response } from 'express'
import type { ZodType } from 'zod'

import type { ApiError } from '@/types/apiContract.js'

/**
 * Refuse la requete en 400 quand le corps ne passe pas le schema, et pose le resultat
 * normalise dans `res.locals.body` pour la suite de la chaine.
 */
export const validateBody =
  <T>(schema: ZodType<T>) =>
  (req: Request, res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.body)

    if (!parsed.success) {
      const apiError: ApiError = {
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues.map((issue) => issue.message).join(' '),
      }
      res.status(400).json(apiError)
      return
    }

    res.locals.body = parsed.data
    next()
  }
