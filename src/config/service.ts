import { createRequire } from 'node:module'

// Un import statique de package.json le ferait entrer dans la compilation,
// or il est hors de rootDir (src) : tsc refuserait. createRequire le lit
// a l'execution. Depuis src/config/ comme depuis dist/config/, ../../
// designe la racine du repo.
const require = createRequire(import.meta.url)

const packageJson = require('../../package.json') as { name: string; version: string }

export const SERVICE_NAME = packageJson.name
export const SERVICE_VERSION = packageJson.version
