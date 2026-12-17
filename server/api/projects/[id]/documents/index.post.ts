import { uploadDocumentSchema } from '../../../../../shared/schemas/studio'
import { apiError, getRouteParam, ok } from '../../../../utils/api'
import { requireUser } from '../../../../utils/auth'
import { getRepository } from '../../../../services/repository'
import { parseHtmlDocument, sanitizeHtmlForPreview } from '../../../../services/html/parser'
import { buildDocumentStorageKey, putTextObject } from '../../../../services/storage'

const MAX_HTML_BYTES = 2_000_000

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const projectId = getRouteParam(event, 'id')
  const body = await readBody(event).catch(() => null)
  const parsed = uploadDocumentSchema.safeParse(body)
  if (!parsed.success) {
    throw apiError(400, 'INVALID_HTML_UPLOAD', 'HTML 文件名或内容格式不合法', parsed.error.flatten())
  }

  const { filename, html, mimeType } = parsed.data
  const normalizedFilename = filename.replace(/[\\/]/g, '_').slice(0, 160)
  const isHtmlFilename = /\.(html?|xhtml)$/i.test(normalizedFilename)
  const isHtmlMime = /^(text\/html|application\/xhtml\+xml|application\/octet-stream|)$/i.test(mimeType)
  if (!isHtmlFilename || !isHtmlMime) {
    throw apiError(415, 'UNSUPPORTED_HTML_TYPE', '仅支持 .html、.htm 或 .xhtml 文件（HTML / XHTML 类型）')
  }
  if (html.includes('\u0000')) {
    throw apiError(400, 'INVALID_HTML_CONTENT', 'HTML 内容包含非法空字节')
  }
  const size = Buffer.byteLength(html, 'utf8')
  if (size > MAX_HTML_BYTES) {
    throw apiError(413, 'HTML_TOO_LARGE', 'HTML 文件不能超过 2 MB')
  }

  const repository = getRepository()
  const project = await repository.getProject(user.id, projectId)
  if (!project) {
    throw apiError(404, 'PROJECT_NOT_FOUND', '项目不存在或无权访问')
  }

  const now = new Date().toISOString()
  const documentId = crypto.randomUUID()
  const storageKey = buildDocumentStorageKey(projectId, documentId)
  await putTextObject(storageKey, html, 'text/html; charset=utf-8')

  let outline
  let sanitizedHtml
  try {
    outline = parseHtmlDocument(html)
    sanitizedHtml = sanitizeHtmlForPreview(html)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'HTML 解析失败'
    throw apiError(422, 'HTML_PARSE_FAILED', `无法解析 HTML：${message}`)
  }

  const document = {
    id: documentId,
    projectId,
    filename: normalizedFilename,
    mimeType: 'text/html',
    size,
    storageKey,
    status: 'uploaded' as const,
    title: outline.title,
    sanitizedHtml,
    outline,
    parserMode: null,
    createdAt: now,
    updatedAt: now,
  }

  const next = {
    ...project,
    sourceDocuments: [document, ...project.sourceDocuments],
    status: 'imported' as const,
    currentPhase: 'source' as const,
  }
  const saved = await repository.saveProject(user.id, next)
  return ok({ project: saved, document })
})
