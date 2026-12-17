// Ce fichier est charge par `node --import ./dist/instrument.js`, donc avant dist/index.js.
// En ESM, tous les `import` d'un module sont resolus avant que sa premiere ligne s'execute :
// un Sentry.init() pose en tete de index.ts partirait apres le chargement d'Express et de
// Prisma, et n'instrumenterait ni l'un ni l'autre.
import * as Sentry from '@sentry/node'

import { SENTRY_DSN, SENTRY_ENVIRONMENT } from '@/config/env.js'

Sentry.init({
  // Sans DSN, le SDK s'initialise sans rien transmettre : en local, en test et en CI, le
  // serveur demarre donc normalement et aucune erreur ne part vers Sentry.
  dsn: SENTRY_DSN,
  environment: SENTRY_ENVIRONMENT,
  // Seules les erreurs remontent. Les traces de performance consomment le quota gratuit
  // bien plus vite, et rien n'en a besoin aujourd'hui.
  tracesSampleRate: 0,
})
