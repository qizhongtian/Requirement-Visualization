import { ok } from '../utils/api'
import { getAiRuntimeConfig } from '../services/ai/client'
import { getStorageMode } from '../services/storage'

export default defineEventHandler(() => {
  const ai = getAiRuntimeConfig()
  const config = useRuntimeConfig()
  const hasDatabase = Boolean(config.databaseUrl || process.env.DATABASE_URL || process.env.NUXT_DATABASE_URL)
  return ok({
    appName: config.public.appName,
    aiConfigured: Boolean(ai),
    aiProvider: ai?.provider ?? null,
    aiModel: ai?.model ?? null,
    storageMode: hasDatabase ? 'postgres' : getStorageMode() === 's3' ? 's3' : 'file',
    authMode: 'workspace-code',
  })
})
