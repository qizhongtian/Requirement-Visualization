import { summarizeProject } from '../../../shared/utils/studio'
import { ok } from '../../utils/api'
import { requireUser } from '../../utils/auth'
import { getRepository } from '../../services/repository'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const projects = await getRepository().listProjects(user.id)
  return ok(projects.map(summarizeProject))
})
