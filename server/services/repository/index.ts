import { FileStudioRepository } from './file-repository'
import { PostgresStudioRepository } from './postgres-repository'
import type { StudioRepository } from './types'

let fileRepository: FileStudioRepository | null = null
let postgresRepository: PostgresStudioRepository | null = null

export function getRepository(): StudioRepository {
  const config = useRuntimeConfig()
  const databaseUrl = String(config.databaseUrl || process.env.DATABASE_URL || process.env.NUXT_DATABASE_URL || '').trim()
  const usePostgres = Boolean(databaseUrl)

  if (usePostgres) {
    postgresRepository ??= new PostgresStudioRepository()
    return postgresRepository
  }

  fileRepository ??= new FileStudioRepository()
  return fileRepository
}

export type { StudioRepository, UserRecord } from './types'
