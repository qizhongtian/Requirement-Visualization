import { apiError, getRouteParam, ok } from '../../../utils/api'
import { requireUser } from '../../../utils/auth'
import { getRepository } from '../../../services/repository'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const id = getRouteParam(event, 'id')
  const project = await getRepository().getProject(user.id, id)
  if (!project) {
    throw apiError(404, 'PROJECT_NOT_FOUND', '项目不存在或无权访问')
  }
  return ok(project)
})
