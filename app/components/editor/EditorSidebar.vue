<script setup lang="ts">
import { NInput, NModal, useDialog, useMessage } from 'naive-ui'
import {
  CheckCircle2,
  Eye,
  EyeOff,
  FilePlus2,
  Files,
  ListTree,
  MapPin,
  Plus,
  Search,
  Trash2,
  TriangleAlert,
} from 'lucide-vue-next'
import type { AnnotationType, FlattenedRequirement, RequirementKind } from '#shared/types/studio'
import {
  ANNOTATION_TYPE_LABELS,
  ELEMENT_TYPE_LABELS,
  flattenRequirements,
  REQUIREMENT_KIND_LABELS,
} from '#shared/utils/studio'
import { useEditorStore } from '~/stores/editor'

const emit = defineEmits<{
  'focus-annotation': [annotationId: string]
}>()

const editor = useEditorStore()
const dialog = useDialog()
const message = useMessage()

const activeTab = ref<'pages' | 'requirements' | 'annotations'>('pages')
const requirementSearch = ref('')
const requirementKind = ref<'all' | RequirementKind>('all')
const showAddPage = ref(false)
const newPageName = ref('')

const flatRequirements = computed(() => flattenRequirements(editor.project?.requirements))
const modules = computed(() => editor.project?.requirements.collections.modules ?? [])

const filteredRequirements = computed(() => {
  const query = requirementSearch.value.trim().toLowerCase()
  return flatRequirements.value.filter((item) => {
    const matchesKind = requirementKind.value === 'all' || item.kind === requirementKind.value
    const matchesQuery =
      !query ||
      item.title.toLowerCase().includes(query) ||
      item.description.toLowerCase().includes(query) ||
      item.evidence.some((e) => e.quote.toLowerCase().includes(query))
    return matchesKind && matchesQuery
  })
})

const requirementKinds = computed<Array<{ value: 'all' | RequirementKind; label: string }>>(() => [
  { value: 'all', label: '全部' },
  ...Object.entries(REQUIREMENT_KIND_LABELS).map(([value, label]) => ({
    value: value as RequirementKind,
    label,
  })),
])

const sortedPages = computed(() =>
  [...editor.pages].sort((a, b) => a.sortOrder - b.sortOrder),
)

function modulePageCount(moduleRef?: string) {
  if (!moduleRef) return 0
  return editor.pages.filter((page) => page.moduleId === moduleRef).length
}

function moduleRequirementCount(moduleRef: string) {
  return flatRequirements.value.filter((item) => item.moduleRef === moduleRef).length
}

function pageAnnotationCount(pageId: string) {
  return editor.project?.annotations.filter((item) => item.pageId === pageId).length ?? 0
}

function requirementPillClass(kind: RequirementKind) {
  const map: Record<RequirementKind, string> = {
    module: 'pill-accent',
    page: 'pill-violet',
    layout: 'pill-neutral',
    element: 'pill-neutral',
    table_field: 'pill-neutral',
    form_field: 'pill-neutral',
    button: 'pill-accent',
    rule: 'pill-warn',
    interaction: 'pill-good',
    navigation: 'pill-violet',
    exception: 'pill-danger',
    question: 'pill-violet',
  }
  return map[kind]
}

function annotationPillClass(type: AnnotationType) {
  const map: Record<AnnotationType, string> = {
    functionality: 'pill-accent',
    interaction: 'pill-good',
    business_rule: 'pill-warn',
    field: 'pill-neutral',
    development: 'pill-neutral',
    question: 'pill-violet',
  }
  return map[type]
}

function selectAnnotation(annotationId: string) {
  editor.selectAnnotation(annotationId)
  emit('focus-annotation', annotationId)
}

function selectRequirement(requirement: FlattenedRequirement) {
  editor.selectRequirement(requirement.id)
}

function openAddPage() {
  newPageName.value = `新页面 ${editor.pages.length + 1}`
  showAddPage.value = true
}

