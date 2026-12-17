<script setup lang="ts">
import { BarChart3, Check, CircleAlert, Info, MoreHorizontal, X } from 'lucide-vue-next'
import type {
  ElementAction,
  ElementColumn,
  ElementField,
  PrototypeElement,
} from '#shared/types/studio'

interface PrototypeActionPayload {
  trigger: 'action' | 'row-action' | 'submit' | 'search' | 'reset' | 'tab' | 'close' | 'navigate'
  interactionId?: string
  actionId?: string
  label?: string
  rowIndex?: number
  tabId?: string
  pageSlug?: string
  values?: Record<string, string>
}

const props = withDefaults(
  defineProps<{
    element: PrototypeElement
    interactive?: boolean
    activeTabId?: string
    selected?: boolean
  }>(),
  {
    interactive: true,
    activeTabId: '',
    selected: false,
  },
)

const emit = defineEmits<{
  action: [payload: PrototypeActionPayload]
  select: []
}>()

const currentTab = ref(props.activeTabId || props.element.props.tabs?.[0]?.id || props.element.props.activeId || '')

watch(
  () => props.activeTabId,
  (value) => {
    if (value) currentTab.value = value
  },
)

watch(
  () => props.element.props.tabs,
  (tabs) => {
    if (tabs?.length && !tabs.some((tab) => tab.id === currentTab.value)) {
      currentTab.value = tabs[0]?.id ?? ''
    }
  },
  { deep: true },
)

function emitSelectIfEdit() {
  if (!props.interactive) emit('select')
}

function buttonAction(action: ElementAction, trigger: PrototypeActionPayload['trigger'] = 'action', rowIndex?: number) {
  if (!props.interactive) return
  emit('action', {
    trigger,
    interactionId: action.interactionId || props.element.interactionIds[0],
    actionId: action.id,
    label: action.label,
    rowIndex,
  })
}

function primaryButton() {
  if (!props.interactive) return
  emit('action', {
    trigger: 'action',
    interactionId: props.element.interactionIds[0],
    actionId: 'primary',
    label: props.element.props.label || '操作',
  })
}

function tableAction(column: ElementColumn, row: Record<string, string | number>) {
  return String(row[column.key] ?? '—')
}

function cellClass(column: ElementColumn) {
  return {
    'is-right': column.align === 'right' || column.format === 'currency',
    'is-center': column.align === 'center',
  }
}

function submitForm(event: Event) {
  if (!props.interactive) return
  const form = event.target as HTMLFormElement
  const formData = new FormData(form)
  const values: Record<string, string> = {}
  formData.forEach((value, key) => {
    values[key] = String(value)
  })
  emit('action', {
    trigger: props.element.type === 'search-form' ? 'search' : 'submit',
    interactionId: props.element.interactionIds[0],
    label: props.element.props.submitLabel || (props.element.type === 'search-form' ? '查询' : '提交'),
    values,
  })
}

function resetForm() {
  if (!props.interactive) return
  emit('action', {
    trigger: 'reset',
    interactionId: props.element.interactionIds[0],
    label: '重置',
  })
}

function selectTab(tabId: string) {
  if (!props.interactive) return
  currentTab.value = tabId
  emit('action', {
    trigger: 'tab',
    interactionId: props.element.interactionIds[0],
    tabId,
    label: props.element.props.tabs?.find((tab) => tab.id === tabId)?.label,
  })
}

function navigate(pageSlug: string) {
  if (!props.interactive) return
  emit('action', { trigger: 'navigate', pageSlug })
}

function closeDialog() {
  if (!props.interactive) return
  emit('action', { trigger: 'close', label: '关闭' })
}

function toneClass(tone?: string) {
  return tone ? `tone-${tone}` : 'tone-neutral'
}

function statusTone(value: string) {
  if (/完成|通过|正常|启用|已确认/.test(value)) return 'good'
  if (/待确认|待处理|待审核|暂停|处理中/.test(value)) return 'warn'
  if (/失败|驳回|异常|取消|禁用/.test(value)) return 'bad'
  return 'neutral'
}

