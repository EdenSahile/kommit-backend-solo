import { betterAuth } from 'better-auth'
import { prismaAdapter } from 'better-auth/adapters/prisma'

import { ALLOWED_ORIGINS } from '@/config/cors.js'
import { BETTER_AUTH_SECRET, BETTER_AUTH_URL } from '@/config/env.js'
import { prisma } from '@/repositories/prismaClient.js'
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from '@/services/auth/authValidation/authValidation.js'

// En ligne, le front et le back sont sur 2 domaines differents : le navigateur ne renvoie
// alors le cookie de session que s'il porte SameSite=None, et un cookie SameSite=None sans
// Secure est refuse. On se cale donc sur le meme critere que Better Auth, qui deduit Secure
// du protocole de baseURL (verifie dans better-auth 1.7.30, dist/cookies/index.mjs ligne 23).
// En local, baseURL est en http:// : garder 'lax', sinon les sessions locales sautent.
const isHttps = BETTER_AUTH_URL.startsWith('https://')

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
  advanced: {
    // Better Auth pose sameSite: 'lax' par defaut (dist/cookies/index.mjs ligne 35), et
    // defaultCookieAttributes est etale apres ses valeurs par defaut (ligne 39), donc c'est
    // bien lui qui tranche. Secure n'est pas repris ici : il est deja deduit de baseURL.
    defaultCookieAttributes: {
      sameSite: isHttps ? 'none' : 'lax',
    },
    // Sans ce reglage, le rate limiting compte tous les visiteurs dans un seul seau :
    // Better Auth lit x-forwarded-for par defaut, mais refuse un en-tete a plusieurs
    // valeurs faute de trustedProxies (@better-auth/core 1.7.30, dist/utils/ip.mjs :
    // "Otherwise only a single-value header is trusted"). Chez Render, il en contient
    // toujours 3, et la premiere est celle que le client a ecrite.
    //
    // cf-connecting-ip porte une seule valeur, et il a ete mesure non falsifiable sur
    // le service deployé : une requete qui le porte recoit un 403 de Cloudflare et
    // n'atteint jamais le serveur. Si Render cessait de passer par Cloudflare, l'en-tete
    // disparaitrait et on retomberait sur le seau partage, jamais sur une IP usurpee.
    ipAddress: {
      ipAddressHeaders: ['cf-connecting-ip'],
    },
  },
})
