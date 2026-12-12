import type { NextFunction, Request, Response } from 'express'

import { auth } from '@/config/auth.js'
import { statusFor, toApiError } from '@/services/auth/authErrors/authErrors.js'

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

const toWebRequest = (req: Request): WebRequest => {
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
    // express.json() a deja consomme le flux de la requete : toNodeHandler, qui le relit,
    // ne peut donc pas servir, et le corps se reconstruit a partir de req.body.
    const body: unknown = req.body
    if (body !== undefined) {
      headers.set('content-type', 'application/json')
      init.body = JSON.stringify(body)
    }
  }

  return new Request(url, init)
}

// content-length est recalcule par Express, et il ne collerait plus au corps des reponses
// qu'on re-emballe. set-cookie est traite a part : forEach concatene ses valeurs multiples
// en une seule chaine, ce qui casserait des cookies distincts.
const SKIPPED_HEADERS = new Set(['content-length', 'set-cookie'])

const forwardHeaders = (response: WebResponse, res: Response): void => {
  for (const cookie of response.headers.getSetCookie()) {
    res.appendHeader('set-cookie', cookie)
  }

  response.headers.forEach((value, key) => {
    if (SKIPPED_HEADERS.has(key)) return
    res.setHeader(key, value)
  })
}

export const authHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  let response: WebResponse

  try {
    response = await auth.handler(toWebRequest(req))
  } catch (error) {
    // Une panne reelle (base injoignable, bug de la dependance) part au middleware
    // d'erreur, qui la journalise. Repondre ici la perdrait sans laisser de trace.
    next(error)
    return
  }

  forwardHeaders(response, res)

  const text = await response.text()

  // Les 3xx passent telles quelles, avec les 2xx : une redirection porte son Location et
  // un corps vide, que le re-emballage ci-dessous transformerait en INTERNAL_ERROR.
  if (response.status < 400) {
    res.status(response.status)

    if (!text) {
      res.end()
      return
    }

    res.type(response.headers.get('content-type') ?? 'application/json').send(text)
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

  const apiError = toApiError({ body: parsed })

  res.status(statusFor(apiError, response.status)).json(apiError)
}