function addPage() {
  const name = newPageName.value.trim()
  if (!name) {
    message.warning('请输入页面名称')
    return
  }
  editor.addPage(name)
  showAddPage.value = false
  activeTab.value = 'pages'
  message.success('页面已创建')
}

function confirmDeletePage(pageId: string, name: string) {
  if (editor.pages.length <= 1) {
    message.warning('至少保留一个原型页面')
    return
  }
  dialog.warning({
    title: `删除页面「${name}」？`,
    content: '该页面上的元素、交互和标注会一并删除。',
    positiveText: '删除页面',
    negativeText: '取消',
    onPositiveClick: () => {
      editor.deletePage(pageId)
      message.success('页面已删除')
    },
  })
}
</script>

<template>
  <aside class="editor-sidebar">
    <div class="sidebar-tabs" role="tablist" aria-label="左侧面板">
      <button type="button" class="sidebar-tab" :class="{ 'is-active': activeTab === 'pages' }" role="tab" :aria-selected="activeTab === 'pages'" @click="activeTab = 'pages'">
        <Files :size="15" />
        页面
        <span class="tab-count mono">{{ editor.pages.length }}</span>
      </button>
      <button type="button" class="sidebar-tab" :class="{ 'is-active': activeTab === 'requirements' }" role="tab" :aria-selected="activeTab === 'requirements'" @click="activeTab = 'requirements'">
        <ListTree :size="15" />
        需求
        <span class="tab-count mono">{{ flatRequirements.length }}</span>
      </button>
      <button type="button" class="sidebar-tab" :class="{ 'is-active': activeTab === 'annotations' }" role="tab" :aria-selected="activeTab === 'annotations'" @click="activeTab = 'annotations'">
        <MapPin :size="15" />
        标注
        <span class="tab-count mono">{{ editor.pageAnnotations.length }}</span>
      </button>
    </div>

    <div class="sidebar-body">
      <!-- Pages -->
      <template v-if="activeTab === 'pages'">
        <div class="panel-section-head">
          <div>
            <strong>原型页面</strong>
            <span>点击切换画布页面</span>
          </div>
          <button type="button" class="mini-icon-btn" title="新增页面" aria-label="新增页面" @click="openAddPage">
            <Plus :size="15" />
          </button>
        </div>

        <div class="page-list">
          <div
            v-for="page in sortedPages"
            :key="page.id"
            class="page-item"
            :class="{ 'is-active': page.id === editor.activePageId }"
            role="button"
            tabindex="0"
            @click="editor.setActivePage(page.id)"
            @keydown.enter="editor.setActivePage(page.id)"
            @keydown.space.prevent="editor.setActivePage(page.id)"
          >
            <span class="page-item-indicator" />
            <div class="page-item-copy">
              <strong>{{ page.name }}</strong>
              <span>{{ page.elements.length }} 个元素 · {{ pageAnnotationCount(page.id) }} 条标注</span>
            </div>
            <button
              type="button"
              class="page-delete-btn"
              title="删除页面"
              aria-label="删除页面"
              @click.stop="confirmDeletePage(page.id, page.name)"
            >
              <Trash2 :size="13" />
            </button>
          </div>
        </div>

        <div v-if="modules.length > 0" class="sidebar-section-block">
          <div class="panel-section-head compact">
            <div>
              <strong>功能模块</strong>
              <span>{{ modules.length }} 个来自原始需求</span>
            </div>
          </div>
          <div class="module-list">
            <div v-for="module in modules" :key="module.id" class="module-item">
              <span class="module-dot" />
              <div class="module-copy">
                <strong>{{ module.title }}</strong>
                <span>{{ modulePageCount(module.moduleRef) }} 页面 · {{ moduleRequirementCount(module.moduleRef || '') }} 条需求</span>
              </div>
              <span class="module-status" :class="module.status === 'confirmed' ? 'is-confirmed' : 'is-pending'">
                <component :is="module.status === 'confirmed' ? CheckCircle2 : TriangleAlert" :size="13" />
              </span>
            </div>
          </div>
        </div>

        <div class="page-outline-block">
          <div class="panel-section-head compact">
            <div>
              <strong>当前页元素</strong>
              <span>{{ editor.activePage?.elements.length || 0 }} 个可编辑元素</span>
            </div>
          </div>
          <div v-if="editor.activePage?.elements.length" class="element-outline-list">
            <button
              v-for="element in editor.activePage?.elements.filter((item) => item.type !== 'modal' && item.type !== 'drawer' && !item.layout.hidden)"
              :key="element.id"
              type="button"
              class="element-outline-item"
              :class="{ 'is-active': editor.selectedElementId === element.id }"
              @click="editor.selectElement(element.id)"
            >
              <span class="element-type-dot" />
              <span>{{ element.name }}</span>
              <small>{{ ELEMENT_TYPE_LABELS[element.type] }}</small>
            </button>
          </div>
        </div>
      </template>

      <!-- Requirements -->
      <template v-else-if="activeTab === 'requirements'">
        <div class="requirements-tools">
          <label class="sidebar-search">
            <Search :size="14" />
            <input v-model="requirementSearch" type="search" placeholder="搜索需求或证据" aria-label="搜索需求" />
          </label>
          <select v-model="requirementKind" class="sidebar-select" aria-label="筛选需求类型">
            <option v-for="kind in requirementKinds" :key="kind.value" :value="kind.value">{{ kind.label }}</option>
          </select>
        </div>

        <div v-if="filteredRequirements.length === 0" class="sidebar-empty">
          <ListTree :size="22" />
          <strong>没有匹配的需求</strong>
          <span>先在项目页解析 HTML 需求文档。</span>
        </div>

        <div v-else class="requirement-list">
          <button
            v-for="item in filteredRequirements"
            :key="item.id"
            type="button"
            class="requirement-item"
            :class="{ 'is-active': editor.selectedRequirementId === item.id }"
            @click="selectRequirement(item)"
          >
            <div class="requirement-item-top">
              <span class="pill" :class="requirementPillClass(item.kind)">{{ item.kindLabel }}</span>
              <span class="requirement-state" :class="item.status === 'confirmed' ? 'is-confirmed' : 'is-pending'">
                <component :is="item.status === 'confirmed' ? CheckCircle2 : TriangleAlert" :size="12" />
                {{ item.status === 'confirmed' ? '已确认' : '待确认' }}
              </span>
            </div>
            <strong>{{ item.title }}</strong>
            <p>{{ item.description }}</p>
            <span v-if="item.evidence[0]" class="requirement-evidence">“{{ item.evidence[0].quote.slice(0, 54) }}...”</span>
          </button>
        </div>
      </template>

      <!-- Annotations -->
      <template v-else>
        <div class="panel-section-head">
          <div>
            <strong>{{ editor.activePage?.name || '当前页面' }}标注</strong>
            <span>{{ editor.pageAnnotations.length }} 条标注 · 编号 {{ editor.pageAnnotations.length ? `1–${Math.max(...editor.pageAnnotations.map((a) => a.number))}` : '—' }}</span>
          </div>
          <button
            type="button"
            class="mini-icon-btn"
            :title="editor.showAnnotations ? '隐藏全部标注' : '显示全部标注'"
            :aria-label="editor.showAnnotations ? '隐藏全部标注' : '显示全部标注'"
            @click="editor.showAnnotations = !editor.showAnnotations"
          >
            <Eye v-if="editor.showAnnotations" :size="15" />
            <EyeOff v-else :size="15" />
          </button>
        </div>

        <div v-if="editor.pageAnnotations.length === 0" class="sidebar-empty">
          <MapPin :size="22" />
          <strong>当前页面还没有标注</strong>
          <span>选择画布工具栏的“添加标注”，然后点击页面任意位置。</span>
        </div>

        <div v-else class="annotation-list">
          <article
            v-for="annotation in editor.pageAnnotations"
            :key="annotation.id"
            class="annotation-item"
            :class="{
              'is-active': editor.selectedAnnotationId === annotation.id,
              'is-hidden-item': !annotation.visible,
            }"
          >
            <button type="button" class="annotation-main" @click="selectAnnotation(annotation.id)">
              <span class="annotation-number mono">{{ annotation.number }}</span>
              <span class="annotation-copy">
                <span class="annotation-meta">
                  <em class="pill" :class="annotationPillClass(annotation.type)">{{ ANNOTATION_TYPE_LABELS[annotation.type] }}</em>
                  <small v-if="annotation.resolved">已解决</small>
                </span>
                <strong>{{ annotation.title || '未命名标注' }}</strong>
                <p>{{ annotation.content || '尚未填写标注说明' }}</p>
              </span>
            </button>
            <div class="annotation-actions">
              <button
                type="button"
                class="annotation-action"
                :title="annotation.visible ? '隐藏标注' : '显示标注'"
                :aria-label="annotation.visible ? '隐藏标注' : '显示标注'"
                @click="editor.toggleAnnotationVisibility(annotation.id)"
              >
                <Eye v-if="annotation.visible" :size="13" />
                <EyeOff v-else :size="13" />
              </button>
              <button
                type="button"
                class="annotation-action delete"
                title="删除标注"
                aria-label="删除标注"
                @click="editor.deleteAnnotation(annotation.id)"
              >
                <Trash2 :size="13" />
              </button>
            </div>
          </article>
        </div>
      </template>
    </div>

    <n-modal v-model:show="showAddPage" :mask-closable="false">
      <div class="add-page-modal">
        <div class="add-page-head">
          <span class="eyebrow">New page</span>
          <h3>新增原型页面</h3>
          <p>页面会创建为 1280 × 900 的空白画布，并自动加入页面树。</p>
        </div>
        <label>
          <span class="field-label">页面名称</span>
          <n-input v-model:value="newPageName" size="large" placeholder="例如：订单详情" @keyup.enter="addPage" />
        </label>
        <div class="add-page-actions">
          <button type="button" class="action-button" @click="showAddPage = false">取消</button>
          <button type="button" class="action-button action-button-primary" @click="addPage">
            <FilePlus2 :size="15" />
            创建页面
          </button>
        </div>
      </div>
    </n-modal>
  </aside>
