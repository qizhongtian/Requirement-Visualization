import { apiError, getRouteParam } from '../../../../utils/api'
import { requireUser } from '../../../../utils/auth'
import { getRepository } from '../../../../services/repository'
import { buildRequirementJsonExport } from '../../../../services/export/html'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const projectId = getRouteParam(event, 'id')
  const project = await getRepository().getProject(user.id, projectId)
  if (!project) throw apiError(404, 'PROJECT_NOT_FOUND', '项目不存在或无权访问')
  const payload = buildRequirementJsonExport(project)
  setHeader(event, 'Content-Type', 'application/json; charset=utf-8')
  setHeader(event, 'Content-Disposition', `attachment; filename="requirements-${project.id}.json"`)
  return JSON.stringify(payload, null, 2)
})
