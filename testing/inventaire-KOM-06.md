# Inventaire des tests - KOM-06 Authentification backend

### Cas nominaux : creation, connexion, deconnexion

| Regle | Ce qu'on verifie | Testable unitaire ? | Pourquoi | Comment |
|---|---|---|---|---|
| RM8 | Signup valide : le compte est cree et l'utilisateur est connecte automatiquement | 🔴 | Le compte se cree reellement en base et la session se pose (cookie). C'est le comportement reel de Better Auth (CT4 : on utilise ses routes, pas les notres). Mocker Better Auth reviendrait a mocker exactement ce qu'on teste. | Manuel (smoke) |
| RM12 | Signin valide : l'utilisateur est connecte | 🔴 | L'authentification reussit et la session se pose. C'est Better Auth qui verifie le mot de passe et cree la session. Meme raisonnement que RM8. | Manuel (smoke) |
| RM5 | Signout : la session est fermee | 🔴 | La destruction de la session est le comportement reel de Better Auth. Mocker la session reviendrait a mocker ce qu'on teste. | Manuel (smoke) |

### Valeurs refusees

| Regle | Ce qu'on verifie | Testable unitaire ? | Pourquoi | Comment |
|---|---|---|---|---|
| RM10 | Email mal forme ou mot de passe trop court/long : la requete est refusee | 🟢 | Le schema Zod valide le format email et la longueur du mot de passe (min 8, max 128). C'est notre code (CT7), testable en isolation : on passe des valeurs invalides au schema et on verifie qu'il rejette. | Unitaire, test-first |
| RM11 | Signup sans prenom : la requete est refusee | 🟢 | Le schema Zod exige un prenom. C'est notre code (CT7), testable en isolation. | Unitaire, test-first |
| RM20 | Prenom d'espaces seulement : la requete est refusee | 🟢 | Le schema Zod trim le prenom puis rejette s'il est vide. C'est notre logique de transformation + validation (CT7), testable en isolation. | Unitaire, test-first |

### Unicite de l'email

| Regle | Ce qu'on verifie | Testable unitaire ? | Pourquoi | Comment |
|---|---|---|---|---|
| RM9 | Email deja utilise : le serveur repond EMAIL_ALREADY_EXISTS, jamais 500 | 🟠 | Notre code re-emballe l'erreur UNIQUE de Prisma en EMAIL_ALREADY_EXISTS (CT5). Le mapping est notre logique, testable unitairement. Mais on mocke la forme de l'erreur UNIQUE de Prisma : si cette forme ne correspond pas a ce qu'on mocke, le test passe mais la prod casse. Un smoke doit confirmer la forme reelle. | Unitaire (mapping) + smoke manuel |
| RM21 | Unicite insensible a la casse et aux espaces : " MARC@x.com " est refuse si marc@x.com existe | 🟠 | La normalisation (trim + lowercase) est notre code Zod (CT8), testable unitairement : on verifie que " MARC@x.com " devient "marc@x.com". Mais la chaine complete (normalisation puis contrainte UNIQUE qui attrape le doublon) necessite un smoke specifique. | Unitaire (normalisation) + smoke manuel |

### Gestion des erreurs et pannes

| Regle | Ce qu'on verifie | Testable unitaire ? | Pourquoi | Comment |
|---|---|---|---|---|
| RM13 | Identifiants incorrects : le serveur repond INVALID_CREDENTIALS | 🟠 | Notre code re-emballe l'erreur de Better Auth pour identifiants incorrects en INVALID_CREDENTIALS (CT5). Le mapping est notre logique. Mais on mocke la forme specifique de l'erreur de Better Auth : si elle change, notre mock ne le capte pas. Un smoke doit confirmer la forme reelle. | Unitaire (mapping) + smoke manuel |
| RM18, RM19 | Panne (5xx, timeout) : le serveur repond INTERNAL_ERROR, distinct des erreurs metier | 🟢 | Notre logique catch-all : toute erreur non reconnue devient INTERNAL_ERROR. Le test ne depend pas d'une forme d'erreur specifique d'une dependance. On lance une erreur inconnue quelconque et on verifie qu'elle ressort en INTERNAL_ERROR avec un code distinct des erreurs metier. C'est notre decision, pas le comportement d'une dependance. | Unitaire, test-first |
| RM2 | Route protegee sans session : le serveur repond 401 | 🔴 | La verification de session sur une route protegee est le comportement reel du middleware Better Auth. Mocker ce middleware reviendrait a mocker exactement ce qu'on teste. | Manuel (smoke) |

---

## Recap

**Test unitaire automatise (unit-test-writer) :**
- RM10 : validation Zod, email mal forme ou mot de passe trop court/long
- RM11 : validation Zod, signup sans prenom
- RM20 : validation Zod, prenom d'espaces seulement (trim + rejet)
- RM18, RM19 : catch-all, erreur inconnue vers INTERNAL_ERROR distinct du metier

**Couverture partielle, unitaire + smoke manuel :**
- RM9 : unitaire sur le mapping UNIQUE vers EMAIL_ALREADY_EXISTS + smoke qui cree un doublon et verifie la reponse
- RM21 : unitaire sur la normalisation (trim + lowercase) + smoke qui cree " MARC@x.com " apres marc@x.com et verifie le rejet
- RM13 : unitaire sur le mapping erreur Better Auth vers INVALID_CREDENTIALS + smoke qui envoie des identifiants incorrects et verifie la reponse

**Verification manuelle (smoke-test-writer) :**
- RM8 : signup valide, compte cree et session posee
- RM12 : signin valide, session posee
- RM5 : signout, session detruite
- RM2 : requete sans session sur route protegee, 401
