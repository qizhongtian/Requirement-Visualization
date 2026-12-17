<script setup lang="ts">
import { NInput, NInputNumber, NSelect, NSwitch, useMessage } from 'naive-ui'
import {
  ArrowUpRight,
  Blocks,
  CheckCircle2,
  CircleAlert,
  FileText,
  Layers3,
  Link2,
  MapPin,
  Plus,
  Settings2,
  Trash2,
} from 'lucide-vue-next'
import type {
  AnnotationType,
  ElementProps,
  InteractionConfig,
  InteractionType,
  PrototypeElementType,
} from '#shared/types/studio'
import {
  ANNOTATION_TYPE_LABELS,
  ELEMENT_TYPE_LABELS,
  flattenRequirements,
} from '#shared/utils/studio'
import { useEditorStore } from '~/stores/editor'

const editor = useEditorStore()
const message = useMessage()

const elementTab = ref<'props' | 'interactions' | 'requirements'>('props')
const flattenedRequirements = computed(() => flattenRequirements(editor.project?.requirements))
const requirementOptions = computed(() =>
  flattenedRequirements.value.map((item) => ({
    label: `${item.kindLabel} · ${item.title}`,
    value: item.id,
  })),
)
const pageOptions = computed(() =>
  editor.pages.map((page) => ({ label: page.name, value: page.id })),
)
const elementOptions = computed(() =>
  (editor.activePage?.elements ?? []).map((element) => ({
    label: `${element.name} · ${ELEMENT_TYPE_LABELS[element.type]}`,
    value: element.id,
  })),
)
const moduleOptions = computed(() => [
  { label: '不归属模块', value: '' },
  ...(editor.project?.requirements.collections.modules ?? []).map((module) => ({
    label: module.title,
    value: module.moduleRef || module.id,
  })),
])

const selectedRequirement = computed(() =>
  flattenedRequirements.value.find((item) => item.id === editor.selectedRequirementId) ?? null,
)
const annotationRequirement = computed(() =>
  flattenedRequirements.value.find((item) => item.id === editor.selectedAnnotation?.requirementId) ?? null,
)
const relatedAnnotations = computed(() =>
  (editor.project?.annotations ?? []).filter((item) => item.requirementId === editor.selectedRequirementId),
)

const annotationTypeOptions = Object.entries(ANNOTATION_TYPE_LABELS).map(([value, label]) => ({ label, value }))
const interactionTypeOptions: Array<{ label: string; value: InteractionType }> = [
  { label: '显示提示信息', value: 'show-message' },
  { label: '打开弹窗', value: 'open-modal' },
  { label: '打开抽屉', value: 'open-drawer' },
  { label: '页面跳转', value: 'navigate' },
  { label: '切换标签页', value: 'switch-tab' },
  { label: '提交表单', value: 'submit-form' },
  { label: '表格行操作', value: 'table-row-action' },
  { label: '状态切换', value: 'set-status' },
  { label: '显示/隐藏元素', value: 'toggle-visibility' },
]

const addableElements: Array<{ type: PrototypeElementType; label: string }> = [
  { type: 'button', label: '按钮' },
  { type: 'alert', label: '提示' },
  { type: 'form', label: '表单' },
  { type: 'text', label: '文本' },
  { type: 'status-badge', label: '状态标签' },
  { type: 'card', label: '卡片' },
  { type: 'tabs', label: '标签页' },
  { type: 'detail-panel', label: '详情面板' },
  { type: 'modal', label: '弹窗' },
  { type: 'drawer', label: '抽屉' },
]

function asString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function updateProp(key: keyof ElementProps, value: string) {
  if (!editor.selectedElement) return
  editor.updateElementProps(editor.selectedElement.id, { [key]: value })
}

function updateLayout(key: 'x' | 'y' | 'width' | 'height', value: number | null) {
  if (!editor.selectedElement || value === null) return
  editor.updateElementLayout(editor.selectedElement.id, {
    [key]: key === 'width' || key === 'height' ? Math.max(16, value) : value,
  })
}

function toggleElementHidden(value: boolean) {
  if (!editor.selectedElement) return
  editor.updateElementLayout(editor.selectedElement.id, { hidden: !value })
}

function updateElementRequirements(value: unknown) {
  if (!editor.selectedElement) return
  const ids = Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
  editor.updateElement(editor.selectedElement.id, { requirementIds: ids })
}

function confirmDeleteElement() {
  if (!editor.selectedElement) return
  editor.deleteElement(editor.selectedElement.id)
  message.success('元素已删除')
}

function addInteraction() {
  if (!editor.selectedElement) return
  editor.addInteraction(editor.selectedElement.id)
  elementTab.value = 'interactions'
}

