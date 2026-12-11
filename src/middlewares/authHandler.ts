import type { Request, Response } from 'express'

import { auth } from '@/config/auth.js'
import { toApiError } from '@/services/auth/authErrors/authErrors.js'

// Express exporte aussi des types Request et Response : on nomme explicitement ceux du
// web, que Better Auth consomme et renvoie.
type WebRequest = globalThis.Request
type WebResponse = globalThis.Response

// On intercepte la REPONSE, pas une exception. Sur un email deja pris, Better Auth ne
// leve rien : son routeur attrape son propre throw et ecrit lui-meme un 422 avec un
// message anglais. Un try/catch autour du handler ne verrait donc jamais ce cas. Le
// catch ci-dessous ne couvre que les pannes reelles (base injoignable, bug).
//
// On ne peut pas utiliser toNodeHandler, qui relit le flux de la requete : express.json()
// l'a deja consomme, puisque validateBody a besoin d'un corps parse. La conversion vers
// une Request web est donc a notre charge.

const toWebRequest = (req: Request, res: Response): WebRequest => {
  const url = `${req.protocol}://${req.get('host') ?? 'localhost'}${req.originalUrl}`

  const headers = new Headers()
  for (const [key, value] of Object.entries(req.headers)) {
    if (value === undefined) continue
    if (Array.isArray(value)) {
      for (const item of value) headers.append(key, item)
    } else {
      headers.set(key, value)
    }
  }

  const init: RequestInit = { method: req.method, headers }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    // res.locals.body est le corps NORMALISE par validateBody (email en minuscules,
    // espaces retires). Le passer ici est ce qui fait arriver RM21 jusqu'a la contrainte
    // UNIQUE : avec req.body, Better Auth recevrait l'email brut.
    const body = res.locals.body ?? req.body
    if (body !== undefined) {
      headers.set('content-type', 'application/json')
      init.body = JSON.stringify(body)
    }
  }

  return new Request(url, init)
}

const forwardCookies = (response: WebResponse, res: Response): void => {
  for (const cookie of response.headers.getSetCookie()) {
    res.appendHeader('set-cookie', cookie)
  }
}

export const authHandler = async (req: Request, res: Response): Promise<void> => {
  let response: WebResponse

  try {
    response = await auth.handler(toWebRequest(req, res))
  } catch (error) {
    res.status(500).json(toApiError(error))
    return
  }

  forwardCookies(response, res)

  const text = await response.text()

  if (response.ok) {
    res.status(response.status)
    if (text) {
      res.type(response.headers.get('content-type') ?? 'application/json').send(text)
      return
    }
    res.end()
    return
  }

  // Reponse en echec : le corps JSON de Better Auth porte { code, message }. On le passe
  // a toApiError enveloppe dans { body }, la forme qu'il reconnait, plutot que de
  // fabriquer une fausse exception. Le statut reste celui de Better Auth.
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    parsed = undefined
  }

  res.status(response.status).json(toApiError({ body: parsed }))
}