const chartMax = computed(() => Math.max(1, ...(props.element.props.data ?? []).map((point) => point.value)))
const searchFields = computed<ElementField[]>(() => props.element.props.fields ?? [])
const tableColumns = computed<ElementColumn[]>(() => props.element.props.columns ?? [])
const tableRows = computed(() => props.element.props.rows ?? [])
</script>

<template>
  <div
    class="pe-root"
    :class="[`pe-type-${element.type}`, { 'is-interactive': interactive, 'is-selected': selected }]"
    @click.capture="emitSelectIfEdit"
  >
    <!-- Navigation -->
    <template v-if="element.type === 'navigation'">
      <aside class="pe-nav-shell">
        <div class="pe-nav-brand">
          <div class="pe-nav-mark">P</div>
          <div>
            <strong>{{ element.props.title || 'Prototype Studio' }}</strong>
            <span>{{ element.props.subtitle || '交互原型' }}</span>
          </div>
        </div>
        <nav class="pe-nav-list" aria-label="页面导航">
          <button
            v-for="item in element.props.items"
            :key="item.id"
            type="button"
            class="pe-nav-item"
            :class="{ 'is-active': item.id === element.props.activeId }"
            @click.stop="navigate(item.id)"
          >
            <span class="pe-nav-indicator" />
            <span class="pe-nav-copy">
              <strong>{{ item.label }}</strong>
              <small>{{ item.description }}</small>
            </span>
          </button>
        </nav>
        <div class="pe-nav-foot">
          <span class="pe-nav-foot-dot" />
          <span>{{ element.props.content || '前端交互原型' }}</span>
        </div>
      </aside>
    </template>

    <!-- Page header -->
    <template v-else-if="element.type === 'page-header'">
      <div class="pe-header">
        <div class="pe-header-copy">
          <h1>{{ element.props.title || '页面标题' }}</h1>
          <p>{{ element.props.subtitle || '页面说明' }}</p>
        </div>
        <div class="pe-header-actions">
          <button
            v-for="action in element.props.actions"
            :key="action.id"
            type="button"
            class="pe-btn"
            :class="action.tone === 'primary' ? 'pe-btn-primary' : action.tone === 'danger' ? 'pe-btn-danger' : 'pe-btn-ghost'"
            @click.stop="buttonAction(action)"
          >
            {{ action.label }}
          </button>
        </div>
      </div>
    </template>

    <!-- Metrics -->
    <template v-else-if="element.type === 'stat-group'">
      <div class="pe-metric-grid">
        <article v-for="metric in element.props.metrics" :key="metric.label" class="pe-metric-card">
          <span class="pe-metric-label">{{ metric.label }}</span>
          <strong class="pe-metric-value mono">{{ metric.value }}</strong>
          <span class="pe-metric-delta" :class="toneClass(metric.tone)">{{ metric.delta }}</span>
        </article>
      </div>
    </template>

    <!-- Chart -->
    <template v-else-if="element.type === 'chart'">
      <article class="pe-card pe-chart-card">
        <div class="pe-card-head">
          <div>
            <strong>{{ element.props.title || '趋势图' }}</strong>
            <span>{{ element.props.subtitle || 'Mock 数据' }}</span>
          </div>
          <BarChart3 :size="16" />
        </div>
        <svg class="pe-chart" viewBox="0 0 340 88" role="img" :aria-label="element.props.title || '趋势图'">
          <line x1="8" y1="72" x2="332" y2="72" stroke="#e7e3da" stroke-width="1" />
          <g v-for="(point, index) in element.props.data" :key="`${point.label}-${index}`">
            <rect
              :x="10 + index * 45"
              :y="72 - Math.max(8, (point.value / chartMax) * 54)"
              width="25"
              :height="Math.max(8, (point.value / chartMax) * 54)"
              rx="5"
              :fill="index === (element.props.data?.length || 0) - 1 ? '#d64b2a' : '#dad6cc'"
            />
            <text :x="22.5 + index * 45" y="85" text-anchor="middle" font-size="8" fill="#8d887e">{{ point.label }}</text>
          </g>
        </svg>
      </article>
    </template>

    <!-- Search form -->
    <template v-else-if="element.type === 'search-form'">
      <form class="pe-card pe-search-form" @submit.prevent="submitForm" @reset="resetForm">
        <div class="pe-search-grid">
          <label v-for="field in searchFields" :key="field.key" class="pe-field">
            <span>{{ field.label }}</span>
            <select v-if="field.type === 'select'" class="pe-control" :name="field.key">
              <option value="">{{ field.placeholder || '全部' }}</option>
              <option v-for="option in field.options" :key="option" :value="option">{{ option }}</option>
            </select>
            <input
              v-else
              class="pe-control"
              :type="field.type === 'textarea' ? 'text' : field.type"
              :name="field.key"
              :placeholder="field.placeholder"
            />
          </label>
          <div class="pe-search-actions">
            <button type="submit" class="pe-btn pe-btn-primary">{{ element.props.submitLabel || '查询' }}</button>
            <button type="reset" class="pe-btn pe-btn-ghost">重置</button>
          </div>
        </div>
      </form>
    </template>

    <!-- Data table -->
    <template v-else-if="element.type === 'data-table'">
      <article class="pe-card pe-table-card">
        <div class="pe-card-head pe-table-head">
          <div>
            <strong>{{ element.props.title || '数据列表' }}</strong>
            <span>{{ element.props.subtitle || 'Mock 数据' }}</span>
          </div>
          <span class="pe-count-pill">{{ tableRows.length }} 条记录</span>
        </div>
        <div class="pe-table-wrap">
          <table class="pe-table">
            <thead>
              <tr>
                <th v-for="column in tableColumns" :key="column.key" :class="cellClass(column)">{{ column.title }}</th>
                <th v-if="element.props.actions?.length" class="is-right">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, rowIndex) in tableRows" :key="rowIndex">
                <td v-for="column in tableColumns" :key="column.key" :class="cellClass(column)">
                  <span
                    v-if="column.format === 'status' || /状态/.test(column.title)"
                    class="pe-status"
                    :class="`status-${statusTone(String(row[column.key] ?? ''))}`"
                  >
                    <i />{{ tableAction(column, row) }}
                  </span>
                  <span v-else class="mono">{{ tableAction(column, row) }}</span>
                </td>
                <td v-if="element.props.actions?.length" class="is-right">
                  <button
                    v-for="action in element.props.actions"
                    :key="action.id"
                    type="button"
                    class="pe-link-btn"
                    @click.stop="buttonAction(action, 'row-action', rowIndex)"
                  >
                    {{ action.label }}
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="pe-table-foot">
          <span>共 {{ tableRows.length }} 条模拟记录</span>
          <div class="pe-pagination">
            <button type="button" disabled>上一页</button>
            <button type="button" class="is-current">1</button>
            <button type="button" disabled>下一页</button>
          </div>
        </div>
      </article>
    </template>

    <!-- Tabs -->
    <template v-else-if="element.type === 'tabs'">
      <section class="pe-tabs-card">
        <div class="pe-tabs-bar" role="tablist">
          <button
            v-for="tab in element.props.tabs"
            :key="tab.id"
            type="button"
            class="pe-tab"
            :class="{ 'is-active': currentTab === tab.id }"
            role="tab"
            :aria-selected="currentTab === tab.id"
            @click.stop="selectTab(tab.id)"
          >
            {{ tab.label }}
          </button>
        </div>
        <div v-for="tab in element.props.tabs" v-show="currentTab === tab.id" :key="tab.id" class="pe-tab-panel">
          {{ tab.content || '该标签页内容尚未配置。' }}
        </div>
      </section>
    </template>

    <!-- Form -->
    <template v-else-if="element.type === 'form'">
      <form class="pe-card pe-form-card" @submit.prevent="submitForm">
        <div class="pe-form-head">
          <strong>{{ element.props.title || '表单' }}</strong>
          <span>{{ element.props.subtitle || '填写并提交信息' }}</span>
        </div>
        <div class="pe-form-grid">
          <label v-for="field in element.props.fields" :key="field.key" class="pe-field">
            <span>{{ field.label }} <b v-if="field.required">*</b></span>
            <textarea
              v-if="field.type === 'textarea'"
              class="pe-control pe-textarea"
              :name="field.key"
              :placeholder="field.placeholder"
              :required="field.required"
            />
            <select v-else-if="field.type === 'select'" class="pe-control" :name="field.key" :required="field.required">
              <option value="">{{ field.placeholder || '请选择' }}</option>
              <option v-for="option in field.options" :key="option">{{ option }}</option>
            </select>
            <input
              v-else
              class="pe-control"
              :type="field.type"
              :name="field.key"
              :placeholder="field.placeholder"
              :required="field.required"
            />
          </label>
        </div>
        <div class="pe-form-actions">
          <button type="submit" class="pe-btn pe-btn-primary">{{ element.props.submitLabel || '提交' }}</button>
        </div>
      </form>
    </template>

    <!-- Button -->
    <template v-else-if="element.type === 'button'">
      <div class="pe-button-row">
        <template v-if="element.props.actions?.length">
          <button
            v-for="action in element.props.actions"
            :key="action.id"
            type="button"
            class="pe-btn"
            :class="action.tone === 'primary' ? 'pe-btn-primary' : action.tone === 'danger' ? 'pe-btn-danger' : 'pe-btn-ghost'"
            @click.stop="buttonAction(action)"
          >
            {{ action.label }}
          </button>
        </template>
        <button v-else type="button" class="pe-btn pe-btn-primary" @click.stop="primaryButton">
          {{ element.props.label || '操作' }}
        </button>
      </div>
    </template>

    <!-- Modal content -->
    <template v-else-if="element.type === 'modal'">
      <section class="pe-dialog pe-modal" role="dialog" aria-modal="true" :aria-label="element.props.title || '弹窗'">
        <div class="pe-dialog-head">
          <div>
            <strong>{{ element.props.title || '弹窗' }}</strong>
            <span>{{ element.props.subtitle || '填写以下信息' }}</span>
          </div>
          <button type="button" class="pe-icon-btn" aria-label="关闭弹窗" @click.stop="closeDialog"><X :size="17" /></button>
        </div>
        <form class="pe-dialog-form" @submit.prevent="submitForm">
          <label v-for="field in element.props.fields" :key="field.key" class="pe-field">
            <span>{{ field.label }} <b v-if="field.required">*</b></span>
            <select v-if="field.type === 'select'" class="pe-control" :name="field.key" :required="field.required">
              <option value="">{{ field.placeholder || '请选择' }}</option>
              <option v-for="option in field.options || ['待处理', '处理中', '已完成']" :key="option">{{ option }}</option>
            </select>
            <textarea
              v-else-if="field.type === 'textarea'"
              class="pe-control pe-textarea"
              :name="field.key"
              :placeholder="field.placeholder"
              :required="field.required"
            />
            <input
              v-else
              class="pe-control"
              :type="field.type"
              :name="field.key"
              :placeholder="field.placeholder"
              :required="field.required"
            />
          </label>
          <div class="pe-dialog-actions">
            <button type="button" class="pe-btn pe-btn-ghost" @click.stop="closeDialog">取消</button>
            <button type="submit" class="pe-btn pe-btn-primary">{{ element.props.submitLabel || '保存' }}</button>
          </div>
        </form>
      </section>
    </template>

    <!-- Drawer content -->
    <template v-else-if="element.type === 'drawer'">
      <aside class="pe-dialog pe-drawer" role="dialog" aria-modal="true" :aria-label="element.props.title || '详情抽屉'">
        <div class="pe-dialog-head">
          <div>
            <strong>{{ element.props.title || '详情抽屉' }}</strong>
            <span>{{ element.props.subtitle || '记录详情' }}</span>
          </div>
          <button type="button" class="pe-icon-btn" aria-label="关闭抽屉" @click.stop="closeDialog"><X :size="17" /></button>
        </div>
        <div class="pe-detail-list">
          <div v-for="item in element.props.items" :key="item.id" class="pe-detail-row">
            <span>{{ item.label }}</span>
            <strong>{{ item.value || item.description || '—' }}</strong>
          </div>
        </div>
        <div class="pe-drawer-foot">
          <button type="button" class="pe-btn pe-btn-primary" @click.stop="closeDialog">完成</button>
        </div>
      </aside>
    </template>

    <!-- Detail panel -->
    <template v-else-if="element.type === 'detail-panel'">
      <article class="pe-card pe-detail-panel">
        <div class="pe-card-head">
          <div>
            <strong>{{ element.props.title || '详情面板' }}</strong>
            <span>{{ element.props.subtitle }}</span>
          </div>
          <MoreHorizontal :size="16" />
        </div>
        <div class="pe-detail-list">
          <div v-for="item in element.props.items" :key="item.id" class="pe-detail-row">
            <span>{{ item.label }}</span>
            <strong>{{ item.value || item.description || '—' }}</strong>
          </div>
        </div>
      </article>
    </template>

    <!-- Alert -->
    <template v-else-if="element.type === 'alert'">
      <div class="pe-alert" :class="toneClass(element.props.tone)">
        <component :is="element.props.tone === 'positive' ? Check : element.props.tone === 'danger' ? CircleAlert : Info" :size="17" />
        <div>
          <strong>{{ element.props.title || '提示' }}</strong>
          <span>{{ element.props.text }}</span>
        </div>
      </div>
    </template>

    <!-- Status badge -->
    <template v-else-if="element.type === 'status-badge'">
      <span class="pe-status pe-status-standalone" :class="`status-${statusTone(element.props.label || '')}`">
        <i />{{ element.props.label || '状态' }}
      </span>
    </template>

    <!-- Card -->
    <template v-else-if="element.type === 'card'">
      <article class="pe-card pe-generic-card">
        <strong>{{ element.props.title || '卡片' }}</strong>
        <p>{{ element.props.text || '' }}</p>
      </article>
    </template>

    <template v-else-if="element.type === 'divider'">
      <hr class="pe-divider" />
    </template>

    <!-- Text / fallback -->
    <template v-else>
      <div class="pe-text-block">
        <strong v-if="element.props.title">{{ element.props.title }}</strong>
        <p>{{ element.props.text || element.props.content || '' }}</p>
      </div>
    </template>
  </div>
