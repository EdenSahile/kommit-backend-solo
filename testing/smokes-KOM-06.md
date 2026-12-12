# Smokes manuels - KOM-06 Authentification · backend

**Ticket** : https://app.notion.com/p/Authentification-backend-bcce39355d3082a89a7a01e99c18c76a?v=dcbe39355d3083fe8f2108b05facdf78&source=copy_link
**Inventaire** : [`testing/inventaire-KOM-06.md`](./inventaire-KOM-06.md)

> ⚠️ **Ces scénarios s'écrivent avant l'implémentation, mais s'exécutent après.**
> Les lancer maintenant ne prouverait rien : les routes n'existent pas encore. Les cases à
> cocher se remplissent une fois le code du ticket écrit.

Le découpage en sections et l'ordre des règles reprennent ceux de l'inventaire, pour que les
2 fichiers se lisent côte à côte. Les règles 🟢 figurent dans les tableaux récap avec la
mention « aucun smoke, couvert en unitaire », pour que la correspondance soit complète.

## Variables communes

À exporter une fois dans le terminal, avant les scénarios. Les 2 premières sont **à ajuster** :
rien dans le repo ne fixe encore ni le chemin de montage de Better Auth, ni la route protégée.

```bash
# Chemin de montage de Better Auth. `/api/auth` est son défaut ; à corriger si le
# montage réel dans src/app.ts diffère.
export AUTH=http://localhost:3000/api/auth

# Route protégée par le middleware de session. AUCUNE n'existe dans le repo au moment
# où ce fichier est écrit : à remplacer par la route réellement livrée.
export PROTECTED_URL=http://localhost:3000/me

# Origine du front (CT3) : envoyée en en-tête sur chaque appel, pour que les smokes
# traversent le même chemin cross-origin que le navigateur.
export ORIGIN=http://localhost:5173

# Un pot à cookies par scénario, dans le dossier temporaire de la session.
export JAR=/private/tmp/claude-501/s/107812130526/scratchpad/kommit-cookies.txt
```

Deux remarques sur la lecture des résultats :

- **Les codes d'erreur viennent du contrat** (`src/types/apiContract.ts`) : `EMAIL_ALREADY_EXISTS`,
  `INVALID_CREDENTIALS`, `VALIDATION_ERROR`, `INTERNAL_ERROR`. Toute erreur a la forme
  `{ code, message }`, le `message` en français.
- **Le contrat fige le `code`, pas le statut HTTP** de chaque erreur d'auth. Les scénarios
  vérifient donc le `code` exact, plus ce que le ticket fixe explicitement : jamais de 5xx
  sur une erreur métier (RM9, RM18/RM19) et un 401 sur route protégée sans session (RM2).

---

## 1. Cas nominaux : création, connexion, déconnexion

