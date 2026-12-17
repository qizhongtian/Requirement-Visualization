import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import type { ProjectSnapshot } from '../../../shared/types/studio'
import type { StudioRepository, UserRecord } from './types'

interface FileStoreState {
  version: 1
  users: UserRecord[]
  projects: Record<string, ProjectSnapshot>
  shareIndex: Record<string, string>
}

let operationQueue: Promise<unknown> = Promise.resolve()

function getStatePath(): string {
  return resolve(process.cwd(), '.data', 'studio.json')
}

function createEmptyState(): FileStoreState {
  return {
    version: 1,
    users: [],
    projects: {},
    shareIndex: {},
  }
}

async function readState(): Promise<FileStoreState> {
  try {
    const raw = await readFile(getStatePath(), 'utf8')
    const parsed = JSON.parse(raw) as Partial<FileStoreState>
    return {
      version: 1,
      users: Array.isArray(parsed.users) ? parsed.users : [],
      projects: parsed.projects && typeof parsed.projects === 'object' ? parsed.projects : {},
      shareIndex: parsed.shareIndex && typeof parsed.shareIndex === 'object' ? parsed.shareIndex : {},
    }
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code
    if (code === 'ENOENT') return createEmptyState()
    throw error
  }
}

async function writeState(state: FileStoreState): Promise<void> {
  const filePath = getStatePath()
  await mkdir(dirname(filePath), { recursive: true })
  const tempPath = `${filePath}.${process.pid}.${Date.now()}.tmp`
  await writeFile(tempPath, JSON.stringify(state, null, 2), 'utf8')
  await rename(tempPath, filePath)
}

function withLock<T>(operation: () => Promise<T>): Promise<T> {
  const next = operationQueue.then(operation, operation)
  operationQueue = next.then(
    () => undefined,
    () => undefined,
  )
  return next
}

function rebuildShareIndex(state: FileStoreState): void {
  state.shareIndex = {}
  for (const project of Object.values(state.projects)) {
    if (project.share.enabled && project.share.token) {
      state.shareIndex[project.share.token] = project.id
    }
  }
}

function cloneProject(project: ProjectSnapshot): ProjectSnapshot {
  return structuredClone(project)
}

export class FileStudioRepository implements StudioRepository {
  async upsertUser(input: { email: string; name: string }): Promise<UserRecord> {
    return withLock(async () => {
      const state = await readState()
      const now = new Date().toISOString()
      const email = input.email.trim().toLowerCase()
      let user = state.users.find((item) => item.email === email)
      if (!user) {
        user = {
          id: crypto.randomUUID(),
          email,
          name: input.name.trim() || email.split('@')[0] || 'Workspace owner',
          role: 'owner',
          createdAt: now,
          updatedAt: now,
        }
        state.users.push(user)
      } else {
        user.name = input.name.trim() || user.name
        user.updatedAt = now
      }
      await writeState(state)
      return { ...user }
    })
  }

  async getUser(id: string): Promise<UserRecord | null> {
    return withLock(async () => {
      const state = await readState()
      const user = state.users.find((item) => item.id === id)
      return user ? { ...user } : null
    })
  }

  async listProjects(ownerId: string): Promise<ProjectSnapshot[]> {
    return withLock(async () => {
      const state = await readState()
      return Object.values(state.projects)
        .filter((project) => project.ownerId === ownerId)
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
        .map(cloneProject)
    })
  }

  async getProject(ownerId: string, id: string): Promise<ProjectSnapshot | null> {
    return withLock(async () => {
      const state = await readState()
      const project = state.projects[id]
      if (!project || project.ownerId !== ownerId) return null
      return cloneProject(project)
    })
  }

  async createProject(ownerId: string, project: ProjectSnapshot): Promise<ProjectSnapshot> {
    return withLock(async () => {
      const state = await readState()
      const next = { ...cloneProject(project), ownerId }
      state.projects[next.id] = next
      rebuildShareIndex(state)
      await writeState(state)
      return cloneProject(next)
    })
  }

  async saveProject(ownerId: string, project: ProjectSnapshot): Promise<ProjectSnapshot> {
    return withLock(async () => {
      const state = await readState()
      const existing = state.projects[project.id]
      if (!existing || existing.ownerId !== ownerId) {
        throw new Error('PROJECT_NOT_FOUND')
      }
      const now = new Date().toISOString()
      const next: ProjectSnapshot = {
        ...cloneProject(project),
        ownerId,
        createdAt: existing.createdAt,
        updatedAt: now,
        lastEditedAt: now,
      }
      state.projects[next.id] = next
      rebuildShareIndex(state)
      await writeState(state)
      return cloneProject(next)
    })
  }

  async deleteProject(ownerId: string, id: string): Promise<boolean> {
    return withLock(async () => {
      const state = await readState()
      const existing = state.projects[id]
      if (!existing || existing.ownerId !== ownerId) return false
      Reflect.deleteProperty(state.projects, id)
      rebuildShareIndex(state)
      await writeState(state)
      return true
    })
  }

  async findSharedProject(token: string): Promise<ProjectSnapshot | null> {
    return withLock(async () => {
      const state = await readState()
      const projectId = state.shareIndex[token]
      if (!projectId) return null
      const project = state.projects[projectId]
      if (!project || !project.share.enabled || project.share.token !== token) return null
      return cloneProject(project)
    })
  }
}
