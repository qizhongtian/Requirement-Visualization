<script setup lang="ts">
import { ArrowLeft, RefreshCw } from 'lucide-vue-next'
import { onBeforeRouteLeave } from 'vue-router'
import EditorCanvas from '~/components/editor/EditorCanvas.vue'
import EditorInspector from '~/components/editor/EditorInspector.vue'
import EditorSidebar from '~/components/editor/EditorSidebar.vue'
import EditorTopbar from '~/components/editor/EditorTopbar.vue'
import { useEditorStore } from '~/stores/editor'
import { useProjectsStore } from '~/stores/projects'

definePageMeta({ layout: 'editor' })

const route = useRoute()
const editor = useEditorStore()
const projectsStore = useProjectsStore()
const message = useMessage()

const loading = ref(true)
const loadError = ref<string | null>(null)
const sidebarOpen = ref(false)
const inspectorOpen = ref(false)
const projectId = computed(() => String(route.params.id || ''))

async function loadEditor() {
  loading.value = true
  loadError.value = null
  try {
    const project = await projectsStore.fetchProject(projectId.value)
    editor.initialize(project)
    const requestedPage = typeof route.query.page === 'string' ? route.query.page : ''
    if (requestedPage && project.pages.some((page) => page.id === requestedPage)) {
      editor.setActivePage(requestedPage)
    }
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '项目加载失败'
  } finally {
    loading.value = false
  }
}

const debouncedAutosave = useDebounceFn(async () => {
  if (!editor.dirty || editor.saving || !editor.project?.settings.autoSave) return
  try {
    await editor.save()
  } catch (error) {
    message.error(error instanceof Error ? error.message : '自动保存失败')
  }
}, 1200)

watch(
  () => editor.dirty,
  (dirty) => {
    if (dirty && editor.project?.settings.autoSave) debouncedAutosave()
  },
)

watch(
  () => editor.activePageId,
  () => {
    if (typeof window !== 'undefined' && window.innerWidth <= 1050) sidebarOpen.value = false
  },
)

watch(
  () => [editor.selectedElementId, editor.selectedAnnotationId],
  () => {
    if (
      typeof window !== 'undefined' &&
      window.innerWidth <= 1050 &&
      (editor.selectedElementId || editor.selectedAnnotationId)
    ) {
      inspectorOpen.value = true
    }
  },
)

function closePanels() {
  sidebarOpen.value = false
  inspectorOpen.value = false
}

onBeforeRouteLeave(async () => {
  if (!editor.dirty || editor.saving) return true
  try {
    await editor.save()
    return true
  } catch (error) {
    message.error(error instanceof Error ? error.message : '离开前保存失败，请检查后重试')
    return false
  }
})

onMounted(loadEditor)
</script>

<template>
  <div class="editor-shell">
    <template v-if="loading">
      <div class="editor-loading">
        <div class="editor-loading-top">
          <div class="skeleton" style="width: 160px; height: 16px" />
          <div class="skeleton" style="width: 120px; height: 28px" />
        </div>
        <div class="editor-loading-body">
          <div class="skeleton" style="width: 282px; height: 100%" />
          <div class="editor-loading-canvas">
            <div class="skeleton" style="width: min(760px, 80%); aspect-ratio: 1.42; border-radius: 14px" />
          </div>
          <div class="skeleton" style="width: 322px; height: 100%" />
        </div>
      </div>
    </template>

    <div v-else-if="loadError" class="editor-error">
      <span class="editor-error-icon"><RefreshCw :size="22" /></span>
      <h1>无法打开原型编辑器</h1>
      <p>{{ loadError }}</p>
      <div class="editor-error-actions">
        <NuxtLink to="/" class="action-button">
          <ArrowLeft :size="15" />
          返回项目列表
        </NuxtLink>
        <button type="button" class="action-button action-button-primary" @click="loadEditor">
          <RefreshCw :size="15" />
          重新加载
        </button>
      </div>
    </div>

    <template v-else>
      <EditorTopbar
        @toggle-sidebar="sidebarOpen = !sidebarOpen; inspectorOpen = false"
        @toggle-inspector="inspectorOpen = !inspectorOpen; sidebarOpen = false"
      />
      <div class="editor-workspace">
        <div v-if="sidebarOpen || inspectorOpen" class="editor-backdrop" @click="closePanels" />
        <EditorSidebar class="editor-left-panel" :class="{ 'is-mobile-open': sidebarOpen }" />
        <EditorCanvas />
        <EditorInspector class="editor-right-panel" :class="{ 'is-mobile-open': inspectorOpen }" />
      </div>
    </template>
  </div>
</template>

<style scoped>
.editor-shell {
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--paper);
}

.editor-workspace {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
}

.editor-left-panel,
.editor-right-panel {
  flex: none;
}

.editor-backdrop {
  display: none;
}

.editor-loading {
  height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--paper);
}

.editor-loading-top {
  height: 58px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  border-bottom: 1px solid var(--ink-100);
}

.editor-loading-body {
  flex: 1;
  display: grid;
  grid-template-columns: 282px minmax(0, 1fr) 322px;
}

.editor-loading-canvas {
  display: grid;
  place-items: center;
  background: #e8e5de;
}

.editor-error {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 32px;
  text-align: center;
}

.editor-error-icon {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  border-radius: 15px;
  background: var(--danger-100);
  color: var(--danger-700);
}

.editor-error h1 {
  margin-top: 16px;
  font-size: 24px;
  letter-spacing: -0.025em;
}

.editor-error p {
  max-width: 48ch;
  margin-top: 8px;
  color: var(--ink-500);
  font-size: 13px;
}

.editor-error-actions {
  display: flex;
  gap: 9px;
  margin-top: 20px;
}

@media (max-width: 1050px) {
  .editor-left-panel,
  .editor-right-panel {
    position: fixed;
    top: 58px;
    bottom: 0;
    z-index: 70;
    height: auto;
    transition: transform 180ms ease;
    box-shadow: var(--shadow-lg);
  }

  .editor-left-panel {
    left: 0;
    transform: translateX(-102%);
  }

  .editor-right-panel {
    right: 0;
    transform: translateX(102%);
  }

  .editor-left-panel.is-mobile-open,
  .editor-right-panel.is-mobile-open {
    transform: translateX(0);
  }

  .editor-backdrop {
    display: block;
    position: fixed;
    inset: 58px 0 0;
    z-index: 60;
    background: rgba(23, 22, 20, 0.36);
    backdrop-filter: blur(2px);
  }

  .editor-loading-body {
    grid-template-columns: 1fr;
  }

  .editor-loading-body > .skeleton {
    display: none;
  }
}
</style>
