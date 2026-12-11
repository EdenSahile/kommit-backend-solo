import type { Session, User } from 'better-auth'

// STUB test-first : la vraie instance betterAuth() (adapter Prisma, trustedOrigins,
// minPasswordLength, autoSignIn — CT3, CT4, CT9) arrive avec l'implementation.
// La forme de retour de getSession est celle verifiee dans better-auth 1.7.30
// (dist/api/routes/session.d.mts) : { session, user } ou null, jamais une exception.
export const auth = {
  api: {
    getSession: async (_options: {
      headers: Headers
    }): Promise<{ session: Session; user: User } | null> => null,
  },
}