</template>

<style scoped>
.editor-sidebar {
  width: 282px;
  min-width: 282px;
  height: 100%;
  display: flex;
  flex-direction: column;
  border-right: 1px solid var(--ink-100);
  background: var(--surface-warm);
}

.sidebar-tabs {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 3px;
  padding: 7px;
  border-bottom: 1px solid var(--ink-100);
  background: var(--surface);
}

.sidebar-tab {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 32px;
  padding: 0 4px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--ink-500);
  font-size: 10px;
  font-weight: 650;
  cursor: pointer;
}

.sidebar-tab:hover {
  background: var(--ink-50);
  color: var(--ink-800);
}

.sidebar-tab.is-active {
  background: var(--ink-950);
  color: #fff;
}

.tab-count {
  min-width: 16px;
  padding: 1px 4px;
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.14);
  font-size: 8px;
  text-align: center;
}

.sidebar-tab:not(.is-active) .tab-count {
  background: var(--ink-100);
  color: var(--ink-500);
}

.sidebar-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 12px 10px 20px;
}

.panel-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 2px 4px 10px;
}

.panel-section-head.compact {
  padding-top: 0;
}

.panel-section-head strong,
.panel-section-head span {
  display: block;
}

.panel-section-head strong {
  font-size: 12px;
  font-weight: 750;
  color: var(--ink-800);
}

