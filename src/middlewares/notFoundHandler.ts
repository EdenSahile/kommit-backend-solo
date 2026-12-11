import type { Request, Response } from 'express'

import type { ApiError } from '@/types/apiContract.js'

export const notFoundHandler = (req: Request, res: Response) => {
  const apiError: ApiError = {
    code: 'INTERNAL_ERROR',
    message: `Route introuvable : ${req.method} ${req.originalUrl}`,
  }
  res.status(404).json(apiError)
}