function updateInteractionType(interactionId: string, value: unknown) {
  if (typeof value !== 'string') return
  editor.updateInteraction(interactionId, { type: value as InteractionType })
}

function updateInteractionConfig(interactionId: string, patch: Partial<InteractionConfig>) {
  editor.updateInteraction(interactionId, { config: patch })
}

function updateAnnotationField(field: 'title' | 'content' | 'type', value: unknown) {
  if (!editor.selectedAnnotation) return
  if (field === 'type' && typeof value === 'string') {
    editor.updateAnnotation(editor.selectedAnnotation.id, { type: value as AnnotationType })
    return
  }
  if (typeof value === 'string') {
    editor.updateAnnotation(editor.selectedAnnotation.id, { [field]: value })
  }
}

function updateAnnotationElement(value: unknown) {
  if (!editor.selectedAnnotation) return
  const elementId = typeof value === 'string' && value ? value : undefined
  editor.updateAnnotation(editor.selectedAnnotation.id, {
    elementId,
    connector: {
      ...editor.selectedAnnotation.connector,
      show: Boolean(elementId) || editor.selectedAnnotation.connector.show,
    },
  })
}

function updateAnnotationRequirement(value: unknown) {
  if (!editor.selectedAnnotation) return
  const requirementId = typeof value === 'string' && value ? value : undefined
  editor.updateAnnotation(editor.selectedAnnotation.id, { requirementId })
}

function updateAnnotationPosition(axis: 'xPct' | 'yPct', value: number | null) {
  if (!editor.selectedAnnotation || value === null) return
  editor.updateAnnotation(editor.selectedAnnotation.id, {
    position: {
      ...editor.selectedAnnotation.position,
      [axis]: Math.min(100, Math.max(0, value)),
    },
  })
}

function updateConnector(patch: Partial<{ show: boolean; style: 'straight' | 'elbow' }>) {
  if (!editor.selectedAnnotation) return
  editor.updateAnnotation(editor.selectedAnnotation.id, {
    connector: { ...editor.selectedAnnotation.connector, ...patch },
  })
}

function confirmDeleteAnnotation() {
  if (!editor.selectedAnnotation) return
  editor.deleteAnnotation(editor.selectedAnnotation.id)
  message.success('标注已删除')
}

function setAnnotationVisible(value: boolean) {
  if (!editor.selectedAnnotation) return
  editor.updateAnnotation(editor.selectedAnnotation.id, { visible: value })
}

function setAnnotationResolved(value: boolean) {
  if (!editor.selectedAnnotation) return
  editor.updateAnnotation(editor.selectedAnnotation.id, { resolved: value })
}

function updateElementName(value: string) {
  if (!editor.selectedElement) return
  editor.updateElement(editor.selectedElement.id, { name: value })
}

function updatePageField(field: 'name' | 'description' | 'background' | 'moduleId', value: unknown) {
  if (!editor.activePage) return
  if (field === 'name' || field === 'description') {
    if (typeof value === 'string') editor.updatePage(editor.activePage.id, { [field]: value })
    return
  }
  if (field === 'background' && (value === 'paper' || value === 'muted')) {
    editor.updatePage(editor.activePage.id, { background: value })
    return
  }
  if (field === 'moduleId' && typeof value === 'string') {
    editor.updatePage(editor.activePage.id, { moduleId: value || undefined })
  }
}

function addElement(type: PrototypeElementType) {
  editor.addElement(type)
  message.success(`已添加${ELEMENT_TYPE_LABELS[type]}`)
}

function elementTypeLabel(type: PrototypeElementType) {
  return ELEMENT_TYPE_LABELS[type]
}

const statusCounts = computed(() => {
  const items = flattenedRequirements.value
  return {
    total: items.length,
    confirmed: items.filter((item) => item.status === 'confirmed').length,
    pending: items.filter((item) => item.status === 'needs_confirmation').length,
  }
})
</script>

