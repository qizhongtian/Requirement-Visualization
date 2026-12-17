<script setup lang="ts">
import { NInput, NModal, NSelect, useDialog, useMessage } from 'naive-ui'
import {
  ArrowRight,
  Clock3,
  FileCode2,
  FolderOpen,
  Layers3,
  MessageSquareText,
  PanelsTopLeft,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-vue-next'
import type { ProjectAccent, ProjectSummary } from '#shared/types/studio'
import { formatRelativeTime, PROJECT_STATUS_LABELS } from '#shared/utils/studio'
import { useProjectsStore } from '~/stores/projects'

const projectsStore = useProjectsStore()
const message = useMessage()
const dialog = useDialog()

const loading = ref(true)
const searchQuery = ref('')
const statusFilter = ref<'all' | ProjectSummary['status']>('all')
const showCreateModal = ref(false)
const creating = ref(false)

const form = reactive({
  name: '',
  description: '',
  accent: 'ember' as ProjectAccent,
  tags: '',
})

const accentOptions = [
  { label: '余烬橙', value: 'ember' },
  { label: '苔藓绿', value: 'moss' },
  { label: '墨黑', value: 'ink' },
]

const statusFilters: Array<{ label: string; value: 'all' | ProjectSummary['status'] }> = [
  { label: '全部', value: 'all' },
  { label: '原型就绪', value: 'prototype_ready' },
  { label: '已解析', value: 'analyzed' },
  { label: '草稿', value: 'draft' },
]

const filteredProjects = computed(() => {
  const query = searchQuery.value.trim().toLowerCase()
  return projectsStore.projects.filter((project) => {
    const matchesQuery =
      !query ||
      project.name.toLowerCase().includes(query) ||
      project.description.toLowerCase().includes(query) ||
      project.tags.some((tag) => tag.toLowerCase().includes(query))
    const matchesStatus = statusFilter.value === 'all' || project.status === statusFilter.value
    return matchesQuery && matchesStatus
  })
})

const totals = computed(() => {
  const list = projectsStore.projects
  return {
    projects: list.length,
    pages: list.reduce((sum, project) => sum + project.pageCount, 0),
    annotations: list.reduce((sum, project) => sum + project.annotationCount, 0),
    ready: list.filter((project) => project.status === 'prototype_ready' || project.status === 'review').length,
  }
})

const pipelineSteps = computed(() => [
  { label: '导入原始 HTML', done: totals.value.projects > 0, detail: '隔离预览并保留原文' },
  { label: 'AI 结构化提炼', done: projectsStore.projects.some((item) => item.requirementCount > 0), detail: '每条需求带来源证据' },
  { label: '生成可交互原型', done: totals.value.pages > 0, detail: 'JSON 驱动 Vue 组件' },
  { label: '标注并交付', done: totals.value.annotations > 0, detail: '支持导出 HTML / PDF / JSON' },
])

const accentClass = (accent: ProjectAccent) => `accent-${accent}`

function projectStatusTone(status: ProjectSummary['status']) {
  if (status === 'prototype_ready' || status === 'review') return 'pill-good'
  if (status === 'analyzed') return 'pill-warn'
  if (status === 'imported') return 'pill-violet'
  return 'pill-neutral'
}

async function loadProjects() {
  loading.value = true
  try {
    await projectsStore.fetchProjects()
  } catch (error) {
    message.error(error instanceof Error ? error.message : '项目列表加载失败')
  } finally {
    loading.value = false
  }
}

function openCreateModal() {
  form.name = ''
  form.description = ''
  form.accent = 'ember'
  form.tags = ''
  showCreateModal.value = true
}

async function createProject() {
  if (!form.name.trim()) {
    message.warning('请填写项目名称')
    return
  }
  creating.value = true
  try {
    const tags = form.tags
      .split(/[,，]/)
      .map((tag) => tag.trim())
      .filter(Boolean)
      .slice(0, 8)
    const created = await projectsStore.createProject({
      name: form.name.trim(),
      description: form.description.trim(),
      accent: form.accent,
      tags,
    })
    showCreateModal.value = false
    message.success('项目已创建')
    await navigateTo(`/projects/${created.id}`)
  } catch (error) {
    message.error(error instanceof Error ? error.message : '创建项目失败')
  } finally {
    creating.value = false
  }
}

function confirmDelete(project: ProjectSummary) {
  dialog.warning({
    title: `删除「${project.name}」？`,
    content: '项目下的原始需求、原型页面、标注和历史版本都会被删除，此操作不可恢复。',
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await projectsStore.deleteProject(project.id)
        message.success('项目已删除')
      } catch (error) {
        message.error(error instanceof Error ? error.message : '删除失败')
      }
    },
  })
}

