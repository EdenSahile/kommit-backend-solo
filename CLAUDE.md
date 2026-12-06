# kommit-backend

API du projet Kommit : un serveur Express en TypeScript, qui expose les données de l'application et parle à une base Postgres via Prisma. Ce repo est indépendant du frontend, qui vit dans son propre dépôt avec sa propre session Claude Code.

La stack détaillée et les choix de versions sont dans `docs/TECH.md`. Les conventions de code (architecture en couches, nommage des fichiers, imports, tests) sont dans `.claude/rules/`.

## Arborescence

```
kommit-backend/
├── CLAUDE.md             # ce fichier
├── .gitignore
├── .claude/
│   ├── rules/            # les conventions du repo, lues à chaque session
│   └── skills/           # les skills propres au backend (vide pour l'instant)
├── .vscode/
│   └── settings.json
├── docs/
│   └── TECH.md           # la stack technique et les versions
├── src/
│   ├── index.ts          # démarrage du serveur : lit la config, écoute
│   ├── app.ts            # assemblage de l'app Express
│   ├── config/           # nom et version du service, port d'écoute
│   ├── controllers/      # les handlers : lire la requête, appeler un service, répondre
│   ├── middlewares/      # pour l'instant le 404
│   ├── routes/           # déclaration des routes, aucun corps de handler
│   └── services/         # la logique métier, sans Express
├── package.json
├── pnpm-lock.yaml
├── pnpm-workspace.yaml   # autorise les scripts de build de Prisma et esbuild
└── tsconfig.json
```

**Cette arborescence décrit l'état réel du repo, pas sa cible.** Elle est donc à mettre à jour au fur et à mesure du projet : dès qu'un dossier de premier niveau apparaît (`src/`, `prisma/`, `.github/`), il se rajoute ici dans le même commit. Une arborescence périmée est pire qu'absente, puisqu'elle envoie chercher des fichiers qui n'existent pas.

## Le gestionnaire de paquets est pnpm

`pnpm install`, `pnpm add`, `pnpm dlx`. Jamais `npm` ni `yarn`, et le seul lockfile est `pnpm-lock.yaml`. Le détail est dans `.claude/rules/pnpm.md`.