| Règle | Inventaire | Ce qu'on vérifie | Scénario |
|---|---|---|---|
| RM8 | 🔴 | Signup valide : le compte est créé et l'utilisateur est connecté automatiquement | [Scénario RM8](#scénario-rm8--signup-valide-connecté-automatiquement) |
| RM12 | 🔴 | Signin valide : l'utilisateur est connecté | [Scénario RM12](#scénario-rm12--signin-valide-connecté) |
| RM5 | 🔴 | Signout : la session est fermée | [Scénario RM5](#scénario-rm5--signout-session-fermée) |

### Scénario RM8 — signup valide, connecté automatiquement

> ✅ **Ce qu'on vérifie :**
> - Le compte est réellement créé et la session est posée dans la même requête : pas de
>   compte créé sans utilisateur connecté.
> - Le cookie de session revient sur le signup **et** est accepté sur la requête suivante,
>   en cross-origin (CT3 : `credentials: true` côté CORS, origine du front dans
>   `trustedOrigins`).
> - Pourquoi à la main : ce qui est sous test, c'est le comportement réel de Better Auth
>   sur ses propres routes, qu'on ne fait que configurer (CT4), plus le branchement
>   cross-origin de CT3. Avec Better Auth mocké, rien de tout ça n'est observable.

**Préconditions**

- Base migrée, serveur lancé (`pnpm dev`), accessible sur `http://localhost:3000`.
- `marc@x.com` **n'existe pas** en base (c'est ce signup qui le crée, et les scénarios
  RM12, RM5, RM9, RM21 et RM13 s'appuient ensuite sur ce compte).
- Pot à cookies vide : `rm -f "$JAR"`.

**Étapes**

1. Signup, en conservant les cookies et en montrant les en-têtes de réponse :

```bash
curl -i -c "$JAR" -X POST "$AUTH/sign-up/email" \
  -H "Content-Type: application/json" \
  -H "Origin: $ORIGIN" \
  -d '{"name":"Marc","email":"marc@x.com","password":"motdepasse8"}'
```

2. Rejouer le cookie reçu sur la route de session :

```bash
curl -i -b "$JAR" "$AUTH/get-session" -H "Origin: $ORIGIN"
```

**Résultat attendu**

- Étape 1 : réponse **2xx**, un en-tête `Set-Cookie` portant le cookie de session Better Auth
  (`better-auth.session_token`), et `Access-Control-Allow-Credentials: true` dans les en-têtes
  (sans lui, le navigateur jetterait le cookie, CT3).
- Étape 2 : réponse **200** avec un corps non vide portant `user.name` = `"Marc"` et
  `user.email` = `"marc@x.com"` (forme `Session` du contrat). Un corps `null` signifie que
  le cookie n'a pas été rejoint ou n'est pas reconnu : la règle ne passe pas.
- Aucun en-tête d'erreur Better Auth du type « origine non autorisée » : si c'est le cas,
  l'origine du front manque dans `trustedOrigins`.

- [x] RM8 vérifié — exécuté par Claude le 12/12/2026, après les corrections de la revue

---

### Scénario RM12 — signin valide, connecté

> ✅ **Ce qu'on vérifie :**
> - Avec un email et un mot de passe corrects, l'utilisateur est connecté : une session
>   fraîche est posée, sur un pot à cookies neuf (donc sans réutiliser celle de RM8).
> - Pourquoi à la main : c'est Better Auth qui compare le mot de passe haché et crée la
>   session, et le navigateur qui rejoint le cookie (CT3). Mocker reviendrait à mocker
>   exactement ce qu'on vérifie.

**Préconditions**

- Le compte `marc@x.com` / `motdepasse8` existe (créé au scénario RM8).
- Pot à cookies neuf : `export JAR=/private/tmp/claude-501/s/107812130526/scratchpad/kommit-signin.txt && rm -f "$JAR"`.

**Étapes**

1. Signin :

```bash
curl -i -c "$JAR" -X POST "$AUTH/sign-in/email" \
  -H "Content-Type: application/json" \
  -H "Origin: $ORIGIN" \
  -d '{"email":"marc@x.com","password":"motdepasse8"}'
```

2. Vérifier la session :

```bash
curl -i -b "$JAR" "$AUTH/get-session" -H "Origin: $ORIGIN"
```

**Résultat attendu**

- Étape 1 : **2xx** avec un `Set-Cookie` de session.
- Étape 2 : **200**, corps portant `user.email` = `"marc@x.com"`. Un corps `null` fait échouer
  la règle.

- [x] RM12 vérifié — exécuté par Claude le 12/12/2026, après les corrections de la revue

---

### Scénario RM5 — signout, session fermée

> ✅ **Ce qu'on vérifie :**
> - Après déconnexion, la session n'existe plus côté serveur : la requête suivante, même
>   en rejouant le pot à cookies, n'est plus authentifiée.
> - Le cookie de session est effacé (`Set-Cookie` avec une valeur vide ou une date
>   d'expiration passée).
> - Pourquoi à la main : la destruction de la session côté Better Auth et la disparition
>   effective du cookie sont le comportement de la dépendance, pas une logique à nous.

**Préconditions**

- Enchaîner directement après le scénario RM12 : le pot `$JAR` porte une session valide.

**Étapes**

1. Signout, en laissant curl mettre à jour le pot :

```bash
curl -i -b "$JAR" -c "$JAR" -X POST "$AUTH/sign-out" -H "Origin: $ORIGIN"
```

2. Redemander la session avec le même pot :

```bash
curl -i -b "$JAR" "$AUTH/get-session" -H "Origin: $ORIGIN"
```

**Résultat attendu**

- Étape 1 : **2xx**, avec un `Set-Cookie` qui vide ou périme `better-auth.session_token`.
- Étape 2 : **200** avec un corps de session vide (`null`, forme `Session` du contrat).
  Si `user` revient encore, la session n'a pas été fermée.

- [x] RM5 vérifié — exécuté par Claude le 12/12/2026, après les corrections de la revue

---

## 2. Valeurs refusées

| Règle | Inventaire | Ce qu'on vérifie | Scénario |
|---|---|---|---|
| RM10 | 🟢 | Email mal formé ou mot de passe hors bornes (min 8, max 128) : refusé, aucun compte créé | aucun smoke, couvert en unitaire |
| RM11 | 🟢 | Signup sans prénom : refusé, aucun compte créé | aucun smoke, couvert en unitaire |
| RM20 | 🟢 | Prénom composé uniquement d'espaces : refusé comme RM11 | aucun smoke, couvert en unitaire |

Aucun scénario manuel dans ce paquet : les 3 règles portent sur le schéma Zod (CT7), testé
en isolation par `unit-test-writer`.

---

## 3. Unicité de l'email

| Règle | Inventaire | Ce qu'on vérifie | Scénario |
|---|---|---|---|
| RM9 | 🟠 | Email déjà utilisé : `EMAIL_ALREADY_EXISTS`, aucun compte créé, jamais de 500 | [Scénario RM9](#scénario-rm9--email-déjà-utilisé) |
| RM21 | 🟠 | Unicité insensible à la casse et aux espaces | [Scénario RM21](#scénario-rm21--unicité-insensible-à-la-casse-et-aux-espaces) |

### Scénario RM9 — email déjà utilisé

> ✅ **Ce qu'on vérifie :**
> - Un signup sur un email déjà pris répond `EMAIL_ALREADY_EXISTS` avec un message en
>   français, et **jamais** un 500.
> - Aucun second compte n'est créé, et aucune session n'est posée au passage.
> - Pourquoi à la main : le test unitaire mocke la **forme** de l'erreur levée par Prisma
>   ou Better Auth sur violation de `UNIQUE`. Si la forme réelle diffère du mock, le test
>   reste vert alors que la réponse part en `INTERNAL_ERROR`. Seul ce smoke le voit.

**Préconditions**

- Le compte `marc@x.com` existe (scénario RM8).
- Pot à cookies neuf : `export JAR=/private/tmp/claude-501/s/107812130526/scratchpad/kommit-dup.txt && rm -f "$JAR"`.

**Étapes**

1. Rejouer le même signup, avec un prénom et un mot de passe valides :

```bash
curl -i -c "$JAR" -X POST "$AUTH/sign-up/email" \
  -H "Content-Type: application/json" \
  -H "Origin: $ORIGIN" \
  -d '{"name":"Marc bis","email":"marc@x.com","password":"motdepasse8"}'
```

**Résultat attendu**

- Statut **4xx**, et surtout **pas un 5xx** : le ticket l'interdit explicitement
  (« une violation de `UNIQUE` ressort en RM9, jamais en 500 »).
- Corps exactement à la forme `ApiError` : `code` = `"EMAIL_ALREADY_EXISTS"`, `message` en
  français. Un `code` = `"INTERNAL_ERROR"` signifie que le mapping de CT5 ne reconnaît pas
  la forme réelle de l'erreur : c'est précisément le bug que ce smoke cherche.
- Aucun `Set-Cookie` de session : un doublon refusé ne connecte personne.

- [x] RM9 vérifié — exécuté par Claude le 12/12/2026, après les corrections de la revue

---

### Scénario RM21 — unicité insensible à la casse et aux espaces

> ✅ **Ce qu'on vérifie :**
> - `MARC@x.com` est refusé alors que `marc@x.com` existe : la casse ne permet pas de créer
>   un second compte, et aucun second compte n'est créé.
> - ` MARC@x.com `, avec des espaces, est refusé **en faute de saisie** (`VALIDATION_ERROR`),
>   pas en doublon. C'est la décision du 12/12/2026 : le schéma ne retire plus les espaces.
> - Pourquoi à la main : l'insensibilité à la casse n'est pas notre code, c'est Better Auth
>   qui met l'email en minuscules avant de chercher le doublon, et la contrainte `UNIQUE`
>   du schéma Prisma qui arbitre (CT8). Ce comportement-là ne peut pas être mocké sans
>   disparaître.

**Préconditions**

- Le compte `marc@x.com` existe (scénario RM8).
- Pot à cookies neuf : `export JAR=/private/tmp/claude-501/s/107812130526/scratchpad/kommit-casse.txt && rm -f "$JAR"`.

**Étapes**

1. Signup avec la variante en majuscules :

```bash
curl -i -c "$JAR" -X POST "$AUTH/sign-up/email" \
  -H "Content-Type: application/json" \
  -H "Origin: $ORIGIN" \
  -d '{"name":"Marc","email":"MARC@x.com","password":"motdepasse8"}'
```

2. Vérifier que la variante en majuscules pointe sur le compte de RM8, en s'y connectant :

```bash
curl -i -X POST "$AUTH/sign-in/email" \
  -H "Content-Type: application/json" \
  -H "Origin: $ORIGIN" \
  -d '{"email":"MARC@x.com","password":"motdepasse8"}'
```

3. Même signup, cette fois entouré d'espaces :

```bash
curl -i -X POST "$AUTH/sign-up/email" \
  -H "Content-Type: application/json" \
  -H "Origin: $ORIGIN" \
  -d '{"name":"Marc","email":"  MARC@x.com  ","password":"motdepasse8"}'
```

**Résultat attendu**

- Étape 1 : **4xx**, `code` = `"EMAIL_ALREADY_EXISTS"`, aucun `Set-Cookie` de session.
  Un **2xx** ici veut dire qu'un second compte vient d'être créé : RM21 échoue.
- Étape 2 : **2xx** avec une session, sur le compte de RM8 (`user.email` = `"marc@x.com"`).
- Étape 3 : **400**, `code` = `"VALIDATION_ERROR"`. Les espaces ne sont plus retirés, donc
  l'email ne passe pas le format : c'est une faute de saisie, pas un doublon. Un
  `EMAIL_ALREADY_EXISTS` ici voudrait dire qu'un trim subsiste quelque part.

- [x] RM21 vérifié — scénario réécrit puis exécuté par Claude le 12/12/2026 (décision sur le trim)

---

## 4. Gestion des erreurs et pannes

| Règle | Inventaire | Ce qu'on vérifie | Scénario |
|---|---|---|---|
| RM13 | 🟠 | Identifiants incorrects : `INVALID_CREDENTIALS` | [Scénario RM13](#scénario-rm13--identifiants-incorrects) |
| RM18, RM19 | 🟢 | Panne (5xx, timeout) : `INTERNAL_ERROR`, distinct des erreurs métier | aucun smoke, couvert en unitaire |
| RM2 | 🟠 | Route protégée sans session : 401 | [Scénario RM2](#scénario-rm2--route-protégée-sans-session) |

### Scénario RM13 — identifiants incorrects

> ✅ **Ce qu'on vérifie :**
> - Mot de passe faux et email inconnu donnent **la même** réponse : `INVALID_CREDENTIALS`,
>   avec un message générique qui ne dit pas lequel des 2 est en cause (décision du contrat).
> - Aucune session n'est posée dans les 2 cas.
> - Pourquoi à la main : la conversion vers `ApiError { code, message }` en français est
>   notre code (CT5) et se teste unitairement, mais le test mocke la forme exacte de
>   l'erreur que Better Auth renvoie sur mauvais identifiants, forme qu'aucun smoke du
>   paquet 1 ne traverse (ils passent tous par le cas nominal).

**Préconditions**

- Le compte `marc@x.com` / `motdepasse8` existe (scénario RM8).
- Aucun pot à cookies : les 2 appels partent sans session.

**Étapes**

1. Bon email, mauvais mot de passe :

```bash
curl -i -X POST "$AUTH/sign-in/email" \
  -H "Content-Type: application/json" \
  -H "Origin: $ORIGIN" \
  -d '{"email":"marc@x.com","password":"mauvaismotdepasse"}'
```

2. Email inconnu, mot de passe valide en forme :

```bash
curl -i -X POST "$AUTH/sign-in/email" \
  -H "Content-Type: application/json" \
  -H "Origin: $ORIGIN" \
  -d '{"email":"inconnu@x.com","password":"motdepasse8"}'
```

**Résultat attendu**

- Les 2 étapes : statut **4xx** (pas un 5xx), `code` = `"INVALID_CREDENTIALS"`, `message` en
  français, **identique** entre les 2 réponses. Un message qui diffère révélerait si l'email
  existe, ce que le contrat interdit.
- Aucun `Set-Cookie` de session dans les 2 cas.
- Un `code` = `"INTERNAL_ERROR"` ou `"VALIDATION_ERROR"` signale un mapping de CT5 bâti sur
  une forme d'erreur Better Auth qui ne correspond pas à la réalité.

- [x] RM13 vérifié — exécuté par Claude le 12/12/2026, après les corrections de la revue

---

### Scénario RM2 — route protégée sans session

> ✅ **Ce qu'on vérifie :**
> - Une requête sur une route protégée, sans cookie, reçoit **401**.
> - Pourquoi à la main : la décision « pas de session, donc 401 » vit dans notre middleware
>   et se teste unitairement avec une récupération de session mockée qui rend `null`. Reste
>   dehors le branchement réel, qu'un cookie absent produise bien une session vide côté
>   Better Auth sur une vraie route protégée. Aucun smoke du paquet 1 ne couvre une route
>   protégée.

**Préconditions**

- Serveur lancé.
- `$PROTECTED_URL` pointe sur une route réellement montée derrière le middleware de session.
  **Aucune route protégée n'existe dans le repo au moment où ce scénario est écrit** : la
  variable est à ajuster avant exécution.
- Aucun cookie envoyé.

**Étapes**

1. Appeler la route protégée sans cookie :

```bash
curl -i "$PROTECTED_URL" -H "Origin: $ORIGIN"
```

2. Pour contraste, rappeler la même route **avec** une session valide (pot de RM12, avant le
   signout de RM5) :

```bash
curl -i -b "$JAR" "$PROTECTED_URL" -H "Origin: $ORIGIN"
```

**Résultat attendu**

- Étape 1 : **401**, corps à la forme `ApiError` avec un `message` en français.
  - Un **404** veut dire que `$PROTECTED_URL` ne désigne aucune route : le scénario n'a rien
    vérifié, il faut corriger la variable (ou la route protégée manque au livrable).
  - Un **200** est le défaut le plus grave du ticket : la route n'est pas passée par le
    middleware de session.
  - Un **500** veut dire que l'absence de session est traitée comme une panne au lieu d'un
    refus.
- Étape 2 : **200**. Elle confirme que le 401 de l'étape 1 vient bien de l'absence de session,
  et non d'un middleware qui refuse tout le monde.

- [x] RM2 vérifié — exécuté par Claude le 12/12/2026, après les corrections de la revue

---

## Exécution du 11/12/2026

Les 7 scénarios ont été joués contre la base Neon de développement, serveur lancé en local.
Le compte `marc@x.com` créé par RM8 a ensuite été supprimé de la table `user`, et ses
sessions et comptes liés avec lui par cascade : les scénarios sont rejouables tels quels.
Le refaire après une nouvelle exécution, sinon RM8 répondra `EMAIL_ALREADY_EXISTS`.

**RM21 étape 2 a échoué au premier passage**, et c'est le seul défaut que les 41 tests
unitaires au vert n'avaient pas vu : `validateBody` n'était monté que sur le signup, donc
` MARC@x.com ` partait brut au signin et ne retrouvait aucun compte. Corrigé par un
`signinSchema` qui normalise sans valider le format, puis rejoué au vert.