onMounted(loadProjects)
</script>

<template>
  <div class="page-shell dashboard-page">
    <header class="page-heading dashboard-heading">
      <div>
        <span class="eyebrow"><Sparkles :size="13" /> AI requirement workspace</span>
        <h1>把需求变成可以点击评审的原型。</h1>
        <p>统一管理 HTML 需求、结构化需求、交互页面、区域标注和交付版本。所有修改都会写入项目持久化存储。</p>
      </div>
      <button type="button" class="action-button action-button-accent create-button" @click="openCreateModal">
        <Plus :size="16" :stroke-width="2.2" />
        新建项目
      </button>
    </header>

    <section class="overview-band" aria-label="工作区概览">
      <div class="overview-primary">
        <span class="overview-label">活跃项目</span>
        <strong class="mono">{{ totals.projects }}</strong>
        <span class="overview-context">{{ totals.ready }} 个已进入原型或评审阶段</span>
      </div>
      <div class="overview-cell">
        <Layers3 :size="18" />
        <div>
          <strong class="mono">{{ totals.pages }}</strong>
          <span>原型页面</span>
        </div>
      </div>
      <div class="overview-cell">
        <MessageSquareText :size="18" />
        <div>
          <strong class="mono">{{ totals.annotations }}</strong>
          <span>关键区域标注</span>
        </div>
      </div>
      <div class="overview-flow">
        <div class="flow-mini-head">
          <span>闭环进度</span>
          <strong class="mono">{{ pipelineSteps.filter((item) => item.done).length }}/{{ pipelineSteps.length }}</strong>
        </div>
        <div class="flow-mini-track">
          <span
            v-for="step in pipelineSteps"
            :key="step.label"
            class="flow-mini-segment"
            :class="{ 'is-done': step.done }"
            :title="step.label"
          />
        </div>
      </div>
    </section>

    <div class="dashboard-grid">
      <section class="projects-section">
        <div class="section-toolbar">
          <div>
            <h2>最近项目</h2>
            <span>按最近修改时间排序</span>
          </div>
          <div class="toolbar-controls">
            <label class="search-box">
              <Search :size="15" />
              <input v-model="searchQuery" type="search" placeholder="搜索项目或标签" aria-label="搜索项目" />
            </label>
            <div class="filter-tabs" role="tablist" aria-label="按状态筛选">
              <button
                v-for="filter in statusFilters"
                :key="filter.value"
                type="button"
                class="filter-tab"
                :class="{ 'is-active': statusFilter === filter.value }"
                @click="statusFilter = filter.value"
              >
                {{ filter.label }}
              </button>
            </div>
          </div>
        </div>

        <div v-if="loading" class="projects-grid">
          <div v-for="index in 3" :key="index" class="project-card project-skeleton">
            <div class="skeleton" style="width: 48px; height: 48px; border-radius: 13px" />
            <div class="skeleton" style="width: 52%; height: 18px; margin-top: 18px" />
            <div class="skeleton" style="width: 88%; height: 13px; margin-top: 10px" />
            <div class="skeleton" style="width: 64%; height: 13px; margin-top: 7px" />
          </div>
        </div>

        <div v-else-if="filteredProjects.length === 0" class="card empty-state projects-empty">
          <span class="empty-state-icon"><FolderOpen :size="22" /></span>
          <h3>{{ projectsStore.projects.length === 0 ? '还没有项目' : '没有匹配的项目' }}</h3>
          <p>{{ projectsStore.projects.length === 0 ? '创建项目并导入第一份 HTML 需求文档，开始生成可视化原型。' : '尝试更换关键词或状态筛选。' }}</p>
          <button v-if="projectsStore.projects.length === 0" type="button" class="action-button action-button-primary" @click="openCreateModal">
            <Plus :size="15" />
            创建第一个项目
          </button>
        </div>

        <div v-else class="projects-grid">
          <article v-for="project in filteredProjects" :key="project.id" class="project-card" :class="accentClass(project.accent)">
            <div class="project-card-head">
              <div class="project-monogram">{{ project.name.slice(0, 1) }}</div>
              <div class="project-card-actions">
                <span class="pill" :class="projectStatusTone(project.status)">{{ PROJECT_STATUS_LABELS[project.status] }}</span>
                <button type="button" class="icon-button project-delete" title="删除项目" aria-label="删除项目" @click="confirmDelete(project)">
                  <Trash2 :size="15" />
                </button>
              </div>
            </div>

            <div class="project-card-body">
              <h3>{{ project.name }}</h3>
              <p>{{ project.description || '尚未填写项目说明。' }}</p>
              <div class="project-tags">
                <span v-for="tag in project.tags.slice(0, 3)" :key="tag" class="project-tag">{{ tag }}</span>
              </div>
            </div>

            <div class="project-stats">
              <span><FileCode2 :size="13" />{{ project.documentCount }} 份需求</span>
              <span><Layers3 :size="13" />{{ project.pageCount }} 个页面</span>
              <span><MessageSquareText :size="13" />{{ project.annotationCount }} 条标注</span>
            </div>

            <div class="project-card-foot">
              <span class="project-updated"><Clock3 :size="13" />{{ formatRelativeTime(project.lastEditedAt) }}修改</span>
              <div class="project-links">
                <NuxtLink :to="`/projects/${project.id}/editor`" class="project-open-icon" title="打开编辑器" aria-label="打开原型编辑器">
                  <PanelsTopLeft :size="15" />
                </NuxtLink>
                <NuxtLink :to="`/projects/${project.id}`" class="project-open-link">
                  进入项目
                  <ArrowRight :size="14" />
                </NuxtLink>
              </div>
            </div>
          </article>
        </div>
      </section>

      <aside class="dashboard-aside">
        <section class="card pipeline-card">
          <div class="aside-card-head">
            <div>
              <span class="eyebrow">Delivery loop</span>
              <h2>业务闭环</h2>
            </div>
          </div>
          <ol class="pipeline-list">
            <li v-for="(step, index) in pipelineSteps" :key="step.label" class="pipeline-item" :class="{ 'is-done': step.done }">
              <span class="pipeline-index mono">{{ String(index + 1).padStart(2, '0') }}</span>
              <span class="pipeline-content">
                <strong>{{ step.label }}</strong>
                <small>{{ step.detail }}</small>
              </span>
            </li>
          </ol>
        </section>

        <section class="aside-quick-card">
          <span class="quick-icon"><Sparkles :size="18" /></span>
          <h2>从一份 HTML 开始</h2>
          <p>上传或粘贴需求文档后，平台会保留原始内容、提取结构化需求并生成可点击的原型页面。</p>
          <button type="button" class="action-button action-button-primary" @click="openCreateModal">
            <Plus :size="15" />
            创建项目
          </button>
        </section>
      </aside>
    </div>

    <n-modal v-model:show="showCreateModal" :mask-closable="!creating">
      <div class="create-modal">
        <div class="create-modal-head">
          <span class="eyebrow">New project</span>
          <h2>创建原型项目</h2>
          <p>先建立项目容器，随后导入原始 HTML 需求文档。</p>
        </div>
        <form class="create-form" @submit.prevent="createProject">
          <label>
            <span class="field-label">项目名称</span>
            <n-input v-model:value="form.name" size="large" placeholder="例如：售后工单管理后台" maxlength="80" show-count />
          </label>
          <label>
            <span class="field-label">项目说明</span>
            <n-input
              v-model:value="form.description"
              type="textarea"
              placeholder="说明需求来源、目标用户或本次原型评审范围"
              :autosize="{ minRows: 3, maxRows: 5 }"
              maxlength="400"
            />
          </label>
          <div class="create-form-row">
            <label>
              <span class="field-label">项目强调色</span>
              <n-select v-model:value="form.accent" :options="accentOptions" size="large" />
            </label>
            <label>
              <span class="field-label">标签（逗号分隔）</span>
              <n-input v-model:value="form.tags" size="large" placeholder="订单, 后台, V1" />
            </label>
          </div>
          <div class="create-modal-actions">
            <button type="button" class="action-button" :disabled="creating" @click="showCreateModal = false">取消</button>
            <button type="submit" class="action-button action-button-accent" :disabled="creating">
              <Plus :size="15" />
              {{ creating ? '正在创建…' : '创建并进入项目' }}
            </button>
          </div>
        </form>
      </div>
    </n-modal>
  </div>
