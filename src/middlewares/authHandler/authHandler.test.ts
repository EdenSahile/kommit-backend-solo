import type { Request, Response } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// vi.mock est hoiste au-dessus des imports : la variable du mock passe par vi.hoisted,
// sinon elle n'existe pas encore quand la factory s'execute.
const { handlerMock } = vi.hoisted(() => ({ handlerMock: vi.fn() }))

vi.mock('@/config/auth.js', () => ({ auth: { handler: handlerMock } }))

import { authHandler } from '@/middlewares/authHandler/authHandler.js'

const createRequest = (body: unknown = { email: 'marc@x.com' }) =>
  ({
    method: 'POST',
    protocol: 'http',
    originalUrl: '/api/auth/sign-up/email',
    headers: { cookie: 'a=1' },
    body,
    get: () => 'localhost:3000',
  }) as unknown as Request

const createResponse = () => {
  const sent: {
    status?: number
    body?: unknown
    text?: string
    headers: Record<string, string>
    cookies: string[]
    ended: boolean
  } = { headers: {}, cookies: [], ended: false }

  const response = { locals: {} } as unknown as Response

  response.status = (code: number) => {
    sent.status = code
    return response
  }
  response.json = (body: unknown) => {
    sent.body = body
    return response
  }
  response.send = (text: string) => {
    sent.text = text
    return response
  }
  response.type = () => response
  response.end = (() => response) as Response['end']
  response.setHeader = ((key: string, value: string) => {
    sent.headers[key] = value
    return response
  }) as Response['setHeader']
  response.appendHeader = ((key: string, value: string) => {
    if (key === 'set-cookie') sent.cookies.push(value)
    return response
  }) as Response['appendHeader']

  return { response, sent }
}

beforeEach(() => {
  handlerMock.mockReset()
})

describe('authHandler, ce qui part vers Better Auth', () => {
  // express.json() a consomme le flux : sans cette reconstruction depuis req.body, Better
  // Auth recevrait une requete sans corps.
  it('envoie le corps de req.body, que le flux ne porte plus', async () => {
    handlerMock.mockResolvedValue(new Response('{}', { status: 200 }))
    const { response } = createResponse()

    await authHandler(createRequest({ email: 'marc@x.com' }), response, vi.fn())

    const forwardedRequest = handlerMock.mock.calls[0][0] as globalThis.Request
    await expect(forwardedRequest.text()).resolves.toBe('{"email":"marc@x.com"}')
  })

  it('garde le prefixe /api/auth dans l\'URL reconstruite', async () => {
    handlerMock.mockResolvedValue(new Response('{}', { status: 200 }))
    const { response } = createResponse()

    await authHandler(createRequest(), response, vi.fn())

    const forwardedRequest = handlerMock.mock.calls[0][0] as globalThis.Request
    expect(forwardedRequest.url).toBe('http://localhost:3000/api/auth/sign-up/email')
  })
})

describe('authHandler, reponse relayee', () => {
  it('relaie les cookies de session', async () => {
    const withCookie = new Response('{}', { status: 200 })
    withCookie.headers.append('set-cookie', 'session=tok; HttpOnly')
    handlerMock.mockResolvedValue(withCookie)
    const { response, sent } = createResponse()

    await authHandler(createRequest(), response, vi.fn())

    expect(sent.cookies).toEqual(['session=tok; HttpOnly'])
  })

  // Une 3xx porte son Location et un corps vide : la re-emballer en ApiError rendrait un
  // 302 avec {"code":"INTERNAL_ERROR"} dans le corps.
  it('laisse passer une 3xx avec son Location', async () => {
    handlerMock.mockResolvedValue(
      new Response(null, { status: 302, headers: { location: 'http://front/ok' } }),
    )
    const { response, sent } = createResponse()

    await authHandler(createRequest(), response, vi.fn())

    expect(sent.status).toBe(302)
    expect(sent.headers.location).toBe('http://front/ok')
    expect(sent.body).toBeUndefined()
  })

  it('ne relaie pas le content-length, que le corps re-emballe ferait mentir', async () => {
    handlerMock.mockResolvedValue(
      new Response('{"code":"USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL"}', { status: 422 }),
    )
    const { response, sent } = createResponse()

    await authHandler(createRequest(), response, vi.fn())

    expect(sent.headers['content-length']).toBeUndefined()
  })

  // Better Auth repond 400 sur un email mal forme, et 401 sur un mot de passe faux. Les 2
  // doivent sortir avec le meme statut, sinon il dit lequel des 2 champs est en cause (RM13).
  it('force le 401 sur INVALID_CREDENTIALS, meme quand Better Auth repond 400', async () => {
    handlerMock.mockResolvedValue(new Response('{"code":"INVALID_EMAIL"}', { status: 400 }))
    const { response, sent } = createResponse()

    await authHandler(createRequest(), response, vi.fn())

    expect(sent.status).toBe(401)
    expect(sent.body).toEqual({
      code: 'INVALID_CREDENTIALS',
      message: 'Email ou mot de passe incorrect',
    })
  })

  it('re-emballe une 4xx en ApiError, en gardant le statut de Better Auth', async () => {
    handlerMock.mockResolvedValue(
      new Response('{"code":"USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL"}', { status: 422 }),
    )
    const { response, sent } = createResponse()

    await authHandler(createRequest(), response, vi.fn())

    expect(sent.status).toBe(422)
    expect(sent.body).toEqual({
      code: 'EMAIL_ALREADY_EXISTS',
      message: 'Un compte avec cet email existe déjà',
    })
  })
})

describe('authHandler, panne reelle', () => {
  it('passe l\'erreur au middleware d\'erreur, qui la journalise', async () => {
    const dbDown = new Error("Can't reach database server")
    handlerMock.mockRejectedValue(dbDown)
    const { response } = createResponse()
    const next = vi.fn()

    await authHandler(createRequest(), response, next)

    expect(next).toHaveBeenCalledWith(dbDown)
  })

  it('n\'ecrit aucune reponse lui-meme sur une panne', async () => {
    handlerMock.mockRejectedValue(new Error("Can't reach database server"))
    const { response, sent } = createResponse()

    await authHandler(createRequest(), response, vi.fn())

    expect(sent.status).toBeUndefined()
  })
})
