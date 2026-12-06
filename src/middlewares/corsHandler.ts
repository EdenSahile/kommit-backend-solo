import cors from 'cors'

import { ALLOWED_ORIGINS } from '@/config/cors.js'

export const corsHandler = cors({ origin: ALLOWED_ORIGINS })