</template>

<style scoped>
.dashboard-heading {
  margin-bottom: 28px;
}

.dashboard-heading h1 {
  max-width: 15ch;
  margin-top: 10px;
}

.create-button {
  min-height: 40px;
  padding: 0 16px;
}

.overview-band {
  display: grid;
  grid-template-columns: 1.2fr 0.8fr 0.8fr 1.1fr;
  align-items: stretch;
  margin-bottom: 30px;
  border: 1px solid var(--ink-100);
  border-radius: var(--radius-lg);
  background: var(--surface);
  box-shadow: var(--shadow-xs);
  overflow: hidden;
}

.overview-primary {
  padding: 18px 20px;
  background: var(--surface-warm);
  border-right: 1px solid var(--ink-100);
}

.overview-label,
.overview-context {
  display: block;
}

.overview-label {
  color: var(--ink-500);
  font-size: 11px;
  font-weight: 650;
}

.overview-primary strong {
  display: block;
  margin: 2px 0 4px;
  font-size: 30px;
  line-height: 1.1;
  letter-spacing: -0.04em;
}

.overview-context {
  color: var(--ink-500);
  font-size: 10px;
}

.overview-cell {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 18px;
  border-right: 1px solid var(--ink-100);
}

.overview-cell > svg {
  color: var(--ink-400);
}

