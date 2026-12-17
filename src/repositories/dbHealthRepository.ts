import { prisma } from '@/repositories/prismaClient.js'
import type { DbHealthRepository } from '@/services/dbHealth/dbHealthService/dbHealthService.js'

// _prisma_migrations est la table que Prisma tient lui-meme. Elle n'existe que si une
// migration y a tourne : sur une base vierge, la requete echoue, et c'est voulu.
// finished_at non nul ecarte une migration interrompue, rolled_back_at nul ecarte une
// migration annulee : on ne veut que celles qui sont reellement en place.
export const dbHealthRepository: DbHealthRepository = {
  findLastAppliedMigration: async () => {
    const rows = await prisma.$queryRaw<{ migration_name: string }[]>`
      SELECT migration_name
      FROM _prisma_migrations
      WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL
      ORDER BY finished_at DESC
      LIMIT 1`

    return rows[0]?.migration_name ?? null
  },
}