<template>
  <aside class="editor-inspector">
    <!-- Annotation inspector -->
    <template v-if="editor.selectedAnnotation">
      <div class="inspector-head">
        <div class="inspector-head-copy">
          <span class="inspector-kicker"><MapPin :size="12" /> Annotation</span>
          <h2>标注 #{{ editor.selectedAnnotation.number }}</h2>
        </div>
        <button type="button" class="inspector-delete" title="删除标注" aria-label="删除标注" @click="confirmDeleteAnnotation">
          <Trash2 :size="15" />
        </button>
      </div>

      <div class="inspector-body">
        <section class="inspector-section">
          <div class="section-title"><span>标注内容</span><small class="mono">{{ editor.selectedAnnotation.position.xPct.toFixed(1) }}%, {{ editor.selectedAnnotation.position.yPct.toFixed(1) }}%</small></div>
          <label class="inspector-field">
            <span>标题</span>
            <n-input
              size="small"
              :value="editor.selectedAnnotation.title"
              placeholder="简短描述这个标注"
              @update:value="updateAnnotationField('title', $event)"
            />
          </label>
          <label class="inspector-field">
            <span>标注类型</span>
            <n-select
              size="small"
              :value="editor.selectedAnnotation.type"
              :options="annotationTypeOptions"
              @update:value="updateAnnotationField('type', $event)"
            />
          </label>
          <label class="inspector-field">
            <span>详细说明</span>
            <n-input
              type="textarea"
              size="small"
              :autosize="{ minRows: 4, maxRows: 8 }"
              :value="editor.selectedAnnotation.content"
              placeholder="说明功能、交互、业务规则或待确认问题"
              @update:value="updateAnnotationField('content', $event)"
            />
          </label>
        </section>

        <section class="inspector-section">
          <div class="section-title"><span>绑定关系</span><small>坐标基于页面尺寸</small></div>
          <label class="inspector-field">
            <span>绑定页面元素</span>
            <n-select
              size="small"
              clearable
              filterable
              :value="editor.selectedAnnotation.elementId || null"
              :options="elementOptions"
              placeholder="不绑定元素"
              @update:value="updateAnnotationElement"
            />
          </label>
          <label class="inspector-field">
            <span>关联结构化需求</span>
            <n-select
              size="small"
              clearable
              filterable
              :value="editor.selectedAnnotation.requirementId || null"
              :options="requirementOptions"
              placeholder="选择关联需求"
              @update:value="updateAnnotationRequirement"
            />
          </label>
          <div class="coordinate-grid">
            <label class="inspector-field">
              <span>X (%)</span>
              <n-input-number
                size="small"
                :value="editor.selectedAnnotation.position.xPct"
                :min="0"
                :max="100"
                :step="0.1"
                :show-button="false"
                @update:value="updateAnnotationPosition('xPct', $event)"
              />
            </label>
            <label class="inspector-field">
              <span>Y (%)</span>
              <n-input-number
                size="small"
                :value="editor.selectedAnnotation.position.yPct"
                :min="0"
                :max="100"
                :step="0.1"
                :show-button="false"
                @update:value="updateAnnotationPosition('yPct', $event)"
              />
            </label>
          </div>
        </section>

        <section class="inspector-section">
          <div class="section-title"><span>标注连线</span><small>随画布缩放保持</small></div>
          <div class="switch-row">
            <span>显示连线</span>
            <n-switch
              size="small"
              :value="editor.selectedAnnotation.connector.show"
              @update:value="updateConnector({ show: $event })"
            />
          </div>
          <label class="inspector-field">
            <span>连线样式</span>
            <n-select
              size="small"
              :value="editor.selectedAnnotation.connector.style"
              :options="[
                { label: '直线', value: 'straight' },
                { label: '折线', value: 'elbow' },
              ]"
              @update:value="updateConnector({ style: $event as 'straight' | 'elbow' })"
            />
          </label>
          <p class="inspector-hint">
            {{ editor.selectedAnnotation.elementId ? '连线终点自动锚定到绑定元素的几何中心。' : '未绑定元素时，连线指向标注附近的相对锚点；建议绑定具体元素。' }}
          </p>
        </section>

        <section class="inspector-section">
          <div class="section-title"><span>状态</span></div>
          <div class="switch-row">
            <span>在画布中显示</span>
            <n-switch
              size="small"
              :value="editor.selectedAnnotation.visible"
              @update:value="setAnnotationVisible"
            />
          </div>
          <div class="switch-row">
            <span>标记为已解决</span>
            <n-switch
              size="small"
              :value="editor.selectedAnnotation.resolved"
              @update:value="setAnnotationResolved"
            />
          </div>
        </section>

        <section v-if="annotationRequirement" class="inspector-section evidence-section">
          <div class="section-title"><span>来源证据</span><small>{{ annotationRequirement.kindLabel }}</small></div>
          <div class="requirement-mini-title">
            <span class="pill pill-accent">{{ annotationRequirement.kindLabel }}</span>
            <strong>{{ annotationRequirement.title }}</strong>
          </div>
          <div v-for="(item, index) in annotationRequirement.evidence.slice(0, 2)" :key="index" class="evidence-quote">
            <span class="evidence-source">{{ item.label }} <code v-if="item.selector">{{ item.selector }}</code></span>
            <blockquote>{{ item.quote }}</blockquote>
          </div>
        </section>
      </div>
    </template>

    <!-- Element inspector -->
    <template v-else-if="editor.selectedElement">
      <div class="inspector-head">
        <div class="inspector-head-copy">
          <span class="inspector-kicker"><Blocks :size="12" /> Element</span>
          <h2>{{ editor.selectedElement.name }}</h2>
          <span class="inspector-sub">{{ elementTypeLabel(editor.selectedElement.type) }} · {{ editor.selectedElement.id.slice(0, 8) }}</span>
        </div>
        <button type="button" class="inspector-delete" title="删除元素" aria-label="删除元素" @click="confirmDeleteElement">
          <Trash2 :size="15" />
        </button>
      </div>

      <div class="inspector-tabs" role="tablist">
        <button type="button" :class="{ 'is-active': elementTab === 'props' }" @click="elementTab = 'props'">属性</button>
        <button type="button" :class="{ 'is-active': elementTab === 'interactions' }" @click="elementTab = 'interactions'">
          交互
          <span class="mono">{{ editor.activeInteractions.length }}</span>
        </button>
        <button type="button" :class="{ 'is-active': elementTab === 'requirements' }" @click="elementTab = 'requirements'">
          需求
          <span class="mono">{{ editor.selectedElement.requirementIds.length }}</span>
        </button>
      </div>

      <div class="inspector-body">
        <template v-if="elementTab === 'props'">
          <section class="inspector-section">
            <div class="section-title"><span>基础属性</span><small>{{ elementTypeLabel(editor.selectedElement.type) }}</small></div>
            <label class="inspector-field">
              <span>元素名称（编辑器内）</span>
              <n-input
                size="small"
                :value="editor.selectedElement.name"
                @update:value="updateElementName"
              />
            </label>
            <label v-if="editor.selectedElement.props.title !== undefined || ['page-header', 'card', 'form', 'chart', 'alert', 'detail-panel', 'text', 'modal', 'drawer', 'search-form', 'tabs'].includes(editor.selectedElement.type)" class="inspector-field">
              <span>标题</span>
              <n-input size="small" :value="editor.selectedElement.props.title || ''" @update:value="updateProp('title', $event)" />
            </label>
            <label v-if="editor.selectedElement.props.subtitle !== undefined || ['page-header', 'chart', 'modal', 'drawer', 'form'].includes(editor.selectedElement.type)" class="inspector-field">
              <span>副标题 / 说明</span>
              <n-input size="small" :value="editor.selectedElement.props.subtitle || ''" @update:value="updateProp('subtitle', $event)" />
            </label>
            <label v-if="editor.selectedElement.props.label !== undefined || ['button', 'status-badge'].includes(editor.selectedElement.type)" class="inspector-field">
              <span>文案</span>
              <n-input size="small" :value="editor.selectedElement.props.label || ''" @update:value="updateProp('label', $event)" />
            </label>
            <label v-if="editor.selectedElement.props.text !== undefined || ['text', 'card', 'alert'].includes(editor.selectedElement.type)" class="inspector-field">
              <span>正文</span>
              <n-input
                type="textarea"
                size="small"
                :autosize="{ minRows: 2, maxRows: 5 }"
                :value="editor.selectedElement.props.text || ''"
                @update:value="updateProp('text', $event)"
              />
            </label>
            <label v-if="editor.selectedElement.type === 'text' && editor.selectedElement.props.content !== undefined" class="inspector-field">
              <span>补充内容</span>
              <n-input size="small" :value="editor.selectedElement.props.content || ''" @update:value="updateProp('content', $event)" />
            </label>
            <div class="switch-row">
              <span>显示元素</span>
              <n-switch
                size="small"
                :value="!editor.selectedElement.layout.hidden"
                @update:value="toggleElementHidden"
              />
            </div>
          </section>

          <section class="inspector-section">
            <div class="section-title"><span>页面坐标</span><small>相对页面像素</small></div>
            <div class="layout-grid">
              <label class="inspector-field">
                <span>X</span>
                <n-input-number size="small" :show-button="false" :value="editor.selectedElement.layout.x" @update:value="updateLayout('x', $event)" />
              </label>
              <label class="inspector-field">
                <span>Y</span>
                <n-input-number size="small" :show-button="false" :value="editor.selectedElement.layout.y" @update:value="updateLayout('y', $event)" />
              </label>
              <label class="inspector-field">
                <span>宽</span>
                <n-input-number size="small" :show-button="false" :min="16" :value="editor.selectedElement.layout.width" @update:value="updateLayout('width', $event)" />
              </label>
              <label class="inspector-field">
                <span>高</span>
                <n-input-number size="small" :show-button="false" :min="16" :value="editor.selectedElement.layout.height || 60" @update:value="updateLayout('height', $event)" />
              </label>
            </div>
            <p class="inspector-hint">元素使用页面相对坐标，画布缩放、窗口缩放与导出时都会保持一致。</p>
          </section>

          <section class="inspector-section">
            <div class="section-title"><span>关联需求</span><small>{{ editor.selectedElement.requirementIds.length }} 条</small></div>
            <n-select
              multiple
              filterable
              size="small"
              :value="editor.selectedElement.requirementIds"
              :options="requirementOptions"
              placeholder="绑定结构化需求"
              @update:value="updateElementRequirements"
            />
          </section>
        </template>

        <template v-else-if="elementTab === 'interactions'">
          <div class="interaction-topline">
            <p>为当前元素配置结构化交互。预览模式会按配置执行弹窗、抽屉、跳转、Tab 切换或提示。</p>
            <button type="button" class="action-button action-button-primary small-action" @click="addInteraction">
              <Plus :size="13" />
              添加交互
            </button>
          </div>

          <div v-if="editor.activeInteractions.length === 0" class="inspector-empty-inline">
            <Link2 :size="18" />
            <span>当前元素还没有交互。点击“添加交互”开始配置。</span>
          </div>

          <article v-for="(interaction, index) in editor.activeInteractions" :key="interaction.id" class="interaction-card">
            <div class="interaction-card-head">
              <span class="interaction-index mono">0{{ index + 1 }}</span>
              <strong>交互配置</strong>
              <button type="button" class="mini-delete" title="删除交互" aria-label="删除交互" @click="editor.deleteInteraction(interaction.id)">
                <Trash2 :size="13" />
              </button>
            </div>
            <label class="inspector-field">
              <span>触发类型</span>
              <n-select size="small" :value="interaction.type" :options="interactionTypeOptions" @update:value="updateInteractionType(interaction.id, $event)" />
            </label>
            <label v-if="['open-modal', 'open-drawer', 'table-row-action', 'toggle-visibility', 'switch-tab'].includes(interaction.type)" class="inspector-field">
              <span>目标元素</span>
              <n-select
                size="small"
                clearable
                filterable
                :value="interaction.config.targetElementId || null"
                :options="elementOptions"
                placeholder="选择当前页面元素"
                @update:value="updateInteractionConfig(interaction.id, { targetElementId: asString($event) || undefined })"
              />
            </label>
            <label v-if="interaction.type === 'navigate'" class="inspector-field">
              <span>目标页面</span>
              <n-select
                size="small"
                clearable
                :value="interaction.config.targetPageId || null"
                :options="pageOptions"
                placeholder="选择目标页面"
                @update:value="updateInteractionConfig(interaction.id, { targetPageId: asString($event) || undefined })"
              />
            </label>
            <label v-if="interaction.type === 'switch-tab'" class="inspector-field">
              <span>目标 Tab ID</span>
              <n-input
                size="small"
                :value="interaction.config.targetTabId || ''"
                placeholder="例如 tab-1"
                @update:value="updateInteractionConfig(interaction.id, { targetTabId: $event || undefined })"
              />
            </label>
            <label v-if="interaction.type === 'toggle-visibility'" class="inspector-field">
              <span>可见性动作</span>
              <n-select
                size="small"
                :value="interaction.config.visibility || 'toggle'"
                :options="[
                  { label: '切换显示/隐藏', value: 'toggle' },
                  { label: '显示元素', value: 'show' },
                  { label: '隐藏元素', value: 'hide' },
                ]"
                @update:value="updateInteractionConfig(interaction.id, { visibility: asString($event) as 'toggle' | 'show' | 'hide' })"
              />
            </label>
            <label v-if="interaction.type === 'set-status'" class="inspector-field">
              <span>目标状态值</span>
              <n-input
                size="small"
                :value="interaction.config.statusValue || ''"
                placeholder="例如：已完成"
                @update:value="updateInteractionConfig(interaction.id, { statusValue: $event || undefined })"
              />
            </label>
            <label v-if="['open-modal', 'open-drawer', 'navigate', 'switch-tab', 'submit-form', 'show-message', 'set-status', 'toggle-visibility', 'table-row-action'].includes(interaction.type)" class="inspector-field">
              <span>反馈文案</span>
              <n-input
                size="small"
                :value="interaction.config.message || ''"
                placeholder="预览时显示的反馈"
                @update:value="updateInteractionConfig(interaction.id, { message: $event || undefined })"
              />
            </label>
          </article>
        </template>

        <template v-else>
          <div v-if="editor.selectedElement.requirementIds.length === 0" class="inspector-empty-inline">
            <FileText :size="18" />
            <span>该元素尚未关联需求。可在“属性”页的多选框中绑定。</span>
          </div>
          <article
            v-for="requirementId in editor.selectedElement.requirementIds"
            :key="requirementId"
            class="linked-requirement-card"
          >
            <template v-for="item in flattenedRequirements.filter((req) => req.id === requirementId)" :key="item.id">
              <span class="pill" :class="item.kind === 'rule' ? 'pill-warn' : item.kind === 'question' ? 'pill-violet' : 'pill-neutral'">
                {{ item.kindLabel }}
              </span>
              <strong>{{ item.title }}</strong>
              <p>{{ item.description }}</p>
              <blockquote v-if="item.evidence[0]">“{{ item.evidence[0].quote }}”</blockquote>
              <span class="linked-evidence-meta">{{ item.evidence[0]?.selector || '原始文档' }}</span>
            </template>
          </article>
        </template>
      </div>
    </template>

    <!-- Requirement inspector -->
    <template v-else-if="selectedRequirement">
      <div class="inspector-head">
        <div class="inspector-head-copy">
          <span class="inspector-kicker"><FileText :size="12" /> Requirement</span>
          <h2>{{ selectedRequirement.title }}</h2>
          <span class="inspector-sub">{{ selectedRequirement.kindLabel }}</span>
        </div>
      </div>
      <div class="inspector-body">
        <section class="inspector-section">
          <div class="requirement-badges">
            <span class="pill" :class="selectedRequirement.kind === 'question' ? 'pill-violet' : selectedRequirement.status === 'confirmed' ? 'pill-good' : 'pill-warn'">
              {{ selectedRequirement.kindLabel }}
            </span>
            <span class="confidence-label"><span class="mono">{{ Math.round(selectedRequirement.confidence * 100) }}%</span> 置信度</span>
          </div>
          <p class="requirement-description">{{ selectedRequirement.description }}</p>
          <p v-if="selectedRequirement.notes" class="inspector-hint">{{ selectedRequirement.notes }}</p>
        </section>

        <section class="inspector-section">
          <div class="section-title"><span>来源证据</span><small>{{ selectedRequirement.evidence.length }} 条</small></div>
          <div v-for="(item, index) in selectedRequirement.evidence" :key="index" class="evidence-quote">
            <span class="evidence-source">
              <component :is="selectedRequirement.status === 'confirmed' ? CheckCircle2 : CircleAlert" :size="12" />
              {{ item.label }}
              <code v-if="item.selector">{{ item.selector }}</code>
            </span>
            <blockquote>{{ item.quote }}</blockquote>
          </div>
        </section>

        <section class="inspector-section">
          <div class="section-title"><span>关联标注</span><small>{{ relatedAnnotations.length }} 条</small></div>
          <button
            v-for="annotation in relatedAnnotations"
            :key="annotation.id"
            type="button"
            class="related-annotation-link"
            @click="editor.selectAnnotation(annotation.id)"
          >
            <span class="mono">{{ annotation.number }}</span>
            <strong>{{ annotation.title }}</strong>
            <ArrowUpRight :size="13" />
          </button>
          <p v-if="relatedAnnotations.length === 0" class="inspector-hint">该需求还没有绑定标注。选中画布上的标注后，可在“关联结构化需求”中选择它。</p>
        </section>
      </div>
    </template>

    <!-- Page / project inspector -->
    <template v-else>
      <div class="inspector-head">
        <div class="inspector-head-copy">
          <span class="inspector-kicker"><Settings2 :size="12" /> Page</span>
          <h2>{{ editor.activePage?.name || '页面设置' }}</h2>
          <span class="inspector-sub">未选中元素或标注</span>
        </div>
      </div>
      <div class="inspector-body">
        <template v-if="editor.activePage">
          <section class="inspector-section">
            <div class="section-title"><span>页面属性</span><small class="mono">{{ editor.activePage.width }} × {{ editor.activePage.height }}</small></div>
            <label class="inspector-field">
              <span>页面名称</span>
              <n-input size="small" :value="editor.activePage.name" @update:value="updatePageField('name', $event)" />
            </label>
            <label class="inspector-field">
              <span>页面说明</span>
              <n-input
                type="textarea"
                size="small"
                :autosize="{ minRows: 2, maxRows: 5 }"
                :value="editor.activePage.description"
                @update:value="updatePageField('description', $event)"
              />
            </label>
            <label class="inspector-field">
              <span>所属功能模块</span>
              <n-select
                size="small"
                :value="editor.activePage.moduleId || ''"
                :options="moduleOptions"
                @update:value="updatePageField('moduleId', $event)"
              />
            </label>
            <label class="inspector-field">
              <span>画布背景</span>
              <n-select
                size="small"
                :value="editor.activePage.background"
                :options="[
                  { label: '暖白纸面', value: 'paper' },
                  { label: '浅灰工作区', value: 'muted' },
                ]"
                @update:value="updatePageField('background', $event)"
              />
            </label>
          </section>

          <section class="inspector-section">
            <div class="section-title"><span>添加元素</span><small>组件化原型</small></div>
            <div class="element-palette">
              <button v-for="item in addableElements" :key="item.type" type="button" class="palette-button" @click="addElement(item.type)">
                <Plus :size="12" />
                {{ item.label }}
              </button>
            </div>
            <p class="inspector-hint">新元素会添加到当前页面并自动选中；可在“属性”中继续调整位置、文案与交互。</p>
          </section>

          <section class="inspector-section">
            <div class="section-title"><span>项目需求概览</span><small>{{ statusCounts.total }} 条需求</small></div>
            <div class="mini-stats">
              <div><strong class="mono">{{ statusCounts.confirmed }}</strong><span>已确认</span></div>
              <div><strong class="mono">{{ statusCounts.pending }}</strong><span>待确认</span></div>
              <div><strong class="mono">{{ editor.project?.annotations.length || 0 }}</strong><span>全项目标注</span></div>
            </div>
          </section>

          <section class="inspector-section">
            <div class="section-title"><span>当前页标注</span><small>{{ editor.pageAnnotations.length }} 条</small></div>
            <button
              v-for="annotation in editor.pageAnnotations"
              :key="annotation.id"
              type="button"
              class="related-annotation-link"
              @click="editor.selectAnnotation(annotation.id)"
            >
              <span class="mono">{{ annotation.number }}</span>
              <strong>{{ annotation.title }}</strong>
              <ArrowUpRight :size="13" />
            </button>
            <p v-if="editor.pageAnnotations.length === 0" class="inspector-hint">使用画布工具栏的“添加标注”，点击任意位置创建标注。</p>
          </section>
        </template>
        <div v-else class="inspector-empty-inline">
          <Layers3 :size="18" />
          <span>当前项目还没有页面，请先返回项目页生成原型或新建页面。</span>
        </div>
      </div>
    </template>
  </aside>
