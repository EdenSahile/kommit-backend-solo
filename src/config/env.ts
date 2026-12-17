// Charge .env dans process.env. En tete de ce fichier, donc avant toute
// lecture de process.env, quel que soit l'ordre des imports ailleurs.
import 'dotenv/config'

const DEFAULT_PORT = 3000

export const PORT = Number(process.env.PORT ?? DEFAULT_PORT)

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL est absente. Copier .env.example en .env et la remplir.')
}

export const DATABASE_URL = process.env.DATABASE_URL

// Better Auth signe les cookies de session avec ce secret. Sans lui, il demarre en
// generant une valeur differente a chaque lancement : toutes les sessions sautent au
// redemarrage, et le symptome ne ressemble pas a une variable manquante.
if (!process.env.BETTER_AUTH_SECRET) {
  throw new Error('BETTER_AUTH_SECRET est absente. La generer avec : openssl rand -base64 32')
}

export const BETTER_AUTH_SECRET = process.env.BETTER_AUTH_SECRET

// L'URL publique du backend, celle que Better Auth utilise pour construire ses liens et
// verifier l'origine des requetes.
export const BETTER_AUTH_URL = process.env.BETTER_AUTH_URL ?? `http://localhost:${PORT}`

// Les origines autorisees telles qu'ecrites dans la variable : une seule chaine, les
// adresses separees par des virgules. Le decoupage et la valeur de repli sont dans
// cors.ts ; ce fichier ne fait que la lecture, parce qu'il est le seul a charger dotenv
// avant de toucher a process.env.
export const RAW_ALLOWED_ORIGINS = process.env.ALLOWED_ORIGINS

// Le DSN du projet Sentry, l'adresse vers laquelle les erreurs sont envoyees. Facultative :
// sans elle, Sentry.init s'execute sans rien transmettre. Lue par src/instrument.ts.
export const SENTRY_DSN = process.env.SENTRY_DSN

// Le nom sous lequel Sentry range les erreurs recues (dev, prod). Facultative.
export const SENTRY_ENVIRONMENT = process.env.SENTRY_ENVIRONMENT