.panel-section-head span {
  margin-top: 2px;
  color: var(--ink-400);
  font-size: 9px;
}

.mini-icon-btn {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  flex: none;
  border: 1px solid var(--ink-100);
  border-radius: 7px;
  background: var(--surface);
  color: var(--ink-600);
  cursor: pointer;
}

.mini-icon-btn:hover {
  border-color: var(--ink-200);
  color: var(--ink-950);
}

.page-list,
.module-list,
.element-outline-list,
.requirement-list,
.annotation-list {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.page-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 48px;
  padding: 8px 7px 8px 10px;
  border: 1px solid transparent;
  border-radius: 9px;
  cursor: pointer;
  transition: background-color 120ms ease, border-color 120ms ease;
}

.page-item:hover {
  background: var(--ink-50);
}

.page-item.is-active {
  border-color: var(--ink-100);
  background: var(--surface);
  box-shadow: var(--shadow-xs);
}

.page-item-indicator {
  width: 6px;
  height: 6px;
  flex: none;
  border-radius: 99px;
  background: var(--ink-300);
}

.page-item.is-active .page-item-indicator {
  background: var(--accent-500);
  box-shadow: 0 0 0 3px rgba(214, 75, 42, 0.12);
}

.page-item-copy {
  min-width: 0;
  flex: 1;
}

