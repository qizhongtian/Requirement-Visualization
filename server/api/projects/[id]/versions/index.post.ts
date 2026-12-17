import { createVersionSchema } from '../../../../../shared/schemas/studio'
import { apiError, getRouteParam, ok } from '../../../../utils/api'
import { requireUser } from '../../../../utils/auth'
import { getRepository } from '../../../../services/repository'
import type { ProjectVersion } from '../../../../../shared/types/studio'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const projectId = getRouteParam(event, 'id')
  const body = await readBody(event).catch(() => null)
  const parsed = createVersionSchema.safeParse(body)
  if (!parsed.success) {
    throw apiError(400, 'INVALID_VERSION_INPUT', '版本名称或备注不合法', parsed.error.flatten())
  }

  const repository = getRepository()
  const project = await repository.getProject(user.id, projectId)
  if (!project) {
    throw apiError(404, 'PROJECT_NOT_FOUND', '项目不存在或无权访问')
  }

  const nextNumber = project.versions.reduce((max, version) => Math.max(max, version.number), 0) + 1
  const version: ProjectVersion = {
    id: crypto.randomUUID(),
    projectId,
    number: nextNumber,
    label: parsed.data.label,
    note: parsed.data.note,
    createdAt: new Date().toISOString(),
    createdBy: user.id,
    pageCount: project.pages.length,
    annotationCount: project.annotations.length,
    data: {
      requirements: structuredClone(project.requirements),
      pages: structuredClone(project.pages),
      interactions: structuredClone(project.interactions),
      annotations: structuredClone(project.annotations),
      flows: structuredClone(project.flows),
      settings: structuredClone(project.settings),
    },
  }

  const saved = await repository.saveProject(user.id, {
    ...project,
    versions: [version, ...project.versions],
  })
  return ok({ project: saved, version })
})
