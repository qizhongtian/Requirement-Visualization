import { randomBytes } from 'node:crypto'
import { apiError, getRouteParam, ok } from '../../../utils/api'
import { requireUser } from '../../../utils/auth'
import { getRepository } from '../../../services/repository'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const projectId = getRouteParam(event, 'id')
  const body = (await readBody(event).catch(() => ({}))) as { enabled?: boolean }
  const enabled = body.enabled !== false

  const repository = getRepository()
  const project = await repository.getProject(user.id, projectId)
  if (!project) {
    throw apiError(404, 'PROJECT_NOT_FOUND', '项目不存在或无权访问')
  }

  const token = project.share.token ?? randomBytes(18).toString('base64url')
  const saved = await repository.saveProject(user.id, {
    ...project,
    share: {
      enabled,
      token,
      createdAt: enabled ? new Date().toISOString() : project.share.createdAt,
    },
  })
  return ok({ project: saved, url: enabled ? `/share/${token}` : null })
})
