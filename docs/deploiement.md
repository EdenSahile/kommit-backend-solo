# Déploiement — les pièges rencontrés

Ce que le backend fait en ligne, et ce qui l'a cassé. À compléter au prochain incident.

## Où tourne le backend de DEV

| | |
|---|---|
| Hébergeur | Render, offre `free` |
| Service | `kommit-backend-eden-dev` |
| URL | `https://kommit-backend-eden-dev.onrender.com` |
| Région | `frankfurt`, la même que la base Neon (`eu-central-1`) |
| Déclencheur | tout merge sur `dev` |
| Configuration | `render.yaml`, lu par le Blueprint Render |
| Base | branche Neon `dev-en-ligne`, distincte de `dev-local` |

## Ce que l'offre gratuite interdit

**`preDeployCommand` exige une offre payante.** La doc Render est explicite : « The pre-deploy command is available for paid web services, private services, and background workers. » C'est pourtant l'endroit prévu pour les migrations. Elles sont donc dans le `startCommand`, avec la limite décrite plus bas.

**L'instance s'endort.** Après une période sans trafic, elle est arrêtée et redémarre à la requête suivante, ce qui prend plusieurs dizaines de secondes. Un premier appel lent n'est donc pas un symptôme de panne.

---

## Piège 1 : un `postinstall` ne part pas toujours

**Le symptôme.** Le 2e déploiement échoue au build, alors que le 1er avait réussi :

```
$ tsc && tsc-alias
src/repositories/prismaClient.ts(4,30): error TS2307:
Cannot find module '@/generated/prisma/client.js'
```

**La cause.** `src/generated/prisma` est gitignoré, donc absent du clone. Seul `postinstall: prisma generate` le fabriquait. Render ayant restauré un cache de `node_modules`, `pnpm install --frozen-lockfile` n'a eu aucun travail à faire (« Already up to date », 590 ms), et **quand pnpm ne fait rien, il ne lance pas le `postinstall`**.

Le 1er déploiement avait réussi parce que le cache était vide. Le bug n'existe qu'à partir du 2e.

**Le correctif.** `build` fait la génération lui-même :

```
"build": "prisma generate && tsc && tsc-alias"
```

**La règle à en tirer.** Ce qui est indispensable à la compilation vit dans le script de compilation, jamais dans un script d'installation. Dès qu'un cache entre en jeu, un `postinstall` devient optionnel.

## Piège 2 : rien n'appliquait les migrations en ligne

**Le symptôme.** `POST /api/auth/sign-up/email` répond 500, alors que `/health` et `/db-health` sont verts. Dans les logs :

```
PrismaClientKnownRequestError: The table `public.user` does not exist
code: 'P2021'
```

**La cause.** Les tables avaient été créées en local par `prisma migrate dev`, donc sur la branche Neon `dev-local`. Rien n'appliquait les migrations à `dev-en-ligne`.

**Le correctif.** Les migrations partent au démarrage :

```yaml
startCommand: pnpm prisma migrate deploy && pnpm start
```

`migrate deploy` est idempotent : il sort immédiatement quand il n'y a rien à appliquer, ce qui compte sur une instance qui redémarre souvent. Le `&&` empêche le serveur de démarrer si une migration échoue, donc l'échec se lit dans les logs au lieu d'arriver en 500 à la première requête qui touche une table.

**Sa limite, assumée.** Avec plusieurs instances, la migration partirait au démarrage de chacune. Prisma pose un verrou, donc rien n'est corrompu, mais c'est un mauvais patron au-delà d'une instance. À déplacer vers `preDeployCommand` le jour où le service monte en charge, ou en PROD.

**Pour appliquer les migrations à la main**, depuis un poste, sans toucher au fichier de variables local :

```
DATABASE_URL="<url de la branche visée>" pnpm prisma migrate deploy
```

Le préfixe ne vaut que pour cette commande, et `dotenv` ne remplace pas une variable déjà présente dans l'environnement : c'est bien l'URL passée qui gagne.

---

## Pourquoi ni la CI ni le health check n'ont rien vu

**La CI ne pouvait pas voir le piège 1.** `actions/setup-node` avec `cache: pnpm` met en cache le *store* pnpm, pas `node_modules`. L'installation reconstruit donc toujours `node_modules`, le `postinstall` part toujours, et le cas ne se produit jamais. Le vert était sincère, et insuffisant.

**`/db-health` ne pouvait pas voir le piège 2.** Son repository exécutait `SELECT 1`, qui réussit sur une base sans aucune table : il testait la connexion, pas le schéma. Il lit désormais la dernière migration appliquée dans `_prisma_migrations`, une table qui n'existe que si une migration y a tourné. Une base vierge fait donc tomber la requête et sort en 503, et la réponse dit quelle version du schéma est en ligne :

```json
{ "status": "ok", "latencyMs": 14, "lastMigration": "20261212120830_unique_email_lower" }
```

