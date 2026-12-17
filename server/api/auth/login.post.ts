import { loginSchema } from '../../../shared/schemas/studio'
import { apiError, ok } from '../../utils/api'
import { setSessionCookie, verifyAccessCode } from '../../utils/auth'
import { getRepository } from '../../services/repository'
import { createDemoProject } from '../../services/prototype/factory'

export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, (input) => loginSchema.parse(input)).catch(() => {
    throw apiError(400, 'INVALID_LOGIN_INPUT', '请输入有效的邮箱和工作区访问口令')
  })

  if (!verifyAccessCode(body.accessCode)) {
    throw apiError(401, 'INVALID_ACCESS_CODE', '工作区访问口令不正确')
  }

  const repository = getRepository()
  const fallbackName = body.email.split('@')[0] || 'Workspace Owner'
  const user = await repository.upsertUser({ email: body.email, name: fallbackName })
  const existingProjects = await repository.listProjects(user.id)
  if (existingProjects.length === 0) {
    const demoProject = await createDemoProject(user.id)
    await repository.createProject(user.id, demoProject)
  }

  const sessionUser = {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  }
  await setSessionCookie(event, sessionUser)
  return ok({
    authenticated: true,
    user: sessionUser,
  })
})
