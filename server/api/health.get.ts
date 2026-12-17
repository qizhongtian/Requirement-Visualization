import { ok } from '../utils/api'

export default defineEventHandler(() => {
  return ok({
    status: 'ok',
    service: 'ai-prototype-studio',
    timestamp: new Date().toISOString(),
  })
})