</template>

<style scoped>
.pe-root {
  width: 100%;
  height: 100%;
  min-width: 0;
  position: relative;
  cursor: default;
}

.pe-root.is-interactive {
  cursor: default;
}

.pe-root.is-interactive button,
.pe-root.is-interactive select,
.pe-root.is-interactive input,
.pe-root.is-interactive textarea {
  pointer-events: auto;
}

.pe-root:not(.is-interactive) button,
.pe-root:not(.is-interactive) input,
.pe-root:not(.is-interactive) select,
.pe-root:not(.is-interactive) textarea {
  pointer-events: none;
}

.pe-nav-shell {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 22px 14px;
  background: #1e1d1a;
  color: #f4f1e9;
}

.pe-nav-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 5px 8px 22px;
}

.pe-nav-mark {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: var(--accent-500);
  color: #fff;
  font-weight: 800;
  font-size: 14px;
}

.pe-nav-brand strong,
.pe-nav-brand span {
  display: block;
}

.pe-nav-brand strong {
  max-width: 140px;
  overflow: hidden;
  font-size: 13px;
  font-weight: 700;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.pe-nav-brand span {
  margin-top: 2px;
  color: #a5a096;
  font-size: 10px;
}

.pe-nav-list {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.pe-nav-item {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  padding: 10px 9px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: #c6c1b7;
  text-align: left;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease;
}

.pe-nav-item:hover {
  background: rgba(255, 255, 255, 0.06);
  color: #fff;
}

.pe-nav-item.is-active {
  background: rgba(214, 75, 42, 0.17);
  color: #fff;
}

.pe-nav-indicator {
  width: 6px;
  height: 6px;
  flex: none;
  border-radius: 99px;
  background: currentColor;
  opacity: 0.55;
}

.pe-nav-copy {
  min-width: 0;
}

.pe-nav-copy strong,
.pe-nav-copy small {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pe-nav-copy strong {
  font-size: 12px;
  font-weight: 650;
}

.pe-nav-copy small {
  margin-top: 2px;
  max-width: 135px;
  opacity: 0.6;
  font-size: 10px;
}

.pe-nav-foot {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: auto;
  padding: 12px 9px 2px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  color: #8f8b82;
  font-size: 10px;
}

.pe-nav-foot-dot {
  width: 6px;
  height: 6px;
  border-radius: 99px;
  background: var(--good-500);
}

.pe-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  width: 100%;
  height: 100%;
}

.pe-header-copy {
  min-width: 0;
}

.pe-header-copy h1 {
  margin: 0;
  font-size: 25px;
  line-height: 1.15;
  letter-spacing: -0.03em;
  font-weight: 760;
}

.pe-header-copy p {
  max-width: 620px;
  margin-top: 5px;
  overflow: hidden;
  color: var(--ink-500);
  font-size: 12px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.pe-header-actions,
.pe-button-row,
.pe-dialog-actions,
.pe-form-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.pe-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 34px;
  padding: 0 13px;
  border: 1px solid var(--ink-200);
  border-radius: 8px;
  background: #fff;
  color: var(--ink-800);
  font-size: 12px;
  font-weight: 650;
  cursor: pointer;
  transition: transform 130ms ease, background-color 130ms ease, box-shadow 130ms ease;
}

.pe-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 4px 9px rgba(23, 22, 20, 0.08);
}

.pe-btn-primary {
  border-color: var(--ink-950);
  background: var(--ink-950);
  color: #fff;
}

.pe-btn-danger {
  border-color: #efc7c0;
  background: #fff4f2;
  color: var(--danger-700);
}

.pe-btn-ghost {
  background: #fff;
  color: var(--ink-700);
}

.pe-metric-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  width: 100%;
  height: 100%;
}

