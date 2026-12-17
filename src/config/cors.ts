import { RAW_ALLOWED_ORIGINS } from '@/config/env.js'

// Les ports de developpement du frontend. Vite prend 5173, puis essaie les
// suivants quand il est deja occupe : 4 ports couvrent plusieurs instances
// ouvertes en meme temps. C'est la valeur de repli, celle du poste local ;
// en ligne, ALLOWED_ORIGINS porte les vraies origines.
const DEFAULT_ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:5175',
  'http://localhost:5176',
]

const parseOrigins = (raw: string) =>
  raw
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0)

const parsedOrigins = RAW_ALLOWED_ORIGINS ? parseOrigins(RAW_ALLOWED_ORIGINS) : []

// Une variable presente mais vide laisserait l'API sans aucune origine autorisee, donc
// injoignable depuis un navigateur : on retombe alors sur les origines locales plutot
// que sur une liste vide.
export const ALLOWED_ORIGINS =
  parsedOrigins.length > 0 ? parsedOrigins : DEFAULT_ALLOWED_ORIGINS
