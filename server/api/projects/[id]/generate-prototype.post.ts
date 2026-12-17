import { apiError, getRouteParam, ok } from '../../../utils/api'
import { requireUser } from '../../../utils/auth'
import { getRepository } from '../../../services/repository'
import { generatePrototypeFromRequirements } from '../../../services/prototype/generator'
import { countRequirements } from '../../../../shared/utils/studio'
import type { ProjectVersion } from '../../../../shared/types/studio'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const projectId = getRouteParam(event, 'id')
  const repository = getRepository()
  const project = await repository.getProject(user.id, projectId)
  if (!project) {
    throw apiError(404, 'PROJECT_NOT_FOUND', '项目不存在或无权访问')
  }
  if (countRequirements(project.requirements) === 0) {
    throw apiError(409, 'REQUIREMENTS_REQUIRED', '请先解析 HTML 需求文档，再生成页面原型')
  }

  const generated = generatePrototypeFromRequirements(project.id, project.requirements)
  const now = new Date().toISOString()
  const nextVersionNumber = project.versions.reduce((max, version) => Math.max(max, version.number), 0) + 1
  const version: ProjectVersion = {
    id: crypto.randomUUID(),
    projectId: project.id,
    number: nextVersionNumber,
    label: `原型生成 v${nextVersionNumber}`,
    note: `基于 ${countRequirements(project.requirements)} 条结构化需求生成 ${generated.pages.length} 个页面。`,
    createdAt: now,
    createdBy: user.id,
    pageCount: generated.pages.length,
    annotationCount: 0,
    data: {
      requirements: structuredClone(project.requirements),
      pages: structuredClone(generated.pages),
      interactions: structuredClone(generated.interactions),
      annotations: [],
      flows: structuredClone(generated.flows),
      settings: structuredClone(project.settings),
    },
  }

  const next = {
    ...project,
    pages: generated.pages,
    interactions: generated.interactions,
    annotations: [],
    flows: generated.flows,
    status: 'prototype_ready' as const,
    currentPhase: 'annotations' as const,
    versions: [version, ...project.versions],
  }
  const saved = await repository.saveProject(user.id, next)
  return ok(saved)
})