.pe-metric-card {
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-width: 0;
  padding: 12px 14px;
  border: 1px solid var(--ink-100);
  border-radius: 12px;
  background: #fff;
}

.pe-metric-label {
  color: var(--ink-500);
  font-size: 10px;
  font-weight: 600;
}

.pe-metric-value {
  margin: 3px 0 1px;
  font-size: 24px;
  line-height: 1.15;
  font-weight: 650;
  letter-spacing: -0.04em;
}

.pe-metric-delta {
  overflow: hidden;
  font-size: 10px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.tone-warning { color: var(--warn-700); }
.tone-positive { color: var(--good-700); }
.tone-danger { color: var(--danger-700); }
.tone-neutral { color: var(--ink-500); }

.pe-card {
  width: 100%;
  height: 100%;
  border: 1px solid var(--ink-100);
  border-radius: 13px;
  background: #fff;
  overflow: hidden;
}

.pe-card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px 9px;
}

.pe-card-head strong,
.pe-card-head span {
  display: block;
}

.pe-card-head strong {
  font-size: 13px;
  font-weight: 700;
}

.pe-card-head span {
  margin-top: 2px;
  color: var(--ink-500);
  font-size: 10px;
}

.pe-card-head > svg {
  color: var(--ink-400);
}

.pe-chart-card {
  display: flex;
  flex-direction: column;
}

