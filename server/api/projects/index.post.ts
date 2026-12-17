import { createProjectSchema } from '../../../shared/schemas/studio'
import { summarizeProject } from '../../../shared/utils/studio'
import { apiError, ok } from '../../utils/api'
import { requireUser } from '../../utils/auth'
import { getRepository } from '../../services/repository'
import { createBlankProject } from '../../services/prototype/factory'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const body = await readBody(event).catch(() => null)
  const parsed = createProjectSchema.safeParse(body)
  if (!parsed.success) {
    throw apiError(400, 'INVALID_PROJECT_INPUT', '项目名称或参数不合法', parsed.error.flatten())
  }
  const repository = getRepository()
  const project = createBlankProject(user.id, parsed.data)
  const saved = await repository.createProject(user.id, project)
  return ok(summarizeProject(saved))
})
