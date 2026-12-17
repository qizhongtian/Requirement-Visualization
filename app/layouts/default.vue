<script setup lang="ts">
import {
  FileCode2,
  FolderKanban,
  LayoutTemplate,
  LogOut,
  PanelsTopLeft,
  Settings2,
} from 'lucide-vue-next'
import { useAuthStore } from '~/stores/auth'
import { useProjectsStore } from '~/stores/projects'

const route = useRoute()
const authStore = useAuthStore()
const projectsStore = useProjectsStore()

const navItems = computed(() => [
  {
    label: '项目工作台',
    to: '/',
    icon: FolderKanban,
    active: route.path === '/',
  },
  {
    label: '需求导入',
    to: projectsStore.current ? `/projects/${projectsStore.current.id}?tab=source` : '/',
    icon: FileCode2,
    active: route.path.startsWith('/projects/') && !route.path.endsWith('/editor'),
  },
  {
    label: '原型编辑器',
    to: projectsStore.current ? `/projects/${projectsStore.current.id}/editor` : '/',
    icon: PanelsTopLeft,
    active: route.path.endsWith('/editor'),
  },
])

const userInitial = computed(() => {
  const label = authStore.user?.name || authStore.user?.email || 'U'
  return label.slice(0, 1).toUpperCase()
})

async function handleLogout() {
  await authStore.logout()
}
</script>

<template>
  <div class="app-layout">
    <aside class="app-sidebar">
      <NuxtLink to="/" class="brand-lockup" aria-label="AI Prototype Studio 首页">
        <span class="brand-mark">
          <LayoutTemplate :size="18" :stroke-width="2.2" />
        </span>
        <span class="brand-name">
          <strong>Prototype</strong>
          <small>AI Studio</small>
        </span>
      </NuxtLink>

      <div class="sidebar-section-label">工作区</div>
      <nav class="sidebar-nav" aria-label="主导航">
        <NuxtLink
          v-for="item in navItems"
          :key="item.label"
          :to="item.to"
          class="sidebar-link"
          :class="{ 'is-active': item.active }"
        >
          <component :is="item.icon" :size="17" :stroke-width="1.9" />
          <span>{{ item.label }}</span>
        </NuxtLink>
      </nav>

      <div class="sidebar-spacer" />

      <div class="sidebar-note">
        <div class="sidebar-note-icon">
          <Settings2 :size="15" />
        </div>
        <div>
          <strong>所有数据已持久化</strong>
          <span>原始 HTML 独立保存，AI 密钥仅在服务端使用。</span>
        </div>
      </div>

      <div class="user-card">
        <div class="user-avatar">{{ userInitial }}</div>
        <div class="user-meta">
          <strong>{{ authStore.user?.name || 'Workspace Owner' }}</strong>
          <span>{{ authStore.user?.email }}</span>
        </div>
        <button class="sidebar-logout" type="button" title="退出登录" aria-label="退出登录" @click="handleLogout">
          <LogOut :size="16" />
        </button>
      </div>
    </aside>

    <main class="app-main">
      <slot />
    </main>
  </div>
</template>

<style scoped>
.app-layout {
  min-height: 100vh;
  display: grid;
  grid-template-columns: var(--sidebar-width) minmax(0, 1fr);
  background: var(--paper);
}

.app-sidebar {
  position: sticky;
  top: 0;
  height: 100vh;
  display: flex;
  flex-direction: column;
  padding: 18px 14px 14px;
  background: var(--surface-warm);
  border-right: 1px solid var(--ink-100);
}

.brand-lockup {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 6px 22px;
}

.brand-mark {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: var(--ink-950);
  color: #fff;
  box-shadow: 0 4px 10px rgba(23, 22, 20, 0.16);
}

.brand-name strong,
.brand-name small {
  display: block;
  line-height: 1.1;
}

.brand-name strong {
  font-size: 14px;
  font-weight: 780;
  letter-spacing: -0.02em;
}

.brand-name small {
  margin-top: 3px;
  color: var(--ink-500);
  font-size: 10px;
  font-weight: 650;
  letter-spacing: 0.07em;
  text-transform: uppercase;
}

.sidebar-section-label {
  padding: 0 9px 7px;
  color: var(--ink-400);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.sidebar-nav {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.sidebar-link {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 38px;
  padding: 0 10px;
  border-radius: 8px;
  color: var(--ink-600);
  font-size: 13px;
  font-weight: 600;
  transition: background-color 140ms ease, color 140ms ease;
}

.sidebar-link:hover {
  background: var(--ink-50);
  color: var(--ink-950);
}

.sidebar-link.is-active {
  background: var(--surface);
  color: var(--ink-950);
  box-shadow: var(--shadow-xs);
}

.sidebar-link.is-active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 9px;
  bottom: 9px;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: var(--accent-500);
}

.sidebar-spacer {
  flex: 1;
}

.sidebar-note {
  display: flex;
  gap: 9px;
  margin: 0 4px 12px;
  padding: 10px;
  border: 1px solid var(--ink-100);
  border-radius: 10px;
  background: var(--surface);
}

.sidebar-note-icon {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  flex: none;
  border-radius: 8px;
  background: var(--accent-50);
  color: var(--accent-600);
}

.sidebar-note strong {
  display: block;
  color: var(--ink-800);
  font-size: 11px;
  font-weight: 700;
}

.sidebar-note span {
  display: block;
  margin-top: 2px;
  color: var(--ink-500);
  font-size: 10px;
  line-height: 1.45;
}

.user-card {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 9px 8px;
  border-top: 1px solid var(--ink-100);
}

.user-avatar {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  flex: none;
  border-radius: 9px;
  background: var(--accent-100);
  color: var(--accent-700);
  font-size: 12px;
  font-weight: 800;
}

.user-meta {
  min-width: 0;
  flex: 1;
}

.user-meta strong,
.user-meta span {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-meta strong {
  font-size: 11px;
  font-weight: 700;
}

.user-meta span {
  margin-top: 2px;
  color: var(--ink-500);
  font-size: 10px;
}

.sidebar-logout {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--ink-400);
  cursor: pointer;
}

.sidebar-logout:hover {
  background: var(--ink-50);
  color: var(--ink-800);
}

.app-main {
  min-width: 0;
}

@media (max-width: 900px) {
  .app-layout {
    display: block;
    padding-bottom: 66px;
  }

  .app-sidebar {
    position: fixed;
    inset: auto 0 0 0;
    z-index: 90;
    width: 100%;
    height: 62px;
    flex-direction: row;
    align-items: center;
    padding: 8px 10px;
    border-right: 0;
    border-top: 1px solid var(--ink-100);
    box-shadow: 0 -8px 24px rgba(23, 22, 20, 0.08);
  }

  .brand-lockup,
  .sidebar-section-label,
  .sidebar-spacer,
  .sidebar-note,
  .user-card {
    display: none;
  }

  .sidebar-nav {
    flex: 1;
    flex-direction: row;
    justify-content: space-around;
  }

  .sidebar-link {
    flex-direction: column;
    justify-content: center;
    gap: 3px;
    min-width: 88px;
    min-height: 46px;
    padding: 3px 8px;
    font-size: 10px;
  }

  .sidebar-link.is-active::before {
    display: none;
  }
}
</style>
