import cors from 'cors'

import { ALLOWED_ORIGINS } from '@/config/cors.js'

// credentials: true est ce qui autorise le navigateur a envoyer et recevoir le cookie de
// session en cross-origin (CT3). Sans lui, le front recoit la reponse mais pas le cookie,
// et l'utilisateur n'est jamais connecte.
export const corsHandler = cors({ origin: ALLOWED_ORIGINS, credentials: true })
