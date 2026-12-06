# Decisions techniques — KOM-03

## Prisma : versions epinglees en exact

`prisma` (CLI) et `@prisma/client` sont tous les 2 en `7.10.1` exact, sans `^`. Le CLI genere le code que la lib consomme : ils doivent porter la meme version, pas seulement la meme majeure. Le jour de l'install (06/12/2026), `latest` pointait sur `8.0.0-rc.40` pour `prisma` et `7.10.1` pour `@prisma/client`, ce qui les aurait mis en desaccord silencieusement.

## Alias `@/` : 2 paquets reportes

La rule `imports.md` cable l'alias `@/` a 4 endroits. KOM-03 n'en exerce que 2 (`paths` dans tsconfig + `tsx` en dev). Les 2 restants seront necessaires plus tard :

- `tsc-alias` : au premier build, donc a la CD backend (KOM-11)
- `vite-tsconfig-paths` : au premier test, donc au setup QA (KOM-14)

Sans eux, un import `@/` passera le typecheck mais cassera a l'execution (build) ou en test.

## Adaptateur Prisma : `@prisma/adapter-pg`, pas `@prisma/adapter-neon`

Prisma 7 rend un adaptateur de driver obligatoire. La doc de Neon pousse le sien, `@prisma/adapter-neon`, qui parle un protocole WebSocket maison. Le projet retient `@prisma/adapter-pg`, le driver Postgres standard, pour 2 raisons.

D'abord le besoin : Neon n'est utilise que comme hebergeur du SGBD Postgres. Avec `adapter-pg`, changer d'hebergeur ne demande que de changer `DATABASE_URL`, sans toucher une ligne de code ni un paquet.

Ensuite la forme du deploiement : le driver Neon est concu pour le serverless, ou chaque requete part d'un processus neuf. Ce backend tourne en continu sur Render, donc l'avantage ne s'applique pas.

Les 3 paquets Prisma sont en `7.10.1` exact, adaptateur compris : un client genere par un CLI d'une autre version ne s'entend pas avec son adaptateur.

## Schema sans modele : verifie, ca passe

KOM-03 interdit toute modelisation. Aucune des docs consultees ne traitait le cas, donc le doute etait reel. Verifie le 06/12/2026 : `prisma generate` reussit sur un schema qui ne declare qu'un `datasource` et un `generator`, et produit un client capable de requetes brutes. C'est ce qui permettra a `/db-health` d'interroger la base sans qu'aucune table existe.

## Exclusions volontaires

Pas de linter, pas de tests, pas de schema de validation : exclusions posees par KOM-03 et marquees "pour le moment" dans ses contraintes techniques. Les tests arrivent au setup QA (KOM-14). Le linter et Zod n'ont pas encore de ticket.
