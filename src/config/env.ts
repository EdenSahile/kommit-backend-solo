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
