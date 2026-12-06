import type { Request, Response } from 'express'

export const notFoundHandler = (req: Request, res: Response) => {
  res.status(404).json({
    error: `Route introuvable : ${req.method} ${req.originalUrl}`,
  })
}
