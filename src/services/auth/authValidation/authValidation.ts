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

// Chaque z.string() porte son propre message : sans lui, un champ absent ou d'un autre
// type ressort sur le message par defaut de Zod, en anglais ("Invalid input: expected
// string, received undefined"), alors que apiContract.ts promet un message deja pret a
// afficher. Les .min() et .max() ne couvrent que la valeur, pas l'absence du champ.

// Le prenom absent et le prenom vide apres trim sont la meme erreur pour le visiteur
// (RM11 et RM20), donc le meme message aux 2 endroits. Le trim ne sert qu'a decider du
// refus : le prenom part en base tel que le visiteur l'a tape.
const NAME_REQUIRED = 'Le prenom est requis.'

// Le schema VALIDE, il ne normalise pas : la valeur qui part a Better Auth est celle du
// corps, pas une valeur transformee ici.
// Pas de toLowerCase : Better Auth 1.7.30 met lui-meme l'email en minuscules avant de
// chercher le doublon et avant de chercher le compte au signin (verifie dans son dist,
// sign-up.mjs et sign-in.mjs). La casse de RM21 est donc couverte sans nous.
// Pas de trim non plus, decision du 12/12/2026 : ' marc@x.com ' est refuse comme une
// faute de saisie (400 VALIDATION_ERROR) au lieu d'etre rattrape en silence.
const email = z
  .string({ error: "L'email est requis." })
  .pipe(z.email({ error: "L'email n'est pas valide." }))

const name = z.string({ error: NAME_REQUIRED }).trim().min(1, { error: NAME_REQUIRED })

const password = z
  .string({ error: 'Le mot de passe est requis.' })
  .min(PASSWORD_MIN_LENGTH, {
    error: `Le mot de passe doit faire au moins ${PASSWORD_MIN_LENGTH} caracteres.`,
  })
  .max(PASSWORD_MAX_LENGTH, {
    error: `Le mot de passe ne peut pas depasser ${PASSWORD_MAX_LENGTH} caracteres.`,
  })

export const signupSchema = z.object({ name, email, password })

// Au signin, on ne valide PAS le format. Un email mal forme doit ressortir en
// INVALID_CREDENTIALS via Better Auth, jamais en VALIDATION_ERROR : le second dirait au
// visiteur que sa saisie a ete refusee avant meme d'etre comparee, et RM13 impose une
// reponse identique quelle que soit la raison de l'echec.
// looseObject laisse passer les champs que Better Auth accepte en plus (rememberMe,
// callbackURL) : un object strict les supprimerait en silence.
export const signinSchema = z.looseObject({
  email: z.string({ error: "L'email est requis." }),
  password: z.string({ error: 'Le mot de passe est requis.' }),
})
