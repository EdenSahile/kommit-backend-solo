import type { Request, Response } from 'express'
import { describe, expect, it, vi } from 'vitest'
import * as z from 'zod'

import { validateBody } from '@/middlewares/validateBody/validateBody.js'

const schema = z.object({
  email: z.string({ error: "L'email est requis." }).pipe(z.email({ error: 'Email invalide.' })),
})

const createRequest = (body: unknown) => ({ body }) as unknown as Request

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

describe('validateBody, corps refuse', () => {
  it('repond 400 quand le corps ne passe pas le schema', () => {
    const { response, sent } = createResponse()

    validateBody(schema)(createRequest({}), response, vi.fn())

    expect(sent.status).toBe(400)
  })

  it('rend un ApiError en VALIDATION_ERROR, message compris', () => {
    const { response, sent } = createResponse()

    validateBody(schema)(createRequest({}), response, vi.fn())

    expect(sent.body).toEqual({
      code: 'VALIDATION_ERROR',
      message: "L'email est requis.",
    })
  })

  it('arrete la requete avant le handler de la route', () => {
    const { response } = createResponse()
    const next = vi.fn()

    validateBody(schema)(createRequest({}), response, next)

    expect(next).not.toHaveBeenCalled()
  })

})

describe('validateBody, corps accepte', () => {
  it('laisse passer la requete', () => {
    const { response } = createResponse()
    const next = vi.fn()

    validateBody(schema)(createRequest({ email: 'marc@x.com' }), response, next)

    expect(next).toHaveBeenCalledWith()
  })

  it('refuse un email entoure d\'espaces, qui n\'est plus rattrape par un trim', () => {
    const { response, sent } = createResponse()

    validateBody(schema)(createRequest({ email: ' marc@x.com ' }), response, vi.fn())

    expect(sent.status).toBe(400)
  })

  it('n\'ecrit aucun statut quand le corps passe', () => {
    const { response, sent } = createResponse()

    validateBody(schema)(createRequest({ email: 'marc@x.com' }), response, vi.fn())

    expect(sent.status).toBeUndefined()
  })
})
