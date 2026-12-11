import * as z from 'zod'

// Le minimum apparait a 3 endroits (CT9) : ici, la config de Better Auth et le message
// d'erreur. La constante est le seul exemplaire, pour qu'ils ne puissent pas diverger.
export const PASSWORD_MIN_LENGTH = 8
// 128 est le maxPasswordLength par defaut de Better Auth 1.7.30
// (verifie dans dist/context/create-context.mjs) : le schema refuse donc avant lui,
// avec un message a nous, au lieu de laisser remonter son PASSWORD_TOO_LONG en anglais.
export const PASSWORD_MAX_LENGTH = 128

export type SignupInput = {
  name: string
  email: string
  password: string
}

// STUB test-first : accepte tout et ne normalise rien. Les bornes, le format d'email,
// le trim et la mise en minuscules arrivent avec l'implementation.
export const signupSchema = z.custom<SignupInput>(() => true)
