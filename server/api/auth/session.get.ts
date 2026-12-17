import { ok } from '../../utils/api'
import { getSessionUser } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  const user = await getSessionUser(event)
  return ok({
    authenticated: Boolean(user),
    user,
  })
})
