import type { SessionUser } from '@/types/apiContract.js'

/**
 * Reduit l'utilisateur de Better Auth au SessionUser du contrat. Better Auth porte aussi
 * emailVerified, image et des dates : le front ne connait que ces 3 champs.
 */
export const toSessionUser = (user: {
  id: string
  name: string
  email: string
}): SessionUser => ({
  id: user.id,
  name: user.name,
  email: user.email,
})