.overview-cell strong,
.overview-cell span {
  display: block;
}

.overview-cell strong {
  font-size: 20px;
  line-height: 1.1;
}

.overview-cell span {
  margin-top: 4px;
  color: var(--ink-500);
  font-size: 10px;
}

.overview-flow {
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 18px 20px;
}

.flow-mini-head {
  display: flex;
  justify-content: space-between;
  color: var(--ink-500);
  font-size: 10px;
  font-weight: 600;
}

.flow-mini-head strong {
  color: var(--ink-800);
}

.flow-mini-track {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 5px;
  margin-top: 9px;
}

.flow-mini-segment {
  height: 6px;
  border-radius: 99px;
  background: var(--ink-100);
}

.flow-mini-segment.is-done {
  background: var(--accent-500);
}

.dashboard-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 280px;
  gap: 24px;
  align-items: start;
}

.section-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  margin-bottom: 14px;
}

.section-toolbar h2 {
  font-size: 16px;
  font-weight: 750;
  letter-spacing: -0.015em;
}

.section-toolbar > div:first-child span {
  display: block;
  margin-top: 2px;
  color: var(--ink-500);
  font-size: 11px;
}

.toolbar-controls {
  display: flex;
  align-items: center;
  gap: 10px;
}

.search-box {
  display: flex;
  align-items: center;
  gap: 7px;
  width: 190px;
  height: 34px;
  padding: 0 10px;
  border: 1px solid var(--ink-100);
  border-radius: 8px;
  background: var(--surface);
  color: var(--ink-400);
}

