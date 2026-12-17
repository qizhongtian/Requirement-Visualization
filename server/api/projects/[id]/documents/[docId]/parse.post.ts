import { apiError, getRouteParam, ok } from '../../../../../utils/api'
import { requireUser } from '../../../../../utils/auth'
import { getRepository } from '../../../../../services/repository'
import { parseHtmlDocument, sanitizeHtmlForPreview } from '../../../../../services/html/parser'
import { extractRequirementsFromOutline } from '../../../../../services/ai/requirements'
import { getTextObject } from '../../../../../services/storage'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const projectId = getRouteParam(event, 'id')
  const documentId = getRouteParam(event, 'docId')
  const repository = getRepository()
  const project = await repository.getProject(user.id, projectId)
  if (!project) {
    throw apiError(404, 'PROJECT_NOT_FOUND', '项目不存在或无权访问')
  }
  const document = project.sourceDocuments.find((item) => item.id === documentId)
  if (!document) {
    throw apiError(404, 'DOCUMENT_NOT_FOUND', '原始需求文档不存在')
  }

  let originalHtml: string
  try {
    originalHtml = await getTextObject(document.storageKey)
  } catch {
    throw apiError(404, 'SOURCE_FILE_MISSING', '原始 HTML 文件不存在，请重新上传')
  }

  const outline = parseHtmlDocument(originalHtml)
  const sanitizedHtml = sanitizeHtmlForPreview(originalHtml)
  const extraction = await extractRequirementsFromOutline(outline)
  const now = new Date().toISOString()

  const updatedDocument = {
    ...document,
    status: 'parsed' as const,
    title: outline.title,
    sanitizedHtml,
    outline,
    parserMode: extraction.requirements.generator,
    parseError: undefined,
    parsedAt: now,
    updatedAt: now,
  }

  const next = {
    ...project,
    sourceDocuments: project.sourceDocuments.map((item) =>
      item.id === documentId ? updatedDocument : item,
    ),
    requirements: extraction.requirements,
    status:
      project.pages.length > 0 ? ('prototype_ready' as const) : ('analyzed' as const),
    currentPhase:
      project.pages.length > 0 ? ('annotations' as const) : ('requirements' as const),
  }

  const saved = await repository.saveProject(user.id, next)
  return ok({
    project: saved,
    document: updatedDocument,
    usedAi: extraction.usedAi,
    warning: extraction.warning ?? null,
  })
})
