import type { NextFunction, Request, Response } from 'express'

// STUB test-first : laisse tout passer, ne protege rien. Le refus en 401 sans session
// (RM2) arrive avec l'implementation.
export const requireSession = async (
  _req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  next()
}
