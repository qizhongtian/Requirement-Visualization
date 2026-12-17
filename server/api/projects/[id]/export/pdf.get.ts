import { apiError, getRouteParam } from '../../../../utils/api'
import { requireUser } from '../../../../utils/auth'
import { getRepository } from '../../../../services/repository'
import { buildProjectPdf } from '../../../../services/export/pdf'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const projectId = getRouteParam(event, 'id')
  const project = await getRepository().getProject(user.id, projectId)
  if (!project) throw apiError(404, 'PROJECT_NOT_FOUND', '项目不存在或无权访问')
  if (project.pages.length === 0) {
    throw apiError(409, 'NO_PROTOTYPE_PAGES', '当前项目还没有原型页面，无法导出 PDF')
  }

  try {
    const pdf = await buildProjectPdf(project)
    setHeader(event, 'Content-Type', 'application/pdf')
    setHeader(
      event,
      'Content-Disposition',
      `attachment; filename="prototype-${project.id}.pdf"; filename*=UTF-8''${encodeURIComponent(`${project.name}-原型.pdf`)}`,
    )
    return pdf
  } catch (error) {
    const message = error instanceof Error ? error.message : 'PDF 导出失败'
    const code = message.startsWith('PDF_EXPORT_UNAVAILABLE')
      ? 'PDF_EXPORT_UNAVAILABLE'
      : message.startsWith('PDF_EXPORT_LAUNCH_FAILED')
        ? 'PDF_EXPORT_LAUNCH_FAILED'
        : 'PDF_EXPORT_FAILED'
    throw apiError(503, code, message.replace(/^[A-Z_]+:\s*/, ''))
  }
})