.pe-chart {
  width: 100%;
  flex: 1;
  min-height: 0;
  padding: 0 6px 5px;
}

.pe-search-form {
  display: flex;
  align-items: center;
  padding: 12px 14px;
}

.pe-search-grid {
  display: flex;
  align-items: flex-end;
  gap: 12px;
  width: 100%;
}

.pe-search-actions {
  display: flex;
  gap: 7px;
  padding-bottom: 1px;
}

.pe-field {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  color: var(--ink-600);
  font-size: 10px;
  font-weight: 600;
}

.pe-field b {
  color: var(--accent-600);
}

.pe-control {
  width: 100%;
  height: 32px;
  padding: 0 9px;
  border: 1px solid #ddd8ce;
  border-radius: 7px;
  background: #fdfcf9;
  color: var(--ink-900);
  font-size: 11px;
  outline: none;
}

.pe-control:focus {
  border-color: var(--accent-500);
  box-shadow: 0 0 0 3px rgba(214, 75, 42, 0.11);
}

.pe-textarea {
  height: 70px;
  padding: 8px 9px;
  resize: none;
}

.pe-table-card {
  display: flex;
  flex-direction: column;
}

.pe-table-head {
  padding-bottom: 10px;
}

.pe-count-pill {
  padding: 4px 8px;
  border-radius: 99px;
  background: var(--ink-50);
  color: var(--ink-500);
  font-size: 10px;
  white-space: nowrap;
}

