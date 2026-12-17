import { saveProjectSchema } from '../../../../shared/schemas/studio'
import { apiError, getRouteParam, ok } from '../../../utils/api'
import { requireUser } from '../../../utils/auth'
import { getRepository } from '../../../services/repository'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const id = getRouteParam(event, 'id')
  const body = await readBody(event).catch(() => null)
  const parsed = saveProjectSchema.safeParse(body)
  if (!parsed.success) {
    throw apiError(400, 'INVALID_PROJECT_SNAPSHOT', '项目数据校验失败', parsed.error.flatten())
  }

  const repository = getRepository()
  const existing = await repository.getProject(user.id, id)
  if (!existing) {
    throw apiError(404, 'PROJECT_NOT_FOUND', '项目不存在或无权访问')
  }

  const next = {
    ...existing,
    name: parsed.data.name,
    description: parsed.data.description,
    status: parsed.data.status,
    currentPhase: parsed.data.currentPhase,
    tags: parsed.data.tags,
    accent: parsed.data.accent,
    settings: parsed.data.settings,
    requirements: parsed.data.requirements,
    pages: parsed.data.pages.map((page) => ({ ...page, projectId: id })),
    interactions: parsed.data.interactions.map((interaction) => ({ ...interaction, projectId: id })),
    annotations: parsed.data.annotations.map((annotation) => ({ ...annotation, projectId: id })),
    flows: parsed.data.flows.map((flow) => ({ ...flow, projectId: id })),
  }

  try {
    const saved = await repository.saveProject(user.id, next)
    return ok(saved)
  } catch (error) {
    const message = error instanceof Error ? error.message : '保存失败'
    if (message === 'PROJECT_NOT_FOUND') {
      throw apiError(404, 'PROJECT_NOT_FOUND', '项目不存在或无权访问')
    }
    throw apiError(500, 'PROJECT_SAVE_FAILED', `保存项目失败：${message}`)
  }
})
