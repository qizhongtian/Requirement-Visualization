import { apiError, getRouteParam } from '../../../../utils/api'
import { requireUser } from '../../../../utils/auth'
import { getRepository } from '../../../../services/repository'
import { buildInteractivePrototypeHtml } from '../../../../services/export/html'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const projectId = getRouteParam(event, 'id')
  const project = await getRepository().getProject(user.id, projectId)
  if (!project) throw apiError(404, 'PROJECT_NOT_FOUND', '项目不存在或无权访问')
  const html = buildInteractivePrototypeHtml(project)
  setHeader(event, 'Content-Type', 'text/html; charset=utf-8')
  setHeader(
    event,
    'Content-Disposition',
    `attachment; filename="prototype-${project.id}.html"; filename*=UTF-8''${encodeURIComponent(`${project.name}-交互原型.html`)}`,
  )
  setHeader(event, 'X-Content-Type-Options', 'nosniff')
  return html
})
