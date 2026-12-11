import type { ApiError } from '@/types/apiContract.js'

// STUB test-first : aucune reconnaissance, aucun message. Le mapping des erreurs de
// Better Auth et de Prisma (CT5) arrive avec l'implementation. Le code rendu est
// volontairement faux pour tous les cas, pour qu'aucun test de mapping ne demarre au vert.
export const toApiError = (_error: unknown): ApiError => ({
  code: 'VALIDATION_ERROR',
  message: '',
})
