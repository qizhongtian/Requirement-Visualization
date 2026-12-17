import type { SharedProjectPayload } from '../../../shared/types/studio'
import { apiError, getRouteParam, ok } from '../../utils/api'
import { getRepository } from '../../services/repository'

export default defineEventHandler(async (event) => {
  const token = getRouteParam(event, 'token')
  const project = await getRepository().findSharedProject(token)
  if (!project || !project.share.enabled) {
    throw apiError(404, 'SHARE_NOT_FOUND', '分享链接不存在或已关闭')
  }

  const sharedProject = {
    ...project,
    ownerId: '',
    sourceDocuments: [],
    versions: [],
    assets: [],
    share: { enabled: true, createdAt: project.share.createdAt },
  }

  const payload: SharedProjectPayload = {
    project: sharedProject,
    sharedAt: new Date().toISOString(),
  }
  return ok(payload)
})
