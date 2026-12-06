# Decisions techniques — KOM-03

## Prisma : versions epinglees en exact

`prisma` (CLI) et `@prisma/client` sont tous les 2 en `7.10.1` exact, sans `^`. Le CLI genere le code que la lib consomme : ils doivent porter la meme version, pas seulement la meme majeure. Le jour de l'install (06/12/2026), `latest` pointait sur `8.0.0-rc.40` pour `prisma` et `7.10.1` pour `@prisma/client`, ce qui les aurait mis en desaccord silencieusement.

## Alias `@/` : 2 paquets reportes

La rule `imports.md` cable l'alias `@/` a 4 endroits. KOM-03 n'en exerce que 2 (`paths` dans tsconfig + `tsx` en dev). Les 2 restants seront necessaires plus tard :

- `tsc-alias` : au premier build, donc a la CD backend (KOM-11)
- `vite-tsconfig-paths` : au premier test, donc au setup QA (KOM-14)

Sans eux, un import `@/` passera le typecheck mais cassera a l'execution (build) ou en test.

## Exclusions volontaires

Pas de linter, pas de tests, pas de schema de validation : exclusions posees par KOM-03 et marquees "pour le moment" dans ses contraintes techniques. Les tests arrivent au setup QA (KOM-14). Le linter et Zod n'ont pas encore de ticket.
