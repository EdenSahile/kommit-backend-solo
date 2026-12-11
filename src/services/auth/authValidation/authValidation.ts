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

// trim et toLowerCase s'appliquent AVANT la validation de format : ' MARC@x.com ' est
// un email valide une fois normalise, et c'est la valeur normalisee qui part en base.
const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "L'email n'est pas valide." }))

const name = z.string().trim().min(1, { error: 'Le prenom est requis.' })

const password = z
  .string()
  .min(PASSWORD_MIN_LENGTH, {
    error: `Le mot de passe doit faire au moins ${PASSWORD_MIN_LENGTH} caracteres.`,
  })
  .max(PASSWORD_MAX_LENGTH, {
    error: `Le mot de passe ne peut pas depasser ${PASSWORD_MAX_LENGTH} caracteres.`,
  })

export const signupSchema = z.object({ name, email, password })

// Au signin, on NORMALISE sans valider le format. Un email mal forme doit ressortir en
// INVALID_CREDENTIALS via Better Auth, jamais en VALIDATION_ERROR : le second dirait au
// visiteur que sa saisie a ete refusee avant meme d'etre comparee, et RM13 impose une
// reponse identique quelle que soit la raison de l'echec.
// looseObject laisse passer les champs que Better Auth accepte en plus (rememberMe,
// callbackURL) : un object strict les supprimerait en silence.
export const signinSchema = z.looseObject({
  email: z.string().trim().toLowerCase(),
  password: z.string(),
})
