<script setup lang="ts">
import { NInput, NModal, NSelect, useDialog, useMessage } from 'naive-ui'
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Edit3,
  FileCode2,
  Layers3,
  MoreHorizontal,
  PanelsTopLeft,
  RefreshCw,
  Trash2,
} from 'lucide-vue-next'
import type { ProjectAccent, ProjectSnapshot, ProjectStatus, ProjectTab } from '#shared/types/studio'
import {
  countRequirements,
  formatRelativeTime,
  PROJECT_STATUS_LABELS,
} from '#shared/utils/studio'
import DeliveryPanel from '~/components/project/DeliveryPanel.vue'
import FlowBoard from '~/components/project/FlowBoard.vue'
import ProjectPipeline from '~/components/project/ProjectPipeline.vue'
import PrototypePageGrid from '~/components/project/PrototypePageGrid.vue'
import RequirementCatalog from '~/components/project/RequirementCatalog.vue'
import SourceImportPanel from '~/components/project/SourceImportPanel.vue'
import { useProjectsStore } from '~/stores/projects'

const route = useRoute()
const router = useRouter()
const projectsStore = useProjectsStore()
const message = useMessage()
const dialog = useDialog()

const projectId = computed(() => String(route.params.id || ''))
const loading = ref(true)
const loadError = ref<string | null>(null)
const activeTab = ref<ProjectTab>('source')
const tabInitialized = ref(false)
const showEditModal = ref(false)
const savingEdit = ref(false)
const editError = ref<string | null>(null)

const editForm = reactive({
  name: '',
  description: '',
  accent: 'ember' as ProjectAccent,
  status: 'draft' as ProjectStatus,
  tags: '',
})

const project = computed<ProjectSnapshot | null>(() =>
  projectsStore.current?.id === projectId.value ? projectsStore.current : null,
)

const validTabs: ProjectTab[] = ['source', 'requirements', 'prototype', 'flows', 'delivery']

const accentOptions = [
  { label: '余烬橙', value: 'ember' },
  { label: '苔藓绿', value: 'moss' },
  { label: '墨黑', value: 'ink' },
]

const statusOptions = Object.entries(PROJECT_STATUS_LABELS).map(([value, label]) => ({
  label,
  value,
}))

const headerStats = computed(() => {
  if (!project.value) return []
  return [
    { label: '原始文档', value: project.value.sourceDocuments.length, icon: FileCode2 },
    { label: '结构化需求', value: countRequirements(project.value.requirements), icon: FileCode2 },
    { label: '原型页面', value: project.value.pages.length, icon: Layers3 },
    { label: '区域标注', value: project.value.annotations.length, icon: MoreHorizontal },
  ]
})

function resolveInitialTab(snapshot: ProjectSnapshot): ProjectTab {
  const queryTab = typeof route.query.tab === 'string' ? route.query.tab : ''
  if (validTabs.includes(queryTab as ProjectTab)) return queryTab as ProjectTab
  if (snapshot.pages.length > 0) return 'prototype'
  if (countRequirements(snapshot.requirements) > 0) return 'requirements'
  return 'source'
}

async function loadProject() {
  loading.value = true
  loadError.value = null
  try {
    const snapshot = await projectsStore.fetchProject(projectId.value)
    if (!tabInitialized.value) {
      activeTab.value = resolveInitialTab(snapshot)
      tabInitialized.value = true
    }
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '项目加载失败'
  } finally {
    loading.value = false
  }
}

function selectTab(tab: ProjectTab) {
  activeTab.value = tab
  router.replace({ query: { ...route.query, tab } })
}

function openEditor(pageId?: string) {
  navigateTo({
    path: `/projects/${projectId.value}/editor`,
    query: pageId ? { page: pageId } : undefined,
  })
}

function openEditModal() {
  if (!project.value) return
  editForm.name = project.value.name
  editForm.description = project.value.description
  editForm.accent = project.value.accent
  editForm.status = project.value.status
  editForm.tags = project.value.tags.join(', ')
  editError.value = null
  showEditModal.value = true
}

async function saveProjectEdit() {
  if (!project.value) return
  if (!editForm.name.trim()) {
    editError.value = '项目名称不能为空'
    return
  }
  savingEdit.value = true
  editError.value = null
  try {
    const next: ProjectSnapshot = {
      ...structuredClone(project.value),
      name: editForm.name.trim(),
      description: editForm.description.trim(),
      accent: editForm.accent,
      status: editForm.status,
      tags: editForm.tags
        .split(/[,，]/)
        .map((tag) => tag.trim())
        .filter(Boolean)
        .slice(0, 12),
    }
    await projectsStore.saveCurrent(next)
    showEditModal.value = false
    message.success('项目信息已更新')
  } catch (error) {
    editError.value = error instanceof Error ? error.message : '项目保存失败'
  } finally {
    savingEdit.value = false
  }
}

