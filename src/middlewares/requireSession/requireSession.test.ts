import type { Request, Response } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// vi.mock est hoiste au-dessus des imports : la variable du mock passe par vi.hoisted,
// sinon elle n'existe pas encore quand la factory s'execute.
const { getSessionMock } = vi.hoisted(() => ({ getSessionMock: vi.fn() }))

vi.mock('@/config/auth.js', () => ({
  auth: { api: { getSession: getSessionMock } },
}))

import { requireSession } from '@/middlewares/requireSession/requireSession.js'

// Forme relevee dans better-auth 1.7.30 (dist/api/routes/session.d.mts) : /get-session
// rend `{ session, user }` ou `null`. Pas de cookie, donc pas de session : c'est `null`
// qui arrive, Better Auth ne leve rien.
const openSession = {
  session: { id: 'ses_1', userId: 'usr_1', token: 'tok_1' },
  user: { id: 'usr_1', name: 'Marc', email: 'marc@x.com' },
}

const createRequest = () => ({ headers: { cookie: '' } }) as unknown as Request

const createResponse = () => {
  const sent: { status?: number; body?: unknown } = {}
  const response = { locals: {} } as unknown as Response

  response.status = (code: number) => {
    sent.status = code
    return response
  }
  response.json = (body: unknown) => {
    sent.body = body
    return response
  }

  return { response, sent }
}

beforeEach(() => {
  getSessionMock.mockReset()
})

describe('RM2 — route protegee sans session, 401', () => {
  it('repond 401 quand il n\'y a aucune session', async () => {
    getSessionMock.mockResolvedValue(null)
    const { response, sent } = createResponse()

    await requireSession(createRequest(), response, vi.fn())

    expect(sent.status).toBe(401)
  })

  it('arrete la requete avant le handler de la route protegee', async () => {
    getSessionMock.mockResolvedValue(null)
    const { response } = createResponse()
    const next = vi.fn()

    await requireSession(createRequest(), response, next)

    expect(next).not.toHaveBeenCalled()
  })

  it('laisse passer la requete quand la session existe', async () => {
    getSessionMock.mockResolvedValue(openSession)
    const { response } = createResponse()
    const next = vi.fn()

    await requireSession(createRequest(), response, next)

    expect(next).toHaveBeenCalledWith()
  })

  it('n\'ecrit aucun statut quand la session existe', async () => {
    getSessionMock.mockResolvedValue(openSession)
    const { response, sent } = createResponse()

    await requireSession(createRequest(), response, vi.fn())

    expect(sent.status).toBeUndefined()
  })
})