</template>

<style scoped>
.editor-inspector {
  width: 322px;
  min-width: 322px;
  height: 100%;
  display: flex;
  flex-direction: column;
  border-left: 1px solid var(--ink-100);
  background: var(--surface);
}

.inspector-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 15px 15px 12px;
  border-bottom: 1px solid var(--ink-100);
}

.inspector-head-copy {
  min-width: 0;
}

.inspector-kicker {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--accent-600);
  font-size: 9px;
  font-weight: 750;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.inspector-head h2 {
  margin-top: 4px;
  overflow: hidden;
  font-size: 15px;
  font-weight: 750;
  letter-spacing: -0.015em;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.inspector-sub {
  display: block;
  margin-top: 2px;
  overflow: hidden;
  color: var(--ink-400);
  font-size: 9px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.inspector-delete {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  flex: none;
  border: 1px solid var(--ink-100);
  border-radius: 7px;
  background: var(--surface);
  color: var(--ink-400);
  cursor: pointer;
}

.inspector-delete:hover {
  border-color: #efc8c2;
  background: var(--danger-100);
  color: var(--danger-700);
}

.inspector-tabs {
  display: flex;
  gap: 2px;
  padding: 7px 10px 0;
  border-bottom: 1px solid var(--ink-100);
  background: var(--surface-warm);
}

.inspector-tabs button {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 7px 9px 8px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--ink-500);
  font-size: 10px;
  font-weight: 650;
  cursor: pointer;
}

.inspector-tabs button.is-active {
  border-bottom-color: var(--accent-500);
  color: var(--ink-950);
}

.inspector-tabs button span {
  padding: 1px 4px;
  border-radius: 99px;
  background: var(--ink-100);
  font-size: 8px;
}

.inspector-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 4px 14px 28px;
}

