import type { ApiError } from '@/types/apiContract.js'

// Ce module traduit N'IMPORTE QUELLE erreur du serveur vers la forme ApiError du contrat.
// Il ne vit pas dans services/auth parce que son appelant, errorHandler, voit les erreurs de
// toutes les features : il y tirerait sa table de correspondance d'un module nommé pour
// l'auth, et le FORCED_STATUS de RM13 s'appliquerait à toute l'application depuis un dossier
// qui ne le laisse pas voir. Les codes reconnus ci-dessous sont ceux de Better Auth parce
// qu'il est la seule dépendance qui lève aujourd'hui ; ceux de F2 (LLM_QUOTA_EXCEEDED,
// LLM_UNAVAILABLE, SUMMARY_MALFORMED), déjà déclarés au contrat, viendront ici.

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

// Aucune requete HTTP n'arrive ici : sur les routes de Better Auth, c'est lui qui attrape
// l'erreur Prisma (voir EMAIL_TAKEN_CODES). La branche sert aux ecritures futures qui
// parleront a Prisma sans passer par lui.
// Le nom de la classe est verifie en plus du code : une panne reseau porte elle aussi un
// champ code (ETIMEDOUT, ECONNREFUSED), et le tester seul la ferait passer pour un doublon.
const isUniqueViolation = (error: unknown): boolean => {
  if (typeof error !== 'object' || error === null) return false
  const { name, code } = error as { name?: unknown; code?: unknown }
  return name === 'PrismaClientKnownRequestError' && code === 'P2002'
}

// 2 codes donnent le meme doublon. USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL vient du
// pre-controle de Better Auth, qui cherche l'email avant d'ecrire. FAILED_TO_CREATE_USER
// vient du cas concurrent : 2 signups du meme email passent tous les 2 ce pre-controle,
// la contrainte UNIQUE tranche, et Better Auth attrape lui-meme l'erreur Prisma pour la
// relancer sous ce code (verifie dans better-auth 1.7.30, dist/api/routes/sign-up.mjs).
const EMAIL_TAKEN_CODES = new Set([
  'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL',
  'FAILED_TO_CREATE_USER',
])

export const toApiError = (error: unknown): ApiError => {
  const code = bodyCodeOf(error)

  if (code !== null && EMAIL_TAKEN_CODES.has(code)) {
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

// RM13 impose une reponse identique quelle que soit la raison de l'echec. Better Auth
// repond 400 sur un email mal forme (INVALID_EMAIL) et 401 sur un mot de passe faux :
// relayer son statut laisserait le statut distinguer les 2 cas que le code et le message
// confondent. Le statut de ce code-la est donc le notre, pas le sien.
const FORCED_STATUS: Partial<Record<ApiError['code'], number>> = {
  INVALID_CREDENTIALS: 401,
}

/** Le statut a repondre pour cette erreur, ou `fallback` quand le contrat n'en impose pas. */
export const statusFor = (apiError: ApiError, fallback: number): number =>
  FORCED_STATUS[apiError.code] ?? fallback
