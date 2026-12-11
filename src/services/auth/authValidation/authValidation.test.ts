import { describe, expect, it } from 'vitest'

import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  signupSchema,
} from '@/services/auth/authValidation/authValidation.js'

const validSignup = {
  name: 'Marc',
  email: 'marc@x.com',
  password: 'motdepasse',
}

const issueMessages = (parsed: ReturnType<typeof signupSchema.safeParse>) =>
  parsed.error?.issues.map((issue) => issue.message).join(' | ')

describe('RM10 — email mal forme ou mot de passe hors bornes, refuse', () => {
  it.each(['marc', 'marc@', '@x.com', 'marc x@x.com', 'marc@x', ''])(
    'refuse l\'email mal forme "%s"',
    (malformedEmail) => {
      const signupWithMalformedEmail = { ...validSignup, email: malformedEmail }

      const refusedSignup = signupSchema.safeParse(signupWithMalformedEmail)

      expect(refusedSignup.success).toBe(false)
    },
  )

  it('accepte un email bien forme', () => {
    const acceptedSignup = signupSchema.safeParse(validSignup)

    expect(acceptedSignup.success).toBe(true)
  })

  it('refuse un mot de passe plus court que le minimum partage', () => {
    const tooShortSignup = { ...validSignup, password: 'a'.repeat(PASSWORD_MIN_LENGTH - 1) }

    const refusedSignup = signupSchema.safeParse(tooShortSignup)

    expect(refusedSignup.success).toBe(false)
  })

  it('accepte un mot de passe exactement au minimum', () => {
    const minimalSignup = { ...validSignup, password: 'a'.repeat(PASSWORD_MIN_LENGTH) }

    const acceptedSignup = signupSchema.safeParse(minimalSignup)

    expect(acceptedSignup.success).toBe(true)
  })

  it('refuse un mot de passe plus long que le maximum', () => {
    const tooLongSignup = { ...validSignup, password: 'a'.repeat(PASSWORD_MAX_LENGTH + 1) }

    const refusedSignup = signupSchema.safeParse(tooLongSignup)

    expect(refusedSignup.success).toBe(false)
  })

  it('accepte un mot de passe exactement au maximum', () => {
    const maximalSignup = { ...validSignup, password: 'a'.repeat(PASSWORD_MAX_LENGTH) }

    const acceptedSignup = signupSchema.safeParse(maximalSignup)

    expect(acceptedSignup.success).toBe(true)
  })

  it('refuse un mot de passe absent', () => {
    const signupWithoutPassword = { name: validSignup.name, email: validSignup.email }

    const refusedSignup = signupSchema.safeParse(signupWithoutPassword)

    expect(refusedSignup.success).toBe(false)
  })

  it('porte le minimum de CT9 sur une constante partagee, a 8, et le maximum a 128', () => {
    expect(PASSWORD_MIN_LENGTH).toBe(8)
    expect(PASSWORD_MAX_LENGTH).toBe(128)
  })

  it('annonce le meme minimum dans le message d\'erreur (CT9)', () => {
    const tooShortSignup = { ...validSignup, password: 'a'.repeat(PASSWORD_MIN_LENGTH - 1) }

    const refusedSignup = signupSchema.safeParse(tooShortSignup)

    expect(issueMessages(refusedSignup) ?? '').toContain(String(PASSWORD_MIN_LENGTH))
  })
})

describe('RM11 — signup sans prenom, refuse', () => {
  it('refuse un prenom absent du corps', () => {
    const signupWithoutName = { email: validSignup.email, password: validSignup.password }

    const refusedSignup = signupSchema.safeParse(signupWithoutName)

    expect(refusedSignup.success).toBe(false)
  })

  it('refuse un prenom vide', () => {
    const signupWithEmptyName = { ...validSignup, name: '' }

    const refusedSignup = signupSchema.safeParse(signupWithEmptyName)

    expect(refusedSignup.success).toBe(false)
  })
})

describe('RM20 — prenom d\'espaces seulement, refuse', () => {
  it.each(['   ', ' ', '\t', '\n  '])('refuse le prenom "%s", vide une fois les espaces retires', (blankName) => {
    const signupWithBlankName = { ...validSignup, name: blankName }

    const refusedSignup = signupSchema.safeParse(signupWithBlankName)

    expect(refusedSignup.success).toBe(false)
  })
})

describe('RM21 — normalisation de l\'email et du prenom (CT7, CT8)', () => {
  it('met l\'email en minuscules et retire les espaces autour', () => {
    const signupWithNoisyEmail = { ...validSignup, email: ' MARC@x.com ' }

    const normalizedSignup = signupSchema.safeParse(signupWithNoisyEmail)

    expect(normalizedSignup.data?.email).toBe('marc@x.com')
  })

  it('retire les espaces autour du prenom', () => {
    const signupWithNoisyName = { ...validSignup, name: '  Marc  ' }

    const normalizedSignup = signupSchema.safeParse(signupWithNoisyName)

    expect(normalizedSignup.data?.name).toBe('Marc')
  })

  it('rend les 3 champs normalises pour un signup valide', () => {
    const signupWithNoisyFields = { name: ' Marc ', email: ' MARC@X.COM ', password: 'motdepasse' }

    const normalizedSignup = signupSchema.safeParse(signupWithNoisyFields)

    expect(normalizedSignup.data).toEqual({
      name: 'Marc',
      email: 'marc@x.com',
      password: 'motdepasse',
    })
  })
})