.page-item-copy strong,
.page-item-copy span {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.page-item-copy strong {
  font-size: 11px;
  font-weight: 680;
}

.page-item-copy span {
  margin-top: 2px;
  color: var(--ink-400);
  font-size: 9px;
}

.page-delete-btn {
  display: grid;
  place-items: center;
  width: 23px;
  height: 23px;
  flex: none;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--ink-300);
  opacity: 0;
  cursor: pointer;
}

.page-item:hover .page-delete-btn {
  opacity: 1;
}

.page-delete-btn:hover {
  background: var(--danger-100);
  color: var(--danger-700);
}

.sidebar-section-block {
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px solid var(--ink-100);
}

.module-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 8px;
  border-radius: 8px;
}

.module-item:hover {
  background: rgba(255, 255, 255, 0.72);
}

.module-dot {
  width: 7px;
  height: 7px;
  flex: none;
  border-radius: 3px;
  background: var(--ink-300);
}

.module-copy {
  min-width: 0;
  flex: 1;
}

.module-copy strong,
.module-copy span {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.module-copy strong {
  font-size: 11px;
  font-weight: 650;
}

.module-copy span {
  margin-top: 1px;
  color: var(--ink-400);
  font-size: 9px;
}

.module-status {
  display: grid;
  place-items: center;
}

.module-status.is-confirmed {
  color: var(--good-500);
}

.module-status.is-pending {
  color: var(--warn-500);
}

.page-outline-block {
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px solid var(--ink-100);
}

.element-outline-item {
  display: flex;
  align-items: center;
  gap: 7px;
  width: 100%;
  padding: 6px 8px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--ink-600);
  text-align: left;
  font-size: 10px;
  cursor: pointer;
}

.element-outline-item:hover {
  background: var(--surface);
}

.element-outline-item.is-active {
  background: var(--accent-50);
  color: var(--accent-700);
}

.element-type-dot {
  width: 5px;
  height: 5px;
  flex: none;
  border-radius: 99px;
  background: var(--ink-300);
}

