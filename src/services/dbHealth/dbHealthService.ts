// Le port : ce dont le service a besoin, sans dire qui le fournit.
// Le repository l'implemente avec Prisma, un test l'implemente en 2 lignes.
export type DbHealthRepository = {
  ping: () => Promise<void>
}

export type DbHealth = { status: 'ok'; latencyMs: number } | { status: 'ko' }

export const getDbHealth = async (repository: DbHealthRepository): Promise<DbHealth> => {
  const start = performance.now()

  try {
    await repository.ping()
  } catch {
    return { status: 'ko' }
  }

  return { status: 'ok', latencyMs: Math.round(performance.now() - start) }
}