function confirmDeleteProject() {
  if (!project.value) return
  dialog.warning({
    title: `删除项目「${project.value.name}」？`,
    content: '项目下所有原始文档、结构化需求、原型页面、标注和历史版本都会被删除，且无法恢复。',
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await projectsStore.deleteProject(projectId.value)
        message.success('项目已删除')
        await navigateTo('/')
      } catch (error) {
        message.error(error instanceof Error ? error.message : '删除项目失败')
      }
    },
  })
}

watch(
  () => route.query.tab,
  (tab) => {
    if (typeof tab === 'string' && validTabs.includes(tab as ProjectTab)) {
      activeTab.value = tab as ProjectTab
    }
  },
)

onMounted(loadProject)
</script>

<template>
  <div class="project-page page-shell">
    <template v-if="loading">
      <div class="project-loading">
        <div class="skeleton" style="width: 180px; height: 14px" />
        <div class="skeleton" style="width: 380px; height: 38px; margin-top: 18px" />
        <div class="skeleton" style="width: 560px; height: 14px; margin-top: 12px" />
        <div class="project-loading-pipeline skeleton" />
        <div class="project-loading-card skeleton" />
      </div>
    </template>

    <div v-else-if="loadError || !project" class="card empty-state project-error">
      <span class="empty-state-icon"><RefreshCw :size="22" /></span>
      <h3>无法加载项目</h3>
      <p>{{ loadError || '项目不存在或无权访问' }}</p>
      <div class="project-error-actions">
        <NuxtLink to="/" class="action-button">
          <ArrowLeft :size="15" />
          返回项目列表
        </NuxtLink>
        <button type="button" class="action-button action-button-primary" @click="loadProject">
          <RefreshCw :size="14" />
          重试
        </button>
      </div>
    </div>

    <template v-else>
      <nav class="project-breadcrumb" aria-label="面包屑">
        <NuxtLink to="/">项目工作台</NuxtLink>
        <span>/</span>
        <span>{{ project.name }}</span>
      </nav>

      <header class="project-header">
        <div class="project-header-main">
          <div class="project-title-line">
            <h1>{{ project.name }}</h1>
            <span class="pill" :class="project.status === 'prototype_ready' || project.status === 'review' ? 'pill-good' : project.status === 'analyzed' ? 'pill-warn' : 'pill-neutral'">
              {{ PROJECT_STATUS_LABELS[project.status] }}
            </span>
          </div>
          <p>{{ project.description || '尚未填写项目说明。' }}</p>
          <div class="project-meta-line">
            <span v-for="tag in project.tags" :key="tag" class="project-tag">{{ tag }}</span>
            <span class="meta-item"><CalendarClock :size="12" />{{ formatRelativeTime(project.lastEditedAt) }}修改</span>
            <span class="meta-item">v{{ project.versions[0]?.number || 0 }}</span>
          </div>
        </div>

        <div class="project-header-actions">
          <button type="button" class="action-button" @click="openEditModal">
            <Edit3 :size="14" />
            编辑项目
          </button>
          <button type="button" class="icon-button project-delete-button" title="删除项目" aria-label="删除项目" @click="confirmDeleteProject">
            <Trash2 :size="15" />
          </button>
          <button
            v-if="project.pages.length > 0"
            type="button"
            class="action-button action-button-primary open-editor-button"
            @click="openEditor()"
          >
            <PanelsTopLeft :size="15" />
            打开原型编辑器
            <ArrowRight :size="14" />
          </button>
          <button
            v-else
            type="button"
            class="action-button action-button-accent open-editor-button"
            @click="selectTab(project.sourceDocuments.length > 0 ? 'requirements' : 'source')"
          >
            {{ project.sourceDocuments.length > 0 ? '查看结构化需求' : '导入 HTML 需求' }}
            <ArrowRight :size="14" />
          </button>
        </div>
      </header>

      <div class="project-stat-strip">
        <div v-for="item in headerStats" :key="item.label" class="project-stat">
          <component :is="item.icon" :size="15" />
          <strong class="mono">{{ item.value }}</strong>
          <span>{{ item.label }}</span>
        </div>
      </div>

      <ProjectPipeline :project="project" :active-tab="activeTab" @select-tab="selectTab" @open-editor="openEditor()" />

      <Transition name="fade-slide" mode="out-in">
        <SourceImportPanel v-if="activeTab === 'source'" key="source" :project="project" />
        <RequirementCatalog v-else-if="activeTab === 'requirements'" key="requirements" :project="project" @go-source="selectTab('source')" />
        <PrototypePageGrid
          v-else-if="activeTab === 'prototype'"
          key="prototype"
          :project="project"
          @open-editor="openEditor"
          @open-flows="selectTab('flows')"
          @go-source="selectTab('source')"
        />
        <FlowBoard
          v-else-if="activeTab === 'flows'"
          key="flows"
          :project="project"
          @open-page="openEditor"
          @open-prototype="selectTab('prototype')"
        />
        <DeliveryPanel v-else key="delivery" :project="project" />
      </Transition>

      <n-modal v-model:show="showEditModal" :mask-closable="!savingEdit">
        <div class="project-edit-modal">
          <div class="edit-modal-head">
            <span class="eyebrow">Project settings</span>
            <h2>编辑项目信息</h2>
            <p>项目名称、状态和标签会同步显示在工作台与导出文件中。</p>
          </div>
          <div class="project-edit-form">
            <label>
              <span class="field-label">项目名称</span>
              <n-input v-model:value="editForm.name" size="large" maxlength="80" show-count />
            </label>
            <label>
              <span class="field-label">项目说明</span>
              <n-input
                v-model:value="editForm.description"
                type="textarea"
                :autosize="{ minRows: 3, maxRows: 6 }"
                maxlength="400"
              />
            </label>
            <div class="project-edit-row">
              <label>
                <span class="field-label">项目状态</span>
                <n-select v-model:value="editForm.status" size="large" :options="statusOptions" />
              </label>
              <label>
                <span class="field-label">强调色</span>
                <n-select v-model:value="editForm.accent" size="large" :options="accentOptions" />
              </label>
            </div>
            <label>
              <span class="field-label">标签（逗号分隔）</span>
              <n-input v-model:value="editForm.tags" size="large" placeholder="需求评审, 订单, V1" />
            </label>
            <p v-if="editError" class="project-edit-error">{{ editError }}</p>
          </div>
          <div class="project-edit-actions">
            <button type="button" class="action-button" :disabled="savingEdit" @click="showEditModal = false">取消</button>
            <button type="button" class="action-button action-button-primary" :disabled="savingEdit" @click="saveProjectEdit">
              {{ savingEdit ? '保存中…' : '保存项目' }}
            </button>
          </div>
        </div>
      </n-modal>
    </template>
  </div>
