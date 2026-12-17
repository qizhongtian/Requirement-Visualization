import { ok } from '../../utils/api'
import { clearSessionCookie } from '../../utils/auth'

export default defineEventHandler((event) => {
  clearSessionCookie(event)
  return ok({ authenticated: false, user: null })
})
