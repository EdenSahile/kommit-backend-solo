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

// Decision du 12/12/2026 : le schema ne normalise plus l'email. La casse est traitee par
// Better Auth lui-meme (il met l'email en minuscules avant de chercher le doublon et avant
// de chercher le compte au signin), et les espaces sont refuses comme une faute de saisie
// au lieu d'etre retires en silence. RM21 n'est donc plus couverte ici pour sa partie
// casse : elle l'est par le smoke, puisque c'est le comportement de la dependance.
describe('RM21 — email avec des espaces, refuse comme une faute de saisie', () => {
  it.each(['  MARC@x.com  ', ' marc@x.com', 'marc@x.com '])(
    'refuse l\'email "%s" au signup',
    (spacedEmail) => {
      const signupWithSpacedEmail = { ...validSignup, email: spacedEmail }

      const refusedSignup = signupSchema.safeParse(signupWithSpacedEmail)

      expect(refusedSignup.success).toBe(false)
    },
  )

  it('laisse passer la casse telle quelle, c\'est Better Auth qui la traite', () => {
    const signupWithUppercaseEmail = { ...validSignup, email: 'MARC@x.com' }

    const acceptedSignup = signupSchema.safeParse(signupWithUppercaseEmail)

    expect(acceptedSignup.data?.email).toBe('MARC@x.com')
  })

  // Le trim du prenom ne sert qu'a refuser un prenom d'espaces (RM20) : la valeur rendue
  // n'est plus transmise a Better Auth, donc le prenom part en base tel qu'il a ete tape.
  it('retire les espaces autour du prenom pour decider du refus', () => {
    const signupWithNoisyName = { ...validSignup, name: '  Marc  ' }

    const acceptedSignup = signupSchema.safeParse(signupWithNoisyName)

    expect(acceptedSignup.data?.name).toBe('Marc')
  })
})
