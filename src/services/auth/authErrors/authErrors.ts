import type { ApiError } from '@/types/apiContract.js'

// Au signin, Better Auth valide le format de l'email AVANT de chercher en base et leve
// INVALID_EMAIL. Le traiter a part revelerait que l'email n'existe pas : RM13 impose un
// message generique qui ne dit jamais lequel des 2 champs est faux. Les 2 codes sortent
// donc identiques, message compris.
const CREDENTIALS_CODES = new Set(['INVALID_EMAIL', 'INVALID_EMAIL_OR_PASSWORD'])

const MESSAGES = {
  EMAIL_ALREADY_EXISTS: 'Un compte avec cet email existe déjà',
  INVALID_CREDENTIALS: 'Email ou mot de passe incorrect',
  INTERNAL_ERROR: 'Une erreur interne est survenue',
} as const

// On reconnait la FORME { body: { code } }, pas le type APIError. Les erreurs de Better
// Auth la portent, et le wrapper d'authHandler peut passer ici le corps JSON d'une
// reponse en echec enveloppe dans { body }, sans avoir a fabriquer une fausse exception.
const bodyCodeOf = (error: unknown): string | null => {
  if (typeof error !== 'object' || error === null) return null
  const body = (error as { body?: unknown }).body
  if (typeof body !== 'object' || body === null) return null
  const code = (body as { code?: unknown }).code
  return typeof code === 'string' ? code : null
}

// Le nom de la classe est verifie en plus du code : une panne reseau porte elle aussi un
// champ code (ETIMEDOUT, ECONNREFUSED), et le tester seul la ferait passer pour un doublon.
const isUniqueViolation = (error: unknown): boolean => {
  if (typeof error !== 'object' || error === null) return false
  const { name, code } = error as { name?: unknown; code?: unknown }
  return name === 'PrismaClientKnownRequestError' && code === 'P2002'
}

export const toApiError = (error: unknown): ApiError => {
  const code = bodyCodeOf(error)

  if (code === 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL') {
    return { code: 'EMAIL_ALREADY_EXISTS', message: MESSAGES.EMAIL_ALREADY_EXISTS }
  }

  if (code !== null && CREDENTIALS_CODES.has(code)) {
    return { code: 'INVALID_CREDENTIALS', message: MESSAGES.INVALID_CREDENTIALS }
  }

  if (isUniqueViolation(error)) {
    return { code: 'EMAIL_ALREADY_EXISTS', message: MESSAGES.EMAIL_ALREADY_EXISTS }
  }

  // Tout le reste, y compris une APIError en 500 : le message d'origine n'est jamais
  // relaye, il peut porter du detail technique ou de l'anglais.
  return { code: 'INTERNAL_ERROR', message: MESSAGES.INTERNAL_ERROR }
}