.element-outline-item span:nth-child(2) {
  flex: 1;
  overflow: hidden;
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.element-outline-item small {
  color: var(--ink-400);
  font-size: 8px;
  white-space: nowrap;
}

.requirements-tools {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 9px;
}

.sidebar-search {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 9px;
  border: 1px solid var(--ink-100);
  border-radius: 8px;
  background: var(--surface);
  color: var(--ink-400);
}

.sidebar-search:focus-within {
  border-color: var(--accent-400);
}

.sidebar-search input {
  width: 100%;
  border: 0;
  background: transparent;
  color: var(--ink-900);
  font-size: 11px;
  outline: none;
}

.sidebar-select {
  height: 30px;
  padding: 0 8px;
  border: 1px solid var(--ink-100);
  border-radius: 8px;
  background: var(--surface);
  color: var(--ink-600);
  font-size: 10px;
  outline: none;
}

.requirement-item {
  display: block;
  width: 100%;
  padding: 10px;
  border: 1px solid transparent;
  border-radius: 9px;
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.requirement-item:hover {
  background: var(--surface);
  border-color: var(--ink-100);
}

.requirement-item.is-active {
  background: var(--surface);
  border-color: var(--accent-400);
  box-shadow: 0 0 0 2px rgba(214, 75, 42, 0.08);
}

.requirement-item-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.requirement-state {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 8px;
  font-weight: 650;
}

.requirement-state.is-confirmed {
  color: var(--good-600);
}

.requirement-state.is-pending {
  color: var(--warn-700);
}

.requirement-item > strong {
  display: block;
  margin-top: 6px;
  font-size: 11px;
  font-weight: 680;
  line-height: 1.4;
}

.requirement-item > p {
  display: -webkit-box;
  margin-top: 3px;
  overflow: hidden;
  color: var(--ink-500);
  font-size: 9px;
  line-height: 1.5;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.requirement-evidence {
  display: block;
  margin-top: 6px;
  padding-left: 6px;
  border-left: 2px solid var(--ink-200);
  color: var(--ink-400);
  font-size: 8px;
  line-height: 1.45;
}

.annotation-item {
  position: relative;
  display: flex;
  border: 1px solid transparent;
  border-radius: 9px;
  transition: background-color 120ms ease, border-color 120ms ease;
}

.annotation-item:hover {
  background: var(--surface);
}

.annotation-item.is-active {
  border-color: var(--accent-400);
  background: var(--surface);
  box-shadow: 0 0 0 2px rgba(214, 75, 42, 0.08);
}

.annotation-item.is-hidden-item {
  opacity: 0.55;
}

.annotation-main {
  display: flex;
  flex: 1;
  gap: 8px;
  min-width: 0;
  padding: 9px 4px 9px 8px;
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.annotation-number {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  flex: none;
  border-radius: 50% 50% 50% 5px;
  background: var(--accent-500);
  color: #fff;
  font-size: 9px;
  font-weight: 800;
}

.annotation-copy {
  min-width: 0;
  flex: 1;
}

.annotation-meta {
  display: flex;
  align-items: center;
  gap: 5px;
}

.annotation-meta em {
  padding: 1px 5px;
  font-style: normal;
  font-size: 8px;
}

.annotation-meta small {
  color: var(--good-600);
  font-size: 8px;
  font-weight: 650;
}

.annotation-copy strong {
  display: block;
  margin-top: 4px;
  font-size: 11px;
  line-height: 1.35;
}

.annotation-copy p {
  display: -webkit-box;
  margin-top: 2px;
  overflow: hidden;
  color: var(--ink-500);
  font-size: 9px;
  line-height: 1.45;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.annotation-actions {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 6px 5px 0 0;
}

.annotation-action {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--ink-400);
  cursor: pointer;
}

.annotation-action:hover {
  background: var(--ink-50);
  color: var(--ink-800);
}

.annotation-action.delete:hover {
  background: var(--danger-100);
  color: var(--danger-700);
}

.sidebar-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 220px;
  padding: 20px;
  color: var(--ink-400);
  text-align: center;
}

.sidebar-empty strong {
  margin-top: 10px;
  color: var(--ink-600);
  font-size: 11px;
}

.sidebar-empty span {
  margin-top: 4px;
  font-size: 9px;
  line-height: 1.5;
}

.add-page-modal {
  width: min(420px, calc(100vw - 28px));
  padding: 24px;
  border-radius: 15px;
  background: var(--surface);
  box-shadow: var(--shadow-lg);
}

.add-page-head h3 {
  margin-top: 6px;
  font-size: 19px;
  letter-spacing: -0.02em;
}

.add-page-head p {
  margin-top: 5px;
  color: var(--ink-500);
  font-size: 11px;
}

.add-page-modal label {
  display: block;
  margin-top: 18px;
}

.add-page-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 18px;
}
</style>
