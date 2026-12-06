import { app } from '@/app.js'
import { PORT } from '@/config/env.js'
import { SERVICE_NAME } from '@/config/service.js'

app.listen(PORT, () => {
  console.log(`${SERVICE_NAME} ecoute sur http://localhost:${PORT}`)
})
