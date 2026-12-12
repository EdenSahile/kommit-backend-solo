import type { SessionUser } from '@/types/apiContract.js'

// @types/express 5 type res.locals en `LocalsObj & Locals`, ou LocalsObj vaut
// Record<string, any> : cette fusion ajoute donc le type de la cle connue, mais ne peut
// PAS interdire une cle inconnue, res.locals.sessionn passe toujours le typecheck.
// Ce qu'elle attrape, verifie avec tsc : lire res.locals.session.user sans garde donne
// « possibly undefined », et un champ du mauvais type est refuse.
// La cle est optionnelle a dessein, puisqu'elle n'existe que sur les routes qui montent
// requireSession.
declare global {
  namespace Express {
    interface Locals {
      session?: { user: SessionUser }
    }
  }
}
