import { betterAuth } from 'better-auth'
import { prismaAdapter } from 'better-auth/adapters/prisma'

import { ALLOWED_ORIGINS } from '@/config/cors.js'
import { BETTER_AUTH_SECRET, BETTER_AUTH_URL } from '@/config/env.js'
import { prisma } from '@/repositories/prismaClient.js'
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from '@/services/auth/authValidation/authValidation.js'

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: 'postgresql' }),
  secret: BETTER_AUTH_SECRET,
  baseURL: BETTER_AUTH_URL,
  // Le front appelle depuis un autre port : sans ces origines, Better Auth refuse la
  // requete avant meme de la traiter (CT3).
  trustedOrigins: ALLOWED_ORIGINS,
  emailAndPassword: {
    enabled: true,
    // RM8 : un signup valide connecte l'utilisateur dans la foulee. C'est aussi ce qui
    // fait repondre le 422 de RM9 sur un doublon ; sans autoSignIn, Better Auth rend une
    // fausse reussite generique a la place.
    autoSignIn: true,
    // Les memes bornes que le schema Zod, lues sur la meme constante (CT9).
    minPasswordLength: PASSWORD_MIN_LENGTH,
    maxPasswordLength: PASSWORD_MAX_LENGTH,
  },
})