.inspector-section {
  padding: 14px 0;
  border-bottom: 1px solid var(--ink-100);
}

.inspector-section:last-child {
  border-bottom: 0;
}

.section-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}

.section-title span {
  color: var(--ink-800);
  font-size: 11px;
  font-weight: 750;
}

.section-title small {
  color: var(--ink-400);
  font-size: 9px;
}

.inspector-field {
  display: block;
  margin-bottom: 10px;
}

.inspector-field > span {
  display: block;
  margin-bottom: 5px;
  color: var(--ink-600);
  font-size: 10px;
  font-weight: 650;
}

.inspector-field:last-child {
  margin-bottom: 0;
}

.coordinate-grid,
.layout-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.layout-grid {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.layout-grid .inspector-field > span {
  font-family: var(--font-mono);
  font-size: 9px;
}

.switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 31px;
  color: var(--ink-600);
  font-size: 10px;
  font-weight: 600;
}

.inspector-hint {
  margin-top: 9px;
  color: var(--ink-400);
  font-size: 9px;
  line-height: 1.55;
}

.requirement-mini-title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 7px;
}

.requirement-mini-title strong {
  overflow: hidden;
  font-size: 10px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.evidence-quote {
  margin-top: 8px;
  padding: 9px 10px;
  border: 1px solid var(--ink-100);
  border-radius: 8px;
  background: var(--surface-warm);
}

.evidence-source {
  display: flex;
  align-items: center;
  gap: 4px;
  color: var(--ink-400);
  font-size: 8px;
  font-weight: 600;
}

.evidence-source code {
  margin-left: auto;
  padding: 1px 4px;
  border-radius: 4px;
  background: var(--ink-100);
  color: var(--ink-500);
  font-family: var(--font-mono);
  font-size: 8px;
}

.evidence-quote blockquote {
  margin: 6px 0 0;
  color: var(--ink-600);
  font-size: 10px;
  line-height: 1.55;
}

.interaction-topline {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 0;
}

.interaction-topline p {
  color: var(--ink-500);
  font-size: 9px;
  line-height: 1.5;
}

.small-action {
  min-height: 29px;
  flex: none;
  padding: 0 9px;
  font-size: 10px;
}

.interaction-card {
  margin-bottom: 10px;
  padding: 11px;
  border: 1px solid var(--ink-100);
  border-radius: 10px;
  background: var(--surface-warm);
}

.interaction-card-head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 9px;
}