.pe-table-wrap {
  flex: 1;
  min-height: 0;
  overflow: auto;
  border-top: 1px solid var(--ink-100);
}

.pe-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
}

.pe-table th {
  position: sticky;
  top: 0;
  z-index: 1;
  padding: 8px 10px;
  border-bottom: 1px solid var(--ink-100);
  background: #faf9f6;
  color: var(--ink-500);
  font-size: 10px;
  font-weight: 650;
  text-align: left;
  white-space: nowrap;
}

.pe-table td {
  padding: 9px 10px;
  border-bottom: 1px solid #f0eee8;
  white-space: nowrap;
}

.pe-table tbody tr:hover {
  background: #fcfbf8;
}

.pe-table tbody tr:last-child td {
  border-bottom: 0;
}

.is-right {
  text-align: right !important;
}

.is-center {
  text-align: center !important;
}

.pe-status {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 7px;
  border-radius: 99px;
  font-family: var(--font-sans);
  font-size: 9px;
  font-weight: 700;
  white-space: nowrap;
}

.pe-status i {
  width: 5px;
  height: 5px;
  border-radius: 99px;
  background: currentColor;
}

.status-good { background: var(--good-100); color: var(--good-700); }
.status-warn { background: var(--warn-100); color: var(--warn-700); }
.status-bad { background: var(--danger-100); color: var(--danger-700); }
.status-neutral { background: var(--ink-50); color: var(--ink-600); }

