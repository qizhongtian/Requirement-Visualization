import { useAuthStore } from '~/stores/auth'

export default defineNuxtRouteMiddleware(async (to) => {
  if (to.path === '/login' || to.path.startsWith('/share/')) return
  const authStore = useAuthStore()
  try {
    await authStore.fetchSession()
  } catch {
    if (to.path !== '/login') {
      return navigateTo({ path: '/login', query: { redirect: to.fullPath } })
    }
    return
  }
  if (!authStore.isAuthenticated) {
    return navigateTo({ path: '/login', query: { redirect: to.fullPath } })
  }
})