.interaction-index {
  padding: 2px 5px;
  border-radius: 5px;
  background: var(--ink-950);
  color: #fff;
  font-size: 8px;
}

.interaction-card-head strong {
  flex: 1;
  font-size: 10px;
}

.mini-delete {
  display: grid;
  place-items: center;
  width: 23px;
  height: 23px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--ink-400);
  cursor: pointer;
}

.mini-delete:hover {
  background: var(--danger-100);
  color: var(--danger-700);
}

.inspector-empty-inline {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 28px 16px;
  color: var(--ink-400);
  text-align: center;
  font-size: 10px;
  line-height: 1.5;
}

.linked-requirement-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 5px;
  margin-bottom: 9px;
  padding: 10px;
  border: 1px solid var(--ink-100);
  border-radius: 9px;
  background: var(--surface-warm);
}

.linked-requirement-card strong {
  font-size: 11px;
}

.linked-requirement-card p {
  color: var(--ink-500);
  font-size: 9px;
  line-height: 1.5;
}

.linked-requirement-card blockquote {
  margin: 2px 0 0;
  padding-left: 6px;
  border-left: 2px solid var(--ink-200);
  color: var(--ink-500);
  font-size: 9px;
  line-height: 1.45;
}

.linked-evidence-meta {
  color: var(--ink-400);
  font-size: 8px;
}