.pe-link-btn {
  padding: 3px 0;
  border: 0;
  background: transparent;
  color: var(--accent-600);
  font-size: 11px;
  font-weight: 650;
  cursor: pointer;
}

.pe-table-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 13px;
  border-top: 1px solid var(--ink-100);
  color: var(--ink-500);
  font-size: 10px;
}

.pe-pagination {
  display: flex;
  gap: 4px;
}

.pe-pagination button {
  min-width: 24px;
  height: 23px;
  padding: 0 6px;
  border: 1px solid var(--ink-100);
  border-radius: 6px;
  background: #fff;
  color: var(--ink-500);
  font-size: 9px;
}

.pe-pagination button:disabled {
  opacity: 0.45;
}

.pe-pagination button.is-current {
  border-color: var(--ink-950);
  background: var(--ink-950);
  color: #fff;
}

.pe-tabs-card {
  width: 100%;
  height: 100%;
  border: 1px solid var(--ink-100);
  border-radius: 12px;
  background: #fff;
  overflow: hidden;
}

.pe-tabs-bar {
  display: flex;
  gap: 2px;
  padding: 0 8px;
  border-bottom: 1px solid var(--ink-100);
}

.pe-tab {
  padding: 9px 10px 8px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--ink-500);
  font-size: 11px;
  cursor: pointer;
}

