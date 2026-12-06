// Charge .env dans process.env. En tete de ce fichier, donc avant toute
// lecture de process.env, quel que soit l'ordre des imports ailleurs.
import 'dotenv/config'

const DEFAULT_PORT = 3000

export const PORT = Number(process.env.PORT ?? DEFAULT_PORT)

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL est absente. Copier .env.example en .env et la remplir.')
}

export const DATABASE_URL = process.env.DATABASE_URL