.requirement-badges {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.confidence-label {
  color: var(--ink-400);
  font-size: 9px;
}

.confidence-label span {
  color: var(--ink-700);
  font-weight: 650;
}

.requirement-description {
  margin-top: 10px;
  color: var(--ink-600);
  font-size: 11px;
  line-height: 1.62;
}

.related-annotation-link {
  display: flex;
  align-items: center;
  gap: 7px;
  width: 100%;
  margin-top: 5px;
  padding: 7px 8px;
  border: 1px solid var(--ink-100);
  border-radius: 8px;
  background: var(--surface);
  color: var(--ink-700);
  text-align: left;
  cursor: pointer;
}

.related-annotation-link:hover {
  border-color: var(--accent-400);
  background: var(--accent-50);
}

.related-annotation-link span {
  display: grid;
  place-items: center;
  width: 19px;
  height: 19px;
  border-radius: 50%;
  background: var(--accent-500);
  color: #fff;
  font-size: 8px;
  font-weight: 700;
}

.related-annotation-link strong {
  flex: 1;
  overflow: hidden;
  font-size: 10px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.element-palette {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 5px;
}

.palette-button {
  display: flex;
  align-items: center;
  gap: 5px;
  height: 30px;
  padding: 0 8px;
  border: 1px solid var(--ink-100);
  border-radius: 7px;
  background: var(--surface);
  color: var(--ink-600);
  font-size: 9px;
  font-weight: 600;
  cursor: pointer;
}

.palette-button:hover {
  border-color: var(--accent-400);
  background: var(--accent-50);
  color: var(--accent-700);
}

.mini-stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}

.mini-stats > div {
  padding: 8px;
  border: 1px solid var(--ink-100);
  border-radius: 8px;
  background: var(--surface-warm);
}

.mini-stats strong,
.mini-stats span {
  display: block;
}

.mini-stats strong {
  font-size: 16px;
  line-height: 1.1;
}

.mini-stats span {
  margin-top: 3px;
  color: var(--ink-400);
  font-size: 8px;
}

@media (max-width: 1050px) {
  .editor-inspector {
    width: min(340px, 88vw);
  }
}
</style>