.pe-tab.is-active {
  border-bottom-color: var(--accent-500);
  color: var(--ink-950);
  font-weight: 700;
}

.pe-tab-panel {
  padding: 12px;
  color: var(--ink-600);
  font-size: 11px;
}

.pe-form-card {
  padding: 14px;
  overflow: auto;
}

.pe-form-head {
  margin-bottom: 12px;
}

.pe-form-head strong,
.pe-form-head span {
  display: block;
}

.pe-form-head strong {
  font-size: 13px;
}

.pe-form-head span {
  margin-top: 2px;
  color: var(--ink-500);
  font-size: 10px;
}

.pe-form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.pe-form-actions {
  justify-content: flex-end;
  margin-top: 13px;
}

.pe-dialog {
  width: 100%;
  height: 100%;
  background: #fff;
  box-shadow: var(--shadow-lg);
  display: flex;
  flex-direction: column;
}

.pe-modal {
  border-radius: 16px;
  padding: 18px;
  overflow: auto;
}

.pe-drawer {
  height: 100%;
  padding: 20px;
  overflow: auto;
}

.pe-dialog-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.pe-dialog-head strong,
.pe-dialog-head span {
  display: block;
}

.pe-dialog-head strong {
  font-size: 16px;
  font-weight: 750;
}

.pe-dialog-head span {
  margin-top: 3px;
  color: var(--ink-500);
  font-size: 11px;
}

.pe-icon-btn {
  display: grid;
  place-items: center;
  width: 29px;
  height: 29px;
  flex: none;
  border: 0;
  border-radius: 8px;
  background: var(--ink-50);
  color: var(--ink-600);
  cursor: pointer;
}

.pe-dialog-form {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.pe-dialog-actions {
  justify-content: flex-end;
  margin-top: 6px;
}

.pe-detail-list {
  display: flex;
  flex-direction: column;
}

.pe-detail-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 18px;
  padding: 10px 0;
  border-bottom: 1px solid #f0eee8;
  font-size: 11px;
}

.pe-detail-row span {
  color: var(--ink-500);
}

.pe-detail-row strong {
  text-align: right;
  font-weight: 650;
}

.pe-drawer-foot {
  display: flex;
  justify-content: flex-end;
  margin-top: auto;
  padding-top: 16px;
}

.pe-detail-panel {
  padding: 0 14px 8px;
}

.pe-alert {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  height: 100%;
  padding: 9px 12px;
  border: 1px solid var(--ink-100);
  border-radius: 10px;
  background: #fff;
}

.pe-alert > div {
  min-width: 0;
}

.pe-alert strong,
.pe-alert span {
  display: block;
}

.pe-alert strong {
  font-size: 11px;
  font-weight: 700;
}

.pe-alert span {
  margin-top: 1px;
  overflow: hidden;
  color: var(--ink-500);
  font-size: 10px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.pe-alert.tone-warning {
  border-color: #eed9b8;
  background: #fff8ec;
}

.pe-alert.tone-warning strong { color: var(--warn-700); }
.pe-alert.tone-positive { border-color: #cee5d7; background: #f0f8f3; }
.pe-alert.tone-positive strong { color: var(--good-700); }
.pe-alert.tone-danger { border-color: #efc8c2; background: #fff3f1; }
.pe-alert.tone-danger strong { color: var(--danger-700); }

.pe-status-standalone {
  padding: 5px 9px;
  font-size: 10px;
}

.pe-generic-card {
  padding: 14px;
}

.pe-generic-card strong {
  font-size: 13px;
}

.pe-generic-card p {
  margin-top: 6px;
  color: var(--ink-500);
  font-size: 11px;
  line-height: 1.55;
}

.pe-divider {
  width: 100%;
  margin: 0;
  border: 0;
  border-top: 1px solid var(--ink-100);
}

.pe-text-block strong {
  display: block;
  margin-bottom: 4px;
  font-size: 13px;
}

.pe-text-block p {
  color: var(--ink-600);
  font-size: 11px;
  line-height: 1.55;
}
</style>
