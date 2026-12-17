# kommit-backend

API du projet Kommit : un serveur Express en TypeScript, qui expose les données de l'application et parle à une base Postgres via Prisma. Ce repo est indépendant du frontend, qui vit dans son propre dépôt avec sa propre session Claude Code.

La stack détaillée et les choix de versions sont dans `docs/TECH.md`. Les conventions de code (architecture en couches, nommage des fichiers, imports, tests) sont dans `.claude/rules/`.

## Arborescence

```
kommit-backend/
├── CLAUDE.md             # ce fichier
├── .gitignore
├── .env.example          # les variables attendues, à copier en .env
├── .nvmrc                # la version de Node figée, lue par la CI et par nvm
├── .github/
│   └── workflows/
│       └── ci.yml        # la CI : lint, build, tests à chaque PR vers dev
├── .claude/
│   ├── rules/            # les conventions du repo, lues à chaque session
│   └── skills/           # les skills propres au backend (setup-ci, setup-cd)
├── .vscode/
│   └── settings.json
├── docs/
│   ├── TECH.md                   # la stack technique et les versions
│   ├── deploiement.md            # le déploiement en ligne, et les pièges rencontrés
│   ├── testing-strategy.md       # les niveaux de test et ce qu'on attend de chacun
│   └── workflow-ticket-backend.md # le parcours d'un ticket, du board à la PR
├── testing/              # les inventaires de test et les scénarios de smoke par ticket
├── prisma/
│   ├── schema.prisma     # les modèles d'authentification : User, Session, Account
│   └── migrations/       # l'historique des migrations, appliqué par migrate deploy
├── prisma7.config.ts     # chemin du schéma et URL de la base, lue dans .env
├── render.yaml           # le serveur backend de DEV chez Render, déployé au merge sur dev
├── src/
│   ├── instrument.ts     # Sentry : chargé par `node --import`, avant tout le reste
│   ├── index.ts          # démarrage du serveur : lit la config, écoute
│   ├── app.ts            # assemblage de l'app Express
│   ├── config/           # variables d'environnement, identité du service, origines CORS
│   ├── controllers/      # les handlers : lire la requête, appeler un service, répondre
│   ├── generated/        # client Prisma, régénéré, non versionné
│   ├── middlewares/      # 404, erreurs, session requise, validation d'entrée
│   ├── repositories/     # l'accès aux données
│   ├── routes/           # déclaration des routes, aucun corps de handler
│   ├── services/         # la logique métier, sans Express
│   └── types/            # le contrat d'API, et la fusion de déclarations d'Express
├── package.json
├── pnpm-lock.yaml
├── pnpm-workspace.yaml   # autorise les scripts de build de Prisma et esbuild
└── tsconfig.json
```

**Cette arborescence décrit l'état réel du repo, pas sa cible.** Elle est donc à mettre à jour au fur et à mesure du projet : dès qu'un dossier de premier niveau apparaît (`src/`, `prisma/`, `.github/`), il se rajoute ici dans le même commit. Une arborescence périmée est pire qu'absente, puisqu'elle envoie chercher des fichiers qui n'existent pas.

## Le gestionnaire de paquets est pnpm

`pnpm install`, `pnpm add`, `pnpm dlx`. Jamais `npm` ni `yarn`, et le seul lockfile est `pnpm-lock.yaml`. Le détail est dans `.claude/rules/pnpm.md`.

## Le client Prisma se régénère, il ne se clone pas

`src/generated/` est ignoré par git. Après un `pnpm install` sur une machine neuve, et après toute modification de `prisma/schema.prisma`, il faut donc lancer :

```
pnpm prisma generate
```

Sans ça, les imports depuis `@/generated/prisma/client.js` ne résolvent pas et rien ne compile. Depuis Prisma 7.10, `migrate dev` ne génère plus le client tout seul : la commande est devenue explicite.