</template>

<style scoped>
.project-page {
  padding-top: 20px;
}

.project-breadcrumb {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-bottom: 14px;
  color: var(--ink-400);
  font-size: 10px;
}

.project-breadcrumb a:hover {
  color: var(--accent-600);
}

.project-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  margin-bottom: 18px;
}

.project-header-main {
  min-width: 0;
}

.project-title-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.project-title-line h1 {
  font-size: clamp(28px, 3vw, 40px);
  line-height: 1.08;
  letter-spacing: -0.04em;
  font-weight: 770;
}

.project-header-main > p {
  max-width: 68ch;
  margin-top: 8px;
  color: var(--ink-500);
  font-size: 13px;
  line-height: 1.55;
}

.project-meta-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 11px;
}

.project-tag {
  padding: 3px 7px;
  border-radius: 5px;
  background: var(--ink-100);
  color: var(--ink-600);
  font-size: 9px;
  font-weight: 650;
}

.meta-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: 5px;
  color: var(--ink-400);
  font-size: 9px;
}

.project-header-actions {
  display: flex;
  align-items: center;
  gap: 7px;
  flex: none;
}

.open-editor-button {
  min-height: 38px;
}

.project-delete-button:hover {
  border-color: #efc8c2;
  background: var(--danger-100);
  color: var(--danger-700);
}

.project-stat-strip {
  display: flex;
  gap: 8px;
  margin-bottom: 14px;
  overflow-x: auto;
}

.project-stat {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 128px;
  flex: 1;
  padding: 9px 11px;
  border: 1px solid var(--ink-100);
  border-radius: 9px;
  background: var(--surface);
  color: var(--ink-400);
}

.project-stat svg {
  color: var(--ink-400);
}

.project-stat strong {
  color: var(--ink-900);
  font-size: 14px;
}

.project-stat span {
  font-size: 9px;
}

.project-loading {
  padding-top: 20px;
}

.project-loading-pipeline {
  height: 58px;
  margin-top: 28px;
  border-radius: 13px;
}

.project-loading-card {
  height: 420px;
  margin-top: 18px;
  border-radius: 14px;
}

.project-error {
  min-height: 440px;
}

.project-error-actions {
  display: flex;
  gap: 8px;
  margin-top: 16px;
}

.project-edit-modal {
  width: min(590px, calc(100vw - 28px));
  padding: 26px;
  border-radius: 16px;
  background: var(--surface);
  box-shadow: var(--shadow-lg);
}

.edit-modal-head h2 {
  margin-top: 7px;
  font-size: 21px;
  letter-spacing: -0.025em;
}

.edit-modal-head p {
  margin-top: 5px;
  color: var(--ink-500);
  font-size: 11px;
}

.project-edit-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-top: 20px;
}

.project-edit-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.project-edit-error {
  padding: 8px 10px;
  border-radius: 7px;
  background: var(--danger-100);
  color: var(--danger-700);
  font-size: 10px;
}

.project-edit-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 20px;
}

@media (max-width: 1050px) {
  .project-header {
    align-items: flex-start;
    flex-direction: column;
  }

  .project-header-actions {
    flex-wrap: wrap;
  }
}

@media (max-width: 640px) {
  .project-edit-row {
    grid-template-columns: 1fr;
  }

  .project-header-actions {
    width: 100%;
  }

  .open-editor-button {
    flex: 1;
  }
}
</style>
