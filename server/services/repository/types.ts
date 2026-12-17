import type { AuthUser, ProjectSnapshot } from '../../../shared/types/studio'

export interface UserRecord extends AuthUser {
  createdAt: string
  updatedAt: string
}

export interface StudioRepository {
  upsertUser(input: { email: string; name: string }): Promise<UserRecord>
  getUser(id: string): Promise<UserRecord | null>
  listProjects(ownerId: string): Promise<ProjectSnapshot[]>
  getProject(ownerId: string, id: string): Promise<ProjectSnapshot | null>
  createProject(ownerId: string, project: ProjectSnapshot): Promise<ProjectSnapshot>
  saveProject(ownerId: string, project: ProjectSnapshot): Promise<ProjectSnapshot>
  deleteProject(ownerId: string, id: string): Promise<boolean>
  findSharedProject(token: string): Promise<ProjectSnapshot | null>
}
