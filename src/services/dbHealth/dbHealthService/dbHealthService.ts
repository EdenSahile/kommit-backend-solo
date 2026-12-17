// Le port : ce dont le service a besoin, sans dire qui le fournit.
// Le repository l'implemente avec Prisma, un test l'implemente en 2 lignes.
// null quand aucune migration n'a jamais ete appliquee.
export type DbHealthRepository = {
  findLastAppliedMigration: () => Promise<string | null>
}

export type DbHealth =
  | { status: 'ok'; latencyMs: number; lastMigration: string }
  | { status: 'ko' }

// On lit la derniere migration plutot qu'un SELECT 1 : une base vide repond au SELECT 1,
// donc l'ancien health check restait vert alors qu'aucune table n'existait, et la panne
// n'apparaissait qu'en 500 a la premiere requete metier (KOM-11, cf. docs/deploiement.md).
export const getDbHealth = async (repository: DbHealthRepository): Promise<DbHealth> => {
  const start = performance.now()

  try {
    const lastMigration = await repository.findLastAppliedMigration()

    if (lastMigration === null) return { status: 'ko' }

    return { status: 'ok', latencyMs: Math.round(performance.now() - start), lastMigration }
  } catch {
    // L'erreur n'est pas relayee : elle porte la chaine de connexion, donc les
    // identifiants de la base. Le detail reste dans les logs du serveur.
    return { status: 'ko' }
  }
}
