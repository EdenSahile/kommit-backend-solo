# Inventaire des tests - KOM-06 Authentification · backend

**Ticket** : https://app.notion.com/p/Authentification-backend-bcce39355d3082a89a7a01e99c18c76a?v=dcbe39355d3083fe8f2108b05facdf78&source=copy_link

Le découpage en sections reprend les 4 paquets de règles du ticket, dans son ordre.
Les références `CT1` à `CT9` renvoient aux points de la section « Contraintes techniques » du ticket.

### 1. Cas nominaux : création, connexion, déconnexion

| Règle | Ce qu'on vérifie | Testable unitaire ? | Pourquoi | Comment |
|---|---|---|---|---|
| RM8 | Signup valide : le compte est créé et l'utilisateur est connecté automatiquement | 🔴 | Ce qui est sous test, c'est le comportement réel de Better Auth (le compte s'écrit en base, le cookie de session se pose) sur ses propres routes, qu'on ne fait que configurer (CT4). S'y ajoute le branchement cross-origin de CT3 (`credentials: true`, `trustedOrigins`) : sans lui la règle ne passe jamais, et rien de tout ça n'est observable avec Better Auth mocké. | Manuel (smoke) |
| RM12 | Signin valide : l'utilisateur est connecté | 🔴 | C'est Better Auth qui compare le mot de passe haché et crée la session, et le navigateur qui rejoint le cookie (CT3). Mocker reviendrait à mocker exactement ce qu'on vérifie. | Manuel (smoke) |
| RM5 | Signout : la session est fermée | 🔴 | La destruction de la session côté Better Auth et la disparition effective du cookie sont le comportement de la dépendance, pas une logique à nous. | Manuel (smoke) |

### 2. Valeurs refusées

| Règle | Ce qu'on vérifie | Testable unitaire ? | Pourquoi | Comment |
|---|---|---|---|---|
| RM10 | Email mal formé ou mot de passe hors bornes (min 8, max 128) : la requête est refusée et aucun compte n'est créé | 🟢 | Le schéma Zod est notre code (CT7), appelable en isolation : on lui passe des valeurs invalides et on vérifie qu'il rejette. Le minimum de 8 caractères, qui doit être identique aux 3 endroits de CT9, se vérifie sur la constante partagée. | Unitaire, test-first |
| RM11 | Signup sans prénom : la requête est refusée et aucun compte n'est créé | 🟢 | Le prénom passe par le champ `name` de Better Auth (CT6), mais c'est notre schéma Zod qui l'exige et refuse avant d'appeler Better Auth. Logique à nous, testable en isolation. | Unitaire, test-first |
| RM20 | Prénom composé uniquement d'espaces : refusé exactement comme RM11 | 🟢 | Le retrait des espaces puis le rejet de la chaîne vide sont la transformation et la validation de notre schéma Zod (CT7). Aucune dépendance n'intervient. | Unitaire, test-first |

### 3. Unicité de l'email

| Règle | Ce qu'on vérifie | Testable unitaire ? | Pourquoi | Comment |
|---|---|---|---|---|
| RM9 | Email déjà utilisé : réponse `EMAIL_ALREADY_EXISTS`, aucun compte créé, jamais de 500 | 🟠 | Le ré-emballage en `ApiError` est notre code (CT5) et se teste unitairement. Mais le test mocke la **forme** de l'erreur levée par Prisma ou Better Auth sur violation de `UNIQUE` : si la forme réelle diffère du mock, le test reste vert alors que la réponse part en `INTERNAL_ERROR`. Aucun smoke des paquets 1 et 2 ne confirme cette forme. | Unitaire (mapping) + smoke manuel |
| RM21 | Unicité insensible à la casse : `MARC@x.com` refusé si `marc@x.com` existe. Avec des espaces, refusé en faute de saisie (décision du 12/12/2026) | 🟠 | L'insensibilité à la casse n'est pas notre code : Better Auth met lui-même l'email en minuscules avant de chercher le doublon et avant de chercher le compte au signin (vérifié dans son `dist`). Reste à nous le refus de l'email espacé par le schéma Zod, testable unitairement. La contrainte `UNIQUE` du schéma Prisma, qui arbitre le doublon (CT8), ne peut pas être mockée sans disparaître. | Unitaire (refus de l'email espacé) + smoke manuel |

### 4. Gestion des erreurs et pannes

| Règle | Ce qu'on vérifie | Testable unitaire ? | Pourquoi | Comment |
|---|---|---|---|---|
| RM13 | Identifiants incorrects : réponse `INVALID_CREDENTIALS` | 🟠 | La conversion vers `ApiError { code, message }` en français est notre code (CT5), testable unitairement. Mais le test mocke la forme exacte de l'erreur que Better Auth renvoie sur mauvais identifiants, forme qu'aucun smoke du paquet 1 ne traverse (ils passent tous par le cas nominal). | Unitaire (mapping) + smoke manuel |
| RM18, RM19 | Panne (5xx, timeout) : réponse `INTERNAL_ERROR`, distincte des erreurs métier | 🟢 | C'est la branche par défaut de notre ré-emballage (CT5) : tout ce qu'on ne reconnaît pas ressort en `INTERNAL_ERROR`. Le test ne dépend d'aucune forme d'erreur particulière, puisqu'il injecte justement une erreur inconnue. Décision à nous de bout en bout. | Unitaire, test-first |
| RM2 | Route protégée sans session : réponse 401 | 🟠 | La décision « pas de session, donc 401 » vit dans notre middleware et se teste unitairement avec une récupération de session mockée qui rend `null`. Reste dehors le branchement réel : que le cookie absent produise bien une session vide côté Better Auth sur une vraie route protégée. Aucun smoke du paquet 1 ne couvre une route protégée. | Unitaire (middleware) + smoke manuel |

---

## Récap

**Test unitaire automatisé (`unit-test-writer`) :**
- RM10 : schéma Zod, email mal formé et mot de passe hors bornes 8-128, avec le minimum lu sur la constante partagée (CT9)
- RM11 : schéma Zod, prénom absent refusé
- RM20 : schéma Zod, prénom d'espaces seulement refusé après retrait des espaces
- RM18, RM19 : branche par défaut du ré-emballage, erreur inconnue vers `INTERNAL_ERROR` distinct des codes métier

**Couverture partielle, unitaire + smoke manuel :**
- RM9 : unitaire sur le mapping `UNIQUE` vers `EMAIL_ALREADY_EXISTS` + smoke « signup avec un email déjà pris, vérifier `EMAIL_ALREADY_EXISTS` et pas un 500 »
- RM21 : unitaire sur le refus de l'email espacé + smoke « créer `marc@x.com`, puis tenter `MARC@x.com`, vérifier le refus en doublon et l'absence de second compte »
- RM13 : unitaire sur le mapping vers `INVALID_CREDENTIALS` + smoke « signin avec mot de passe faux, puis avec email inconnu, vérifier `INVALID_CREDENTIALS` dans les 2 cas »
- RM2 : unitaire sur le middleware (session `null` vers 401) + smoke « appeler une route protégée sans cookie, vérifier le 401 »

**Vérification manuelle (`smoke-test-writer`) :**
- RM8 : signup valide, compte créé et session posée, cookie reçu et rejoint sur la requête suivante (CT3)
- RM12 : signin valide, session posée
- RM5 : signout, session fermée et requête suivante non authentifiée
- RM2 : route protégée sans session, 401 (voir aussi la ligne mixte ci-dessus)