**Ce qu'il faut en retenir.** Le 1er déploiement d'un service ne prouve presque rien : il tourne sur un cache vide et une base que personne n'a encore sollicitée, conditions qui ne se reproduiront plus. Le vrai test d'une CD est le 2e déploiement.

## Vérifier un déploiement

Dans cet ordre, parce que chaque étape suppose la précédente :

```
curl https://kommit-backend-eden-dev.onrender.com/health
curl https://kommit-backend-eden-dev.onrender.com/db-health
```

Puis le parcours d'authentification complet, le seul qui touche réellement une table :

```
curl -i -X POST .../api/auth/sign-in/email \
  -H 'Content-Type: application/json' \
  -H 'Origin: https://kommit-frontend-eden-dev.vercel.app' \
  --data '{"email":"...","password":"..."}'
```

La réponse doit porter un `set-cookie` avec `HttpOnly; Secure; SameSite=None`, et le `GET /me` fait ensuite avec ce cookie doit répondre 200.

## Le cookie de session en cross-domaine

Le front et le back sont sur 2 domaines différents, donc le navigateur n'envoie le cookie de session que s'il porte `SameSite=None`, et un cookie `SameSite=None` sans `Secure` est refusé.

Relevé dans `better-auth@1.7.30`, `dist/cookies/index.mjs` : `sameSite` vaut `"lax"` par défaut (ligne 35), `secure` est déduit du protocole de `baseURL` (ligne 23), et `defaultCookieAttributes` est étalé après les valeurs par défaut (ligne 39), donc c'est bien lui qui tranche.

`src/config/auth.ts` pose donc `sameSite` à `'none'` seulement quand `BETTER_AUTH_URL` est en `https://`. En dur, `'none'` casserait le développement local, où `baseURL` est en `http://`.

## Le mode SSL de la connexion Postgres

Les URL de base se terminent par `?sslmode=verify-full`, et pas `?sslmode=require`.

`pg` traite aujourd'hui `require` comme un alias de `verify-full`, mais il annonce qu'il abandonnera cette équivalence en v9 pour revenir à la sémantique de libpq, moins stricte. Un `require` laissé en place changerait donc de sens tout seul à la prochaine montée de version majeure, sans qu'une ligne du projet n'ait bougé.

`verify-full` vérifie le certificat du serveur et son nom d'hôte. Les certificats de Neon sont signés par une autorité publique, donc il n'y a rien à installer.

La valeur vit dans `DATABASE_URL`, donc dans les variables de Render pour le serveur en ligne, et dans le fichier de variables local pour le poste. Aucun fichier du dépôt ne la porte.

## L'adresse IP du client derrière le proxy

Le rate limiting de Better Auth comptait tous les visiteurs dans un seul compteur : il ne parvenait pas à résoudre l'adresse du client, et repliait sur un seau partagé par chemin.

Ce n'était pas un défaut de la librairie. Elle lit `x-forwarded-for` par défaut, mais refuse un en-tête à plusieurs valeurs tant que `trustedProxies` n'est pas renseigné. Son commentaire le dit (`@better-auth/core@1.7.30`, `dist/utils/ip.mjs`) : « The leftmost token is spoofable, so with `trustedProxies` the chain is stripped from the right to the first untrusted hop. Otherwise only a single-value header is trusted. »

Render ne documente pas les en-têtes posés par son proxy. Ils ont donc été mesurés sur le service déployé, en envoyant des valeurs falsifiées depuis l'extérieur :

| En-tête | Falsifiable | Ce qui a été observé |
|---|---|---|
| `x-forwarded-for` | **oui** | 3 entrées chez Render. Une valeur envoyée par le client arrive en tête de liste, donc avant l'adresse réelle. |
| `cf-connecting-ip` | non | Une requête qui le porte reçoit un 403 de Cloudflare et n'atteint jamais le serveur. |
| `true-client-ip` | non | Envoyé falsifié, il arrive réécrit avec l'adresse réelle. |
| `x-real-ip` | — | Jamais posé. |

D'où le réglage retenu dans `src/config/auth.ts` :

```ts
ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] }
```

Un en-tête à valeur unique suffit à Better Auth, donc aucune liste de proxies n'est à maintenir, là où `trustedProxies` demanderait de suivre les plages de Cloudflare et le réseau interne de Render, dont aucune n'est publiée de façon stable.

**Si Render cessait de passer par Cloudflare**, l'en-tête disparaîtrait et Better Auth reviendrait au seau partagé, avec son avertissement dans les logs. La dégradation est sûre : on perd la finesse du comptage, jamais la protection, et jamais au profit d'une adresse usurpée.

La règle générale : on ne fait pas confiance à un en-tête parce que son nom inspire confiance, mais parce qu'on a vérifié qu'un client ne peut pas l'écrire. `x-forwarded-for` est le contre-exemple parfait.
