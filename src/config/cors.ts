// Les ports de developpement du frontend. Vite prend 5173, puis essaie les
// suivants quand il est deja occupe : 4 ports couvrent plusieurs instances
// ouvertes en meme temps.
export const ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:5175',
  'http://localhost:5176',
]
