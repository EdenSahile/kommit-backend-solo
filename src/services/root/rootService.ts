import { SERVICE_NAME, SERVICE_VERSION } from '@/config/service.js'

export type Endpoint = {
  method: string
  path: string
  description: string
}

export type ServiceInfo = {
  service: string
  version: string
  endpoints: Endpoint[]
}

const endpoints: Endpoint[] = [
  { method: 'GET', path: '/', description: "documentation d'entrée de l'API" },
  { method: 'GET', path: '/health', description: 'état du process' },
  { method: 'GET', path: '/db-health', description: 'état de la base de données' },
]

export const getServiceInfo = (): ServiceInfo => ({
  service: SERVICE_NAME,
  version: SERVICE_VERSION,
  endpoints,
})
