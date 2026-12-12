import { APIError, BASE_ERROR_CODES } from 'better-auth'
import { describe, expect, it } from 'vitest'

import { statusFor, toApiError } from '@/services/auth/authErrors/authErrors.js'

// Les 2 erreurs ci-dessous sont construites EXACTEMENT comme Better Auth 1.7.30 les leve,
// releve dans son dist : sign-up/email fait
//   `throw APIError.from('UNPROCESSABLE_ENTITY', BASE_ERROR_CODES.USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL)`
// et sign-in/email
//   `throw APIError.from('UNAUTHORIZED', BASE_ERROR_CODES.INVALID_EMAIL_OR_PASSWORD)`.
// L'instance porte { name: 'APIError', status, statusCode, body: { code, message } } ;
// le code est bien USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL, pas USER_ALREADY_EXISTS
// (celui-la n'existe que dans le plugin admin).
const emailAlreadyTakenError = APIError.from(
  'UNPROCESSABLE_ENTITY',
  BASE_ERROR_CODES.USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL,
)
// Le cas CONCURRENT : 2 signups du meme email passent tous les 2 le pre-controle, la
// contrainte UNIQUE tranche, et Better Auth attrape lui-meme l'erreur Prisma pour la
// relancer sous ce code (dist/api/routes/sign-up.mjs, `catch (e)` puis
// `throw APIError.from('UNPROCESSABLE_ENTITY', BASE_ERROR_CODES.FAILED_TO_CREATE_USER)`).
// C'est donc cette forme-la qui arrive par le flux HTTP, et jamais l'erreur Prisma brute.
const concurrentSignupError = APIError.from(
  'UNPROCESSABLE_ENTITY',
  BASE_ERROR_CODES.FAILED_TO_CREATE_USER,
)
const wrongCredentialsError = APIError.from(
  'UNAUTHORIZED',
  BASE_ERROR_CODES.INVALID_EMAIL_OR_PASSWORD,
)

// Forme relevee dans @prisma/client-runtime-utils 7.10.1 : la classe pose
// name = 'PrismaClientKnownRequestError', code = 'P2002' pour une violation de UNIQUE,
// et meta porte le champ en cause.
const uniqueViolationError = Object.assign(
  new Error('Unique constraint failed on the fields: (`email`)'),
  {
    name: 'PrismaClientKnownRequestError',
    code: 'P2002',
    clientVersion: '7.10.1',
    meta: { modelName: 'User', target: ['email'] },
  },
)

describe('RM9 — email deja utilise, EMAIL_ALREADY_EXISTS', () => {
  it('convertit le refus de Better Auth en EMAIL_ALREADY_EXISTS', () => {
    const apiError = toApiError(emailAlreadyTakenError)

    expect(apiError.code).toBe('EMAIL_ALREADY_EXISTS')
  })

  it('rend le message francais du contrat, pas l\'anglais de Better Auth', () => {
    const apiError = toApiError(emailAlreadyTakenError)

    expect(apiError.message).toBe('Un compte avec cet email existe déjà')
  })

  it('convertit le doublon concurrent, qui arrive en FAILED_TO_CREATE_USER', () => {
    const apiError = toApiError(concurrentSignupError)

    expect(apiError.code).toBe('EMAIL_ALREADY_EXISTS')
  })

  // Cette branche ne couvre AUCUNE requete HTTP : sur les routes de Better Auth, c'est lui
  // qui attrape l'erreur Prisma (voir concurrentSignupError). Elle sert aux ecritures
  // futures qui parleront a Prisma sans passer par lui.
  it('convertit une violation de la contrainte UNIQUE de Prisma en EMAIL_ALREADY_EXISTS, jamais en INTERNAL_ERROR', () => {
    const apiError = toApiError(uniqueViolationError)

    expect(apiError.code).toBe('EMAIL_ALREADY_EXISTS')
  })
})

describe('RM13 — identifiants incorrects, INVALID_CREDENTIALS', () => {
  it('convertit le refus de Better Auth en INVALID_CREDENTIALS', () => {
    const apiError = toApiError(wrongCredentialsError)

    expect(apiError.code).toBe('INVALID_CREDENTIALS')
  })

  it('rend un message a nous, et jamais le texte anglais de Better Auth', () => {
    const apiError = toApiError(wrongCredentialsError)

    expect(apiError.message.length).toBeGreaterThan(0)
    expect(apiError.message).not.toBe(BASE_ERROR_CODES.INVALID_EMAIL_OR_PASSWORD.message)
  })
})

describe('RM18, RM19 — panne, INTERNAL_ERROR distinct du metier', () => {
  it.each([
    ['une erreur inconnue', new Error('boom')],
    ['un timeout', Object.assign(new Error('timeout'), { code: 'ETIMEDOUT' })],
    ['une erreur 500 de Better Auth', APIError.from('INTERNAL_SERVER_ERROR', BASE_ERROR_CODES.FAILED_TO_GET_SESSION)],
    ['une base injoignable', Object.assign(new Error('connect ECONNREFUSED'), { name: 'PrismaClientInitializationError' })],
    ['une chaine jetee telle quelle', 'boom'],
    ['rien du tout', undefined],
  ])('convertit %s en INTERNAL_ERROR', (_cas, thrown) => {
    const apiError = toApiError(thrown)

    expect(apiError.code).toBe('INTERNAL_ERROR')
  })

  it('rend un message francais au lieu de l\'erreur brute', () => {
    const apiError = toApiError(new Error('Something went terribly wrong'))

    expect(apiError.message.length).toBeGreaterThan(0)
    expect(apiError.message).not.toBe('Something went terribly wrong')
  })

  it('garde INTERNAL_ERROR distinct des codes metier, pour que le front affiche un autre message', () => {
    const businessCodes = [
      toApiError(emailAlreadyTakenError).code,
      toApiError(wrongCredentialsError).code,
    ]

    const breakdownCode = toApiError(new Error('boom')).code

    expect(businessCodes).not.toContain(breakdownCode)
  })

  it('n\'expose jamais la forme d\'erreur de la dependance, seulement { code, message }', () => {
    const apiError = toApiError(emailAlreadyTakenError)

    expect(Object.keys(apiError).sort()).toEqual(['code', 'message'])
  })
})

describe('RM13 — le statut ne distingue pas ce que le code confond', () => {
  // Better Auth repond 400 sur un email mal forme et 401 sur un mot de passe faux. Les 2
  // ressortent en INVALID_CREDENTIALS : le statut doit etre le meme, sinon il revele lequel
  // des 2 champs est en cause.
  it.each([400, 401, 422])('force le 401 sur INVALID_CREDENTIALS, quel que soit le statut d\'origine (%i)', (upstreamStatus) => {
    const apiError = toApiError(wrongCredentialsError)

    expect(statusFor(apiError, upstreamStatus)).toBe(401)
  })

  it('garde le statut d\'origine pour les codes dont le contrat n\'impose rien', () => {
    const apiError = toApiError(emailAlreadyTakenError)

    expect(statusFor(apiError, 422)).toBe(422)
  })
})
