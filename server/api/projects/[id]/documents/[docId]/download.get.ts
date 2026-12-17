import { apiError, getRouteParam } from '../../../../../utils/api'
import { requireUser } from '../../../../../utils/auth'
import { getRepository } from '../../../../../services/repository'
import { getTextObject } from '../../../../../services/storage'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const projectId = getRouteParam(event, 'id')
  const documentId = getRouteParam(event, 'docId')
  const project = await getRepository().getProject(user.id, projectId)
  if (!project) {
    throw apiError(404, 'PROJECT_NOT_FOUND', '项目不存在或无权访问')
  }
  const document = project.sourceDocuments.find((item) => item.id === documentId)
  if (!document) {
    throw apiError(404, 'DOCUMENT_NOT_FOUND', '原始需求文档不存在')
  }

  let rawHtml: string
  try {
    rawHtml = await getTextObject(document.storageKey)
  } catch {
    throw apiError(404, 'SOURCE_FILE_MISSING', '原始 HTML 文件不存在')
  }

  setHeader(event, 'Content-Type', 'text/html; charset=utf-8')
  setHeader(
    event,
    'Content-Disposition',
    `attachment; filename*=UTF-8''${encodeURIComponent(document.filename)}`,
  )
  setHeader(event, 'X-Content-Type-Options', 'nosniff')
  return rawHtml
})
