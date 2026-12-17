import { apiError, getRouteParam, ok } from '../../../../../utils/api'
import { requireUser } from '../../../../../utils/auth'
import { getRepository } from '../../../../../services/repository'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const projectId = getRouteParam(event, 'id')
  const versionId = getRouteParam(event, 'versionId')
  const repository = getRepository()
  const project = await repository.getProject(user.id, projectId)
  if (!project) {
    throw apiError(404, 'PROJECT_NOT_FOUND', '项目不存在或无权访问')
  }
  const version = project.versions.find((item) => item.id === versionId)
  if (!version) {
    throw apiError(404, 'VERSION_NOT_FOUND', '历史版本不存在')
  }

  const restored = structuredClone(version.data)
  const next = {
    ...project,
    requirements: restored.requirements,
    pages: restored.pages,
    interactions: restored.interactions,
    annotations: restored.annotations,
    flows: restored.flows,
    settings: restored.settings,
    status: 'prototype_ready' as const,
    currentPhase: 'annotations' as const,
  }
  const saved = await repository.saveProject(user.id, next)
  return ok({ project: saved, restoredVersion: version.number })
})