.search-box:focus-within {
  border-color: var(--accent-400);
  box-shadow: 0 0 0 3px rgba(214, 75, 42, 0.09);
}

.search-box input {
  width: 100%;
  border: 0;
  background: transparent;
  color: var(--ink-900);
  font-size: 12px;
  outline: none;
}

.filter-tabs {
  display: flex;
  gap: 3px;
  padding: 3px;
  border: 1px solid var(--ink-100);
  border-radius: 8px;
  background: var(--surface-warm);
}

.filter-tab {
  height: 26px;
  padding: 0 9px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--ink-500);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}

.filter-tab.is-active {
  background: var(--surface);
  color: var(--ink-900);
  box-shadow: var(--shadow-xs);
}

.projects-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.project-card {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 248px;
  padding: 18px;
  border: 1px solid var(--ink-100);
  border-radius: var(--radius-lg);
  background: var(--surface);
  box-shadow: var(--shadow-xs);
  overflow: hidden;
  transition: transform 160ms ease, box-shadow 160ms ease, border-color 160ms ease;
}

.project-card::before {
  content: '';
  position: absolute;
  inset: 0 auto 0 0;
  width: 3px;
  background: var(--accent-500);
  opacity: 0;
  transition: opacity 160ms ease;
}

.project-card:hover {
  transform: translateY(-2px);
  border-color: var(--ink-200);
  box-shadow: var(--shadow-md);
}

.project-card:hover::before {
  opacity: 1;
}

.project-card.accent-moss::before { background: var(--moss-600); }
.project-card.accent-ink::before { background: var(--ink-800); }

.project-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.project-monogram {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 11px;
  background: var(--ink-50);
  color: var(--ink-800);
  font-size: 15px;
  font-weight: 800;
}

.accent-ember .project-monogram { background: var(--accent-50); color: var(--accent-700); }
.accent-moss .project-monogram { background: var(--moss-100); color: var(--moss-600); }
.accent-ink .project-monogram { background: var(--ink-100); color: var(--ink-900); }

.project-card-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.project-delete {
  width: 28px;
  height: 28px;
  border-color: transparent;
  color: var(--ink-400);
}

.project-delete:hover {
  color: var(--danger-700);
  background: var(--danger-100);
  border-color: transparent;
}

.project-card-body {
  margin-top: 16px;
}

.project-card-body h3 {
  font-size: 17px;
  font-weight: 750;
  letter-spacing: -0.02em;
}

.project-card-body p {
  display: -webkit-box;
  min-height: 40px;
  margin-top: 6px;
  overflow: hidden;
  color: var(--ink-500);
  font-size: 12px;
  line-height: 1.55;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.project-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 13px;
}

.project-tag {
  padding: 3px 7px;
  border-radius: 5px;
  background: var(--ink-50);
  color: var(--ink-600);
  font-size: 10px;
  font-weight: 600;
}

.project-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  margin-top: auto;
  padding: 16px 0 13px;
  color: var(--ink-500);
  font-size: 10px;
}

.project-stats span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.project-card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 11px;
  border-top: 1px solid var(--ink-100);
}

.project-updated {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--ink-400);
  font-size: 10px;
}

.project-links {
  display: flex;
  align-items: center;
  gap: 7px;
}

.project-open-icon {
  display: grid;
  place-items: center;
  width: 29px;
  height: 29px;
  border: 1px solid var(--ink-100);
  border-radius: 7px;
  color: var(--ink-500);
}

.project-open-icon:hover {
  background: var(--ink-50);
  color: var(--ink-900);
}

.project-open-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--ink-900);
  font-size: 11px;
  font-weight: 700;
}

