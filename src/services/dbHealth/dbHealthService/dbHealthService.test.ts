import { describe, expect, it } from 'vitest'

import { getDbHealth } from '@/services/dbHealth/dbHealthService/dbHealthService.js'

describe('getDbHealth', () => {
  it('rend ok et le nom de la derniere migration quand la base en porte une', async () => {
    const repositoryWithMigration = {
      findLastAppliedMigration: async () => '20261212120830_unique_email_lower',
    }

    const dbHealth = await getDbHealth(repositoryWithMigration)

    expect(dbHealth).toEqual({
      status: 'ok',
      latencyMs: expect.any(Number),
      lastMigration: '20261212120830_unique_email_lower',
    })
  })

  // Le cas qui a coute un 500 en ligne : la base repondait, mais aucune migration n'y
  // avait jamais tourne. Un SELECT 1 passait, et le schema manquait.
  it('rend ko quand la base ne porte aucune migration', async () => {
    const repositoryWithoutMigration = { findLastAppliedMigration: async () => null }

    const dbHealth = await getDbHealth(repositoryWithoutMigration)

    expect(dbHealth).toEqual({ status: 'ko' })
  })

  it('rend ko quand la base est injoignable', async () => {
    const unreachableRepository = {
      findLastAppliedMigration: async () => {
        throw new Error('connexion refusee')
      },
    }

    const dbHealth = await getDbHealth(unreachableRepository)

    expect(dbHealth).toEqual({ status: 'ko' })
  })

  it('ne laisse pas fuir le detail technique de l erreur', async () => {
    const repositoryLeakingCredentials = {
      findLastAppliedMigration: async () => {
        throw new Error('postgresql://utilisateur:motdepasse@hote/base')
      },
    }

    const dbHealth = await getDbHealth(repositoryLeakingCredentials)

    expect(JSON.stringify(dbHealth)).not.toContain('motdepasse')
  })
})
