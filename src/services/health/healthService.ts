export type Health = {
  status: 'ok'
  uptime: number
  timestamp: string
}

export const getHealthStatus = (): Health => ({
  status: 'ok',
  uptime: Math.round(process.uptime()),
  timestamp: new Date().toISOString(),
})
