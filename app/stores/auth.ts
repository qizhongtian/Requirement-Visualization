import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { AuthSession, AuthUser } from '#shared/types/studio'
import { apiRequest } from '~/utils/api'

export const useAuthStore = defineStore('auth', () => {
  const session = ref<AuthSession>({ authenticated: false, user: null })
  const initialized = ref(false)
  const loading = ref(false)

  const user = computed<AuthUser | null>(() => session.value.user)
  const isAuthenticated = computed(() => session.value.authenticated)

  async function fetchSession(force = false): Promise<AuthSession> {
    if (initialized.value && !force) return session.value
    loading.value = true
    try {
      const result = await apiRequest<AuthSession>('/api/auth/session')
      session.value = result
      return result
    } finally {
      initialized.value = true
      loading.value = false
    }
  }

  async function login(email: string, accessCode: string): Promise<AuthSession> {
    loading.value = true
    try {
      const result = await apiRequest<AuthSession>('/api/auth/login', {
        method: 'POST',
        body: { email, accessCode },
      })
      session.value = result
      initialized.value = true
      return result
    } finally {
      loading.value = false
    }
  }

  async function logout(): Promise<void> {
    await apiRequest<AuthSession>('/api/auth/logout', { method: 'POST' })
    session.value = { authenticated: false, user: null }
    initialized.value = true
    await navigateTo('/login')
  }

  return {
    session,
    initialized,
    loading,
    user,
    isAuthenticated,
    fetchSession,
    login,
    logout,
  }
})