.project-open-link:hover {
  color: var(--accent-600);
}

.project-skeleton {
  pointer-events: none;
}

.projects-empty {
  min-height: 310px;
  border: 1px dashed var(--ink-200);
  background: var(--surface-warm);
}

.projects-empty .action-button {
  margin-top: 16px;
}

.dashboard-aside {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.pipeline-card {
  padding: 18px;
}

.aside-card-head h2 {
  margin-top: 5px;
  font-size: 16px;
  letter-spacing: -0.02em;
}

.pipeline-list {
  display: flex;
  flex-direction: column;
  gap: 0;
  margin-top: 16px;
}

.pipeline-item {
  display: flex;
  gap: 10px;
  padding: 11px 0;
  border-top: 1px solid var(--ink-100);
}

.pipeline-index {
  color: var(--ink-400);
  font-size: 10px;
  padding-top: 2px;
}

.pipeline-item.is-done .pipeline-index {
  color: var(--accent-600);
}

.pipeline-content strong,
.pipeline-content small {
  display: block;
}

.pipeline-content strong {
  color: var(--ink-700);
  font-size: 12px;
  font-weight: 650;
}

.pipeline-item.is-done .pipeline-content strong {
  color: var(--ink-950);
}

.pipeline-content small {
  margin-top: 2px;
  color: var(--ink-400);
  font-size: 10px;
}

.aside-quick-card {
  padding: 20px;
  border-radius: var(--radius-lg);
  background: var(--ink-950);
  color: #fff;
  box-shadow: var(--shadow-md);
}

.quick-icon {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: var(--accent-500);
  color: #fff;
}

.aside-quick-card h2 {
  margin-top: 16px;
  font-size: 17px;
  letter-spacing: -0.02em;
}

.aside-quick-card p {
  margin-top: 7px;
  color: #beb9af;
  font-size: 11px;
  line-height: 1.6;
}

.aside-quick-card .action-button {
  width: 100%;
  margin-top: 16px;
  border-color: #fff;
  background: #fff;
  color: var(--ink-950);
}

.create-modal {
  width: min(560px, calc(100vw - 28px));
  padding: 26px;
  border-radius: 16px;
  background: var(--surface);
  box-shadow: var(--shadow-lg);
}

.create-modal h2 {
  margin-top: 7px;
  font-size: 22px;
  letter-spacing: -0.025em;
}

.create-modal-head p {
  margin-top: 6px;
  color: var(--ink-500);
  font-size: 12px;
}

.create-form {
  display: flex;
  flex-direction: column;
  gap: 15px;
  margin-top: 22px;
}

.create-form-row {
  display: grid;
  grid-template-columns: 0.7fr 1.3fr;
  gap: 12px;
}

.create-modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 9px;
  margin-top: 6px;
}

@media (max-width: 1180px) {
  .overview-band {
    grid-template-columns: 1fr 1fr 1fr;
  }

  .overview-flow {
    grid-column: 1 / -1;
    border-top: 1px solid var(--ink-100);
  }

  .dashboard-grid {
    grid-template-columns: 1fr;
  }

  .dashboard-aside {
    display: grid;
    grid-template-columns: 1fr 1fr;
  }
}

@media (max-width: 760px) {
  .overview-band {
    grid-template-columns: 1fr;
  }

  .overview-primary,
  .overview-cell {
    border-right: 0;
    border-bottom: 1px solid var(--ink-100);
  }

  .overview-flow {
    border-top: 0;
  }

  .section-toolbar {
    align-items: flex-start;
    flex-direction: column;
  }

  .toolbar-controls {
    width: 100%;
    flex-direction: column;
    align-items: stretch;
  }

  .search-box {
    width: 100%;
  }

  .filter-tabs {
    overflow: auto;
  }

  .projects-grid,
  .dashboard-aside {
    grid-template-columns: 1fr;
  }

  .create-form-row {
    grid-template-columns: 1fr;
  }
}
</style>
